import { useEffect, useRef, useState } from "react";
import type { SuspectId, Emotion, Band } from "../types";
import { bandOf } from "../types";
import { SUSPECTS } from "../data/suspects";
import { Sound } from "../audio/sound";

/** 에셋 경로. vite base 를 존중한다 (GitHub Pages 배포 대비). */
export const art = (name: string) => `${import.meta.env.BASE_URL}art/${name}.webp`;

/* ── 타이핑 ─────────────────────────────────────
   완성 후 한 번에 띄우면 대기가 그대로 체감된다. 클릭하면 즉시 완성된다.

   속도가 인물마다 다르다 — 불규칙성이 개성이다.
   말투 규칙과 짝을 이룬다: 차미경은 느리고, 민재우는 빠르고 널을 뛴다. */

export const TEMPO: Record<SuspectId, { base: number; jitter: number }> = {
  yoon: { base: 30, jitter: 5 }, // 짧고 규칙적
  baek: { base: 22, jitter: 9 }, // 빠르고 거칠다
  cha: { base: 42, jitter: 6 }, // 느리다
  minu: { base: 17, jitter: 12 }, // 빠르고 불규칙
};

export interface TypeOpts {
  who?: SuspectId;
  /** 붕괴 연출 중 — 타이핑 음을 끈다 */
  silent?: boolean;
}

export function useTypewriter(text: string, opts?: TypeOpts) {
  const [shown, setShown] = useState("");
  const [busy, setBusy] = useState(false);
  const timer = useRef<number | null>(null);
  // who/silent 변화로 타이핑을 재시작하지 않는다 — ref 로 읽는다.
  const optsRef = useRef<TypeOpts | undefined>(opts);
  optsRef.current = opts;
  const textRef = useRef(text);
  textRef.current = text;

  useEffect(() => {
    if (timer.current) window.clearTimeout(timer.current);
    if (!text) {
      setShown("");
      setBusy(false);
      return;
    }
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setShown(text);
      setBusy(false);
      return;
    }
    setShown("");
    setBusy(true);
    const tempo = optsRef.current?.who
      ? TEMPO[optsRef.current.who]
      : { base: 26, jitter: 5 };
    let i = 0;
    const step = () => {
      i += 1;
      setShown(text.slice(0, i));
      const ch = text[i - 1] ?? "";
      if (ch !== " " && !optsRef.current?.silent) {
        Sound.typeTick(optsRef.current?.who);
      }
      if (i >= text.length) {
        setBusy(false);
        timer.current = null;
        return;
      }
      // 문장 부호에서 숨을 쉰다 — 기계가 아니라 사람이 말하는 리듬.
      let delay = tempo.base + (Math.random() * 2 - 1) * tempo.jitter;
      if ("….。?!—".includes(ch)) delay += 150;
      else if (",、".includes(ch)) delay += 70;
      timer.current = window.setTimeout(step, delay);
    };
    timer.current = window.setTimeout(step, tempo.base);
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [text]);

  const skip = () => {
    if (timer.current) window.clearTimeout(timer.current);
    setShown(textRef.current);
    setBusy(false);
  };

  return { shown, busy, skip };
}

/* ── 초상 ───────────────────────────────────────
   평정심 구간마다 다른 그림이 있다 (표정 시트 4컷).
   게이지가 떨어지면 초상 자체가 무너진다 — 이 게임에서 가장 비싼 피드백이다.

   4장을 전부 DOM 에 겹쳐 두고 opacity 만 바꾼다.
   src 교체 방식은 로드 순간 깜빡이는데, 표정 전환에서 깜빡이면 연출이 죽는다
   (scenario-guide-2 §10). 겹침 방식은 프리로드까지 겸한다. */

const CRACKS = [
  "M20,8 L46,34 L38,52 L58,74",
  "M180,10 L152,40 L166,58 L142,86",
  "M8,120 L40,104 L52,124 L30,146",
  "M192,132 L158,120 L150,142 L172,160",
  "M100,4 L92,36 L108,58 L96,92",
  "M60,196 L74,160 L60,138 L82,110",
];

const TONE: Record<Emotion, string> = {
  calm: "saturate(0.9) brightness(0.95)",
  nervous: "saturate(0.75) brightness(0.88) hue-rotate(-6deg)",
  defensive: "saturate(0.85) brightness(0.82) contrast(1.08)",
  angry: "saturate(1.15) brightness(0.9) contrast(1.12) hue-rotate(-10deg)",
  broken: "saturate(0.4) brightness(0.7) contrast(1.15)",
};

/** 표정 시트 보유 여부. 민재우는 단독 컷 하나로 4구간을 다 쓴다. */
const HAS_SHEET: Record<SuspectId, boolean> = {
  yoon: true,
  baek: true,
  cha: true,
  minu: false,
};

const BAND_ORDER: Band[] = ["calm", "guard", "evade", "broken"];

/** 이 인물의 초상 파일 전부 — 프리로드용으로도 쓴다. */
export function portraitSrcs(id: SuspectId): { band: Band | null; src: string }[] {
  if (!HAS_SHEET[id]) return [{ band: null, src: art(SUSPECTS[id].art) }];
  return BAND_ORDER.map((band) => ({ band, src: art(`${id}_${band}`) }));
}

export function Portrait({
  id,
  emotion,
  composure,
  flash,
  thinking,
}: {
  id: SuspectId;
  emotion: Emotion;
  composure: number;
  flash?: boolean;
  thinking?: boolean;
}) {
  const cracks = Math.min(CRACKS.length, Math.floor((100 - composure) / 16));
  const band = bandOf(composure);
  const layers = portraitSrcs(id);
  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        aspectRatio: "720 / 393",
        overflow: "hidden",
        border: "1px solid var(--rule)",
        background: "#070a10",
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          filter: TONE[emotion],
          transition: "filter .6s ease",
          // 응답을 기다리는 동안 미세하게 숨쉰다 — 멈춘 화면을 보여주지 않는다.
          animation: thinking ? "breathe 2.4s ease-in-out infinite" : undefined,
        }}
      >
        {layers.map(({ band: b, src }) => (
          <img
            key={src}
            src={src}
            alt={SUSPECTS[id].name}
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              objectFit: "cover",
              opacity: b === null || b === band ? 1 : 0,
              transition: "opacity .5s ease",
            }}
          />
        ))}
      </div>

      {/* 평정심이 깎일수록 유리에 금이 간다 */}
      <svg
        viewBox="0 0 200 200"
        preserveAspectRatio="none"
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
      >
        <g stroke="var(--snow)" strokeWidth="0.8" fill="none" opacity="0.5">
          {CRACKS.map((d, i) => (
            <path
              key={i}
              d={d}
              strokeDasharray="200"
              strokeDashoffset={i < cracks ? 0 : 200}
              style={{ transition: "stroke-dashoffset .7s ease-out" }}
            />
          ))}
        </g>
      </svg>

      {/* 아래쪽 그라디언트 — 이름표가 읽히게 */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "linear-gradient(to bottom, rgba(7,10,16,.15) 0%, transparent 35%, rgba(7,10,16,.75) 100%)",
          pointerEvents: "none",
        }}
      />

      {flash && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: "var(--oxblood)",
            opacity: 0.34,
            pointerEvents: "none",
            animation: "fadeOut .5s ease-out forwards",
          }}
        />
      )}
    </div>
  );
}

/* ── 평정심 게이지 ─────────────────────────────── */

export function Gauge({ value }: { value: number }) {
  const color =
    value <= 14 ? "var(--oxblood)" : value <= 39 ? "var(--sodium)" : "var(--frost)";
  return (
    <div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "baseline",
          fontFamily: "var(--mono)",
          fontSize: 10,
          letterSpacing: ".14em",
          color: "var(--dim)",
          marginBottom: 6,
        }}
      >
        <span>평정심</span>
        <span style={{ color, fontSize: 12 }}>
          {String(Math.round(value)).padStart(3, "0")}
        </span>
      </div>
      <div
        style={{
          height: 3,
          background: "var(--rule)",
          position: "relative",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            height: "100%",
            width: `${value}%`,
            background: color,
            transition: "width .55s cubic-bezier(.2,.8,.3,1), background .4s",
          }}
        />
      </div>
    </div>
  );
}

/* ── 토스트 ─────────────────────────────────────── */

export function Toast({ text }: { text: string }) {
  if (!text) return null;
  return (
    <div
      className="rise"
      style={{
        position: "fixed",
        bottom: 22,
        left: "50%",
        transform: "translateX(-50%)",
        background: "var(--panel2)",
        border: "1px solid var(--sodium)",
        color: "var(--snow)",
        padding: "10px 18px",
        fontFamily: "var(--mono)",
        fontSize: 11,
        letterSpacing: ".1em",
        zIndex: 50,
        maxWidth: "90vw",
        textAlign: "center",
      }}
    >
      {text}
    </div>
  );
}

export function Label({ children }: { children: React.ReactNode }) {
  return <div className="label">{children}</div>;
}
