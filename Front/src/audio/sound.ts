import type { SuspectId } from "../types";

/**
 * 합성 사운드 엔진. **오디오 파일이 하나도 없다 — 전부 WebAudio 로 만든다.**
 *
 * 텍스트 게임에서 사운드는 장식이 아니라 그래픽이 못 하는 일을 대신하는 채널이다.
 * 설계 세 가지:
 *
 *  1. 정적이 최고의 효과음이다 — 증거 제시 순간 BGM 을 120ms 에 끄고
 *     300ms 완전 정적을 둔 뒤 임팩트를 친다. 에셋 0개, 볼륨 오토메이션뿐이다.
 *  2. 평정심은 게이지가 아니라 믹스 파라미터다 — 심문 BGM 은 드론 하나에
 *     저주파 펄스(60/90bpm)와 이명(4kHz)을 얹었다 뺐다 한다. 게이지를 안 봐도
 *     귀로 압박을 안다. 전환은 하드 컷 금지, 2초 램프.
 *  3. 타이핑 음이 인물마다 다르다 — 같은 클릭을 피치만 바꿔 4벌을 만든다.
 *     초상보다 먼저 누가 말하는지 알게 된다.
 *
 * AudioContext 는 첫 사용자 제스처에서 init() 으로 생성한다(자동재생 정책).
 * init 전 호출은 전부 조용히 무시된다 — 게임 로직은 사운드 유무를 모른다.
 */

export type SfxName =
  | "select"
  | "graze"
  | "page"
  | "notebookOpen"
  | "notebookClose"
  | "unlock"
  | "deep"
  | "verdict"
  | "impact"
  | "shatter"
  | "blackout"
  | "footstep"
  | "door";

type AmbientKind = "lodge" | "interrogation" | "none";

const MUTE_KEY = "testimony:muted";

/** 인물별 타이핑 피치. 백도훈은 낮고 거칠게, 민재우는 높고 가볍게. */
const TYPE_PITCH: Record<SuspectId, number> = {
  yoon: 1.0,
  baek: 0.76,
  cha: 0.88,
  minu: 1.24,
};

interface Ambient {
  kind: AmbientKind;
  /** 이 게인 하나로 duck/restore 를 한다 */
  out: GainNode;
  lpf: BiquadFilterNode;
  /** 평정심 레이어 (심문 전용) */
  p60?: { amp: GainNode; lfo: GainNode };
  p90?: { amp: GainNode; lfo: GainNode };
  tin?: GainNode;
  stops: (() => void)[];
}

class Engine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private amb: Ambient | null = null;
  private muted = false;
  private typingMuted = false;
  private lastTickAt = 0;

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === "1";
    } catch {
      /* 무시 */
    }
  }

  /** 첫 사용자 제스처에서 부른다. 몇 번을 불러도 안전하다. */
  init(): void {
    if (this.ctx) {
      if (this.ctx.state === "suspended") void this.ctx.resume();
      return;
    }
    try {
      const ctx = new AudioContext();
      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.6;
      master.connect(ctx.destination);

      // 화이트 노이즈 2초 버퍼 — 바람·타격·종이가 전부 여기서 나온다.
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

      this.ctx = ctx;
      this.master = master;
      this.noiseBuf = buf;
    } catch {
      // WebAudio 미지원 — 무음으로 진행한다. 게임은 멈추지 않는다.
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  toggleMuted(): boolean {
    this.muted = !this.muted;
    try {
      localStorage.setItem(MUTE_KEY, this.muted ? "1" : "0");
    } catch {
      /* 무시 */
    }
    if (this.ctx && this.master) {
      this.ramp(this.master.gain, this.muted ? 0 : 0.6, 0.15);
    }
    return this.muted;
  }

  /** 붕괴 연출 중에는 타이핑 음을 끈다 — 소리가 사라지는 것으로 상태를 알린다. */
  setTypingMuted(b: boolean): void {
    this.typingMuted = b;
  }

  /* ── 저수준 도우미 ─────────────────────────── */

  private ramp(p: AudioParam, v: number, sec: number): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    p.cancelScheduledValues(t);
    p.setValueAtTime(p.value, t);
    p.linearRampToValueAtTime(v, t + sec);
  }

  /** 감쇠 봉투를 단 오실레이터 한 방 */
  private tone(
    freq: number,
    dur: number,
    gain: number,
    type: OscillatorType = "sine",
    when = 0,
    glideTo?: number,
  ): void {
    if (!this.ctx || !this.master) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (glideTo !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, glideTo), t0 + dur);
    }
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
    osc.onended = () => {
      osc.disconnect();
      g.disconnect();
    };
  }

  /** 필터를 거친 노이즈 한 방 */
  private noise(
    dur: number,
    gain: number,
    filterType: BiquadFilterType,
    freq: number,
    when = 0,
    freqGlideTo?: number,
  ): void {
    if (!this.ctx || !this.master || !this.noiseBuf) return;
    const t0 = this.ctx.currentTime + when;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = filterType;
    f.frequency.setValueAtTime(freq, t0);
    if (freqGlideTo !== undefined) {
      f.frequency.exponentialRampToValueAtTime(Math.max(30, freqGlideTo), t0 + dur);
    }
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f).connect(g).connect(this.master);
    src.start(t0);
    src.stop(t0 + dur + 0.05);
    src.onended = () => {
      src.disconnect();
      f.disconnect();
      g.disconnect();
    };
  }

  /* ── 효과음 ────────────────────────────────── */

  sfx(name: SfxName): void {
    if (!this.ctx) return;
    switch (name) {
      case "select":
        this.tone(660, 0.06, 0.07);
        break;
      case "graze":
        // 빗나감 — 둔하게 가라앉는 소리
        this.tone(280, 0.14, 0.07, "sine", 0, 170);
        break;
      case "page":
        this.noise(0.12, 0.09, "bandpass", 1600);
        break;
      case "notebookOpen":
        this.noise(0.14, 0.1, "bandpass", 1100, 0, 1800);
        break;
      case "notebookClose":
        this.noise(0.12, 0.1, "bandpass", 1800, 0, 900);
        break;
      case "unlock":
        // 증거 확보 — 두 음 차임
        this.tone(784, 0.09, 0.09);
        this.tone(1175, 0.14, 0.08, "sine", 0.07);
        break;
      case "deep":
        // 결정적 판독 — 화음 스팅. 확보와 확실히 구분돼야 한다.
        this.tone(523.25, 0.5, 0.07, "triangle");
        this.tone(659.25, 0.5, 0.06, "triangle", 0.02);
        this.tone(784, 0.6, 0.05, "triangle", 0.04);
        break;
      case "verdict":
        // 시계 판정 — 낮은 단조 2음. 사건의 축이 도는 순간이다.
        this.tone(220, 1.2, 0.11, "sine");
        this.tone(261.6, 1.4, 0.09, "sine", 0.12);
        this.noise(0.9, 0.04, "lowpass", 500, 0.1);
        break;
      case "impact":
        // 증거 제시 타격 — 저역 하강 + 짧은 클릭
        this.tone(95, 0.3, 0.5, "sine", 0, 42);
        this.noise(0.06, 0.28, "lowpass", 600);
        break;
      case "shatter":
        // 붕괴 — 고역 노이즈 파편 세 조각
        this.noise(0.09, 0.24, "highpass", 2400);
        this.noise(0.08, 0.17, "highpass", 3100, 0.06);
        this.noise(0.11, 0.11, "highpass", 2000, 0.15);
        break;
      case "blackout":
        // 정전 — 이 챕터의 시그니처. 타이틀·막 카드에 재사용된다.
        this.tone(200, 0.75, 0.3, "sawtooth", 0, 36);
        this.noise(0.55, 0.16, "lowpass", 320, 0.05, 60);
        break;
      case "footstep":
        this.noise(0.07, 0.16, "lowpass", 200);
        break;
      case "door":
        this.tone(65, 0.18, 0.24, "sine");
        this.noise(0.1, 0.12, "lowpass", 380, 0.02);
        break;
    }
  }

  /** 평정심 감소 틱. 감소량만큼 연속으로 울린다. */
  tickBurst(n: number): void {
    if (!this.ctx) return;
    const count = Math.max(1, Math.min(8, n));
    for (let i = 0; i < count; i++) {
      this.tone(1250, 0.03, 0.06, "square", i * 0.07);
    }
  }

  /** 인물별 타이핑 음. 같은 클릭을 피치만 바꾼다. */
  typeTick(who?: SuspectId): void {
    if (!this.ctx || this.typingMuted) return;
    // 과밀 방지 — 40ms 안에 또 오면 버린다.
    const now = performance.now();
    if (now - this.lastTickAt < 40) return;
    this.lastTickAt = now;
    const pitch = who ? TYPE_PITCH[who] : 1.0;
    this.noise(0.018, 0.05, "bandpass", 1500 * pitch);
  }

  /* ── 앰비언트 ──────────────────────────────── */

  startAmbient(kind: AmbientKind): void {
    if (!this.ctx || !this.master) return;
    if (this.amb?.kind === kind) return;
    this.stopAmbient(0.8);
    if (kind === "none") return;

    const ctx = this.ctx;
    const out = ctx.createGain();
    out.gain.value = 0;
    const lpf = ctx.createBiquadFilter();
    lpf.type = "lowpass";
    lpf.frequency.value = 8000;
    lpf.connect(out).connect(this.master);

    const stops: (() => void)[] = [];

    // 바람 — 필터 주파수를 아주 느린 LFO 로 흔든다.
    if (this.noiseBuf) {
      const wind = ctx.createBufferSource();
      wind.buffer = this.noiseBuf;
      wind.loop = true;
      const wf = ctx.createBiquadFilter();
      wf.type = "lowpass";
      wf.frequency.value = kind === "lodge" ? 260 : 160;
      const wg = ctx.createGain();
      wg.gain.value = kind === "lodge" ? 0.09 : 0.05;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.07;
      const lfoAmp = ctx.createGain();
      lfoAmp.gain.value = 110;
      lfo.connect(lfoAmp).connect(wf.frequency);
      wind.connect(wf).connect(wg).connect(lpf);
      wind.start();
      lfo.start();
      stops.push(() => {
        wind.stop();
        lfo.stop();
      });
    }

    // 낮은 드론 — 미세하게 어긋난 두 사인파
    const droneF = kind === "lodge" ? 55 : 46;
    for (const [f, g] of [
      [droneF, 0.045],
      [droneF * 1.008, 0.035],
    ] as const) {
      const o = ctx.createOscillator();
      o.frequency.value = f;
      const og = ctx.createGain();
      og.gain.value = g;
      o.connect(og).connect(lpf);
      o.start();
      stops.push(() => o.stop());
    }

    const amb: Ambient = { kind, out, lpf, stops };

    if (kind === "interrogation") {
      // 평정심 레이어 — 게인 0 으로 만들어 두고 setComposure 가 올렸다 내린다.
      const mkPulse = (carrierHz: number, lfoHz: number) => {
        const carrier = ctx.createOscillator();
        carrier.frequency.value = carrierHz;
        const amp = ctx.createGain();
        amp.gain.value = 0;
        const lfo = ctx.createOscillator();
        lfo.frequency.value = lfoHz;
        const lfoAmp = ctx.createGain();
        lfoAmp.gain.value = 0;
        lfo.connect(lfoAmp).connect(amp.gain);
        carrier.connect(amp).connect(lpf);
        carrier.start();
        lfo.start();
        stops.push(() => {
          carrier.stop();
          lfo.stop();
        });
        return { amp, lfo: lfoAmp };
      };
      amb.p60 = mkPulse(68, 1.0); //  60bpm — 동요
      amb.p90 = mkPulse(76, 1.5); //  90bpm — 방어
      const tin = ctx.createGain();
      tin.gain.value = 0;
      const tinOsc = ctx.createOscillator();
      tinOsc.frequency.value = 4000;
      tinOsc.connect(tin).connect(out); // 이명은 LPF 를 우회한다 — 깎이면 안 들린다
      tinOsc.start();
      stops.push(() => tinOsc.stop());
      amb.tin = tin;
    }

    this.amb = amb;
    this.ramp(out.gain, 1, 1.2);
  }

  stopAmbient(fadeSec = 0.5): void {
    const amb = this.amb;
    if (!amb || !this.ctx) return;
    this.amb = null;
    this.ramp(amb.out.gain, 0.0001, fadeSec);
    window.setTimeout(
      () => {
        for (const stop of amb.stops) {
          try {
            stop();
          } catch {
            /* 이미 멈춤 */
          }
        }
        amb.out.disconnect();
      },
      fadeSec * 1000 + 100,
    );
  }

  /**
   * 평정심 → 믹스. 하드 컷 금지 — 전부 2초 램프.
   *   70~100  드론만
   *   40~69   + 60bpm 펄스
   *   15~39   + 90bpm 펄스, 고역이 깎인다
   *   ~20 이하 + 4kHz 이명 — 곧 무너진다는 것을 몸이 안다
   */
  setComposure(v: number): void {
    const amb = this.amb;
    if (!amb || amb.kind !== "interrogation" || !this.ctx) return;
    const p60 = v < 70 && v >= 40 ? 0.05 : 0;
    const p90 = v < 40 ? 0.055 : 0;
    const tin = v <= 20 ? 0.006 : 0;
    const lpfHz = v < 40 ? 2200 : 8000;
    if (amb.p60) {
      this.ramp(amb.p60.amp.gain, p60, 2);
      this.ramp(amb.p60.lfo.gain, p60, 2);
    }
    if (amb.p90) {
      this.ramp(amb.p90.amp.gain, p90, 2);
      this.ramp(amb.p90.lfo.gain, p90, 2);
    }
    if (amb.tin) this.ramp(amb.tin.gain, tin, 2);
    this.ramp(amb.lpf.frequency, lpfHz, 2);
  }

  /* ── 연출 시퀀스 ───────────────────────────── */

  /**
   * 증거 제시 — 트릭 1.
   * BGM 120ms 페이드아웃 → 300ms 완전 정적. 그 다음 호출자가 임팩트를 친다.
   */
  duckForPresent(): Promise<void> {
    if (this.amb && this.ctx) this.ramp(this.amb.out.gain, 0.0001, 0.12);
    return new Promise((r) => window.setTimeout(r, 420));
  }

  restoreAfterPresent(): void {
    if (this.amb && this.ctx) this.ramp(this.amb.out.gain, 1, 0.8);
  }

  /** 붕괴 — 파열음 + 앰비언트를 낮추고 피아노 단선율. 6초 뒤 되돌아온다. */
  collapseSting(): void {
    if (!this.ctx) return;
    this.sfx("shatter");
    if (this.amb) {
      this.ramp(this.amb.out.gain, 0.15, 0.3);
      const amb = this.amb;
      window.setTimeout(() => {
        if (this.amb === amb) this.ramp(amb.out.gain, 1, 2);
      }, 6000);
    }
    this.playPiano("collapse");
  }

  /** 사전 작성 순간들의 단선율. 파일 없이 사인·삼각파 몇 음이면 충분하다. */
  playPiano(kind: "collapse" | "ending" | "wrong"): void {
    if (!this.ctx) return;
    const play = (notes: number[], gap: number, dur: number, gain: number) => {
      notes.forEach((f, i) => {
        this.tone(f, dur, gain, "triangle", 0.5 + i * gap);
        this.tone(f * 2, dur * 0.7, gain * 0.25, "sine", 0.5 + i * gap);
      });
    };
    switch (kind) {
      case "collapse":
        play([220, 174.6, 146.8], 1.1, 2.2, 0.1); // A3 F3 D3
        break;
      case "ending":
        play([329.6, 293.7, 261.6, 220], 0.9, 2.0, 0.09); // E4 D4 C4 A3
        break;
      case "wrong":
        play([110, 103.8], 1.6, 3.2, 0.12); // A2 A♭2 — 낮게, 틀렸다
        break;
    }
  }
}

export const Sound = new Engine();
