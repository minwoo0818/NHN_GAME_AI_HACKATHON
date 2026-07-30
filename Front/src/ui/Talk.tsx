import { useEffect, useState } from "react";
import type { GameState, SuspectId, EvidenceId, Emotion } from "../types";
import { TIME, SUSPECT_IDS, bandOf } from "../types";
import type { Mutate } from "../App";
import { SUSPECTS } from "../data/suspects";
import { EVIDENCE } from "../data/evidence";
import { CONFESSION, CLEARED, pickFallback } from "../data/lines";
import { pickDeflection, DEFLECT_THRESHOLD } from "../data/deflections";
import { present } from "../engine/present";
import { resolveLeak } from "../engine/unlock";
import { recoverOthers, pushRecent, applyDelta } from "../engine/composure";
import { advanceClock, record } from "../engine/state";
import { ask } from "../ai/ask";
import { Sound } from "../audio/sound";
import { Portrait, Gauge, useTypewriter } from "./bits";

/** 대기 중인 대사 한 줄. 붕괴 독백과 혐의 전환이 같은 큐를 쓴다. */
interface QueuedLine {
  text: string;
  emotion: Emotion;
}

export default function Talk({
  game,
  mutate,
  say,
  onOpenNote,
  onAccuse,
}: {
  game: GameState;
  mutate: Mutate;
  say: (t: string) => void;
  onOpenNote: () => void;
  onAccuse: () => void;
}) {
  const [who, setWho] = useState<SuspectId>("baek");
  const [q, setQ] = useState("");
  const [line, setLine] = useState("");
  const [emotion, setEmotion] = useState<Emotion>("calm");
  const [sel, setSel] = useState<EvidenceId | null>(null);
  const [flash, setFlash] = useState(false);
  const [shake, setShake] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [queue, setQueue] = useState<QueuedLine[]>([]);

  const S = SUSPECTS[who];
  const st = game.suspects[who];
  const broken = emotion === "broken";
  const { shown, busy, skip } = useTypewriter(line, { who, silent: broken });

  // 평정심이 곧 BGM 이다 — 게이지를 안 봐도 귀로 압박을 안다.
  useEffect(() => {
    Sound.setComposure(game.suspects[who].composure);
  }, [who, game.suspects[who].composure]);

  // 붕괴 중에는 타이핑 음을 끈다. 소리가 사라지는 것으로 상태 전환을 알린다.
  useEffect(() => {
    Sound.setTypingMuted(broken);
    return () => Sound.setTypingMuted(false);
  }, [broken]);

  const speakNow = (text: string, emo: Emotion) => {
    setEmotion(emo);
    setLine(text);
    mutate((s) => record(s, SUSPECTS[who].name, text));
  };

  /** 큐에서 한 줄을 꺼내 말한다. 조서 기록은 실제로 말한 순간에 남긴다. */
  const advanceQueue = () => {
    setQueue((prev) => {
      const [head, ...rest] = prev;
      if (!head) return prev;
      setEmotion(head.emotion);
      setLine(head.text);
      mutate((s) => record(s, SUSPECTS[who].name, head.text));
      return rest;
    });
  };

  // 타이핑이 끝나면 잠시 숨을 두고 다음 줄이 저절로 나온다. 클릭하면 바로.
  useEffect(() => {
    if (busy || waiting || queue.length === 0) return;
    const t = window.setTimeout(advanceQueue, 1200);
    return () => window.clearTimeout(t);
    // eslint 없음 — advanceQueue 는 안정적이지 않지만 타이머 재설정이 의도다.
  }, [busy, waiting, queue]);

  /** 붕괴 — 자백이든 알리바이 확정이든 사전 작성 대사가 흘러나온다. */
  const runCollapse = (id: SuspectId, confessed: boolean) => {
    Sound.collapseSting();
    const script = confessed ? CONFESSION[id] : CLEARED[id];
    setEmotion("broken");
    setLine(script[0]);
    mutate((s) => record(s, SUSPECTS[id].name, script[0]));
    setQueue(script.slice(1).map((text) => ({ text, emotion: "broken" as const })));
    say(confessed ? "자백" : "용의자에서 제외");
  };

  const switchTo = (id: SuspectId) => {
    if (id === who) return;
    Sound.sfx("select");
    setWho(id);
    setLine("");
    setSel(null);
    setQueue([]);
    setEmotion(game.suspects[id].emotion);
  };

  const onAsk = async () => {
    const text = q.trim();
    if (!text || waiting || busy || st.done) return;
    setQ("");
    setWaiting(true);
    setLine("");
    Sound.sfx("select");

    const out = await ask(game, who, text);

    // 판정과 상태 변경은 전부 여기서 — 반환값으로 이후 연출을 결정한다.
    // 혐의 전환 판단도 이 안에서 한다. 바깥의 game 은 이미 낡은 스냅샷이다.
    const result = mutate((s) => {
      s.suspects[who].turns += 1;
      s.suspects[who].emotion = out.emotion;
      pushRecent(s, who, text, out.line);
      recoverOthers(s, who);
      advanceClock(s, TIME.ASK);
      record(s, SUSPECTS[who].name, out.line);
      // 심문 자체로도 조금씩 깎인다. 질문이 무의미하지 않게.
      // applyDelta 를 거쳐야 0 도달 시 done 이 선다 — 날로 깎으면
      // 평정심 0인데 멀쩡히 대답하는 유령 상태가 된다.
      const dmg = applyDelta(s, who, -3);

      const leaked = resolveLeak(s, who, out.leak);

      // 궁지에 몰리면 남을 지목한다. 고정 목록에서 고른다 — AI 가 만들지 않는다.
      let deflection = null;
      const stNow = s.suspects[who];
      if (!dmg.collapsed && stNow.composure <= DEFLECT_THRESHOLD && !stNow.done) {
        deflection = pickDeflection(who, stNow.deflected);
        if (deflection) stNow.deflected.push(deflection.line);
      }
      return {
        leaked,
        deflection,
        collapsed: dmg.collapsed,
        confessed: dmg.collapsed && who === s.culprit,
      };
    });

    setWaiting(false);
    setEmotion(out.emotion);
    setLine(out.line);
    if (result?.leaked) say(`말이 헛나왔다 — ${EVIDENCE[result.leaked].name}`);

    // 질문만으로도 무너질 수 있다 — 마지막 3이 여기서 깎였다면.
    if (result?.collapsed) {
      window.setTimeout(() => runCollapse(who, result.confessed), 1400);
      return;
    }

    // AI 대사가 끝나면 큐가 이어서 전환 대사를 말한다 — 타이핑을 끊지 않는다.
    if (result?.deflection) {
      const d = result.deflection;
      setQueue((prev) => [...prev, { text: d.line, emotion: "nervous" }]);
      say(`${SUSPECTS[who].name} → ${SUSPECTS[d.points].name}`);
    }
  };

  const onPresent = async () => {
    if (!sel || waiting || st.done) return;
    const evidence = sel;
    setSel(null);
    setWaiting(true);

    // 정적이 최고의 효과음이다 — BGM 을 끊고 300ms 비운 뒤 판정한다.
    await Sound.duckForPresent();

    const r = mutate((s) => {
      const res = present(s, evidence, who);
      return { ...res, composureAfter: s.suspects[who].composure };
    });
    setWaiting(false);
    Sound.restoreAfterPresent();
    if (!r) return;

    if (r.kind === "graze") {
      Sound.sfx("graze");
      // delta 0 은 같은 증거를 다시 들이댄 것. 그 외는 빗나감.
      if (r.delta === 0) {
        speakNow("…그건 아까 보여주지 않았습니까.", "defensive");
        return;
      }
      say("빗나갔다 — 평정심 회복");
      const band = bandOf(r.composureAfter);
      speakNow(pickFallback(who, band, st.recent), "defensive");
      return;
    }

    // 연출은 AI 를 기다리지 않는다. 임팩트 → 플래시 → 게이지 틱.
    Sound.sfx("impact");
    setFlash(true);
    window.setTimeout(() => setFlash(false), 500);
    if (r.delta <= -25) {
      setShake(true);
      window.setTimeout(() => setShake(false), 420);
    }
    Sound.tickBurst(Math.ceil(-r.delta / 8));

    if (r.opened) say(`결정적 판독 — ${EVIDENCE[r.opened].name}`);
    else if (r.reveal) say(`${S.name}의 비밀이 드러났다`);

    if (r.line) speakNow(r.line, r.collapsed ? "broken" : "nervous");

    if (r.collapsed) {
      window.setTimeout(() => runCollapse(who, r.confessed), 1400);
    }
  };

  const talking = busy || waiting;
  // 자백이 끝났으면 지목으로 이끈다. done && 진범 = 자백은 이미 일어났다.
  const confessed = st.done && who === game.culprit;

  return (
    <div className={shake ? "shake" : undefined}>
      <div style={{ display: "flex", gap: 4, padding: "12px 14px 0", flexWrap: "wrap" }}>
        {SUSPECT_IDS.map((id) => (
          <button
            key={id}
            className="btn"
            data-on={who === id ? "true" : undefined}
            onClick={() => switchTo(id)}
            style={{
              opacity: game.suspects[id].done ? 0.45 : 1,
              textDecoration: game.suspects[id].done ? "line-through" : "none",
            }}
          >
            {SUSPECTS[id].name}
          </button>
        ))}
      </div>

      <div
        style={{
          padding: 14,
          display: "grid",
          gap: 16,
          maxWidth: 560,
          margin: "0 auto",
        }}
      >
        <Portrait
          id={who}
          emotion={emotion}
          composure={st.composure}
          flash={flash}
          thinking={waiting}
        />

        <div>
          <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginBottom: 10 }}>
            <span className="serif" style={{ fontSize: 18 }}>
              {S.name}
            </span>
            <span
              className="mono"
              style={{ fontSize: 10, color: "var(--dim)", letterSpacing: ".1em" }}
            >
              {S.age} · {S.job}
            </span>
          </div>
          <Gauge value={st.composure} />
        </div>

        <div
          onClick={() => {
            if (busy) skip();
            else if (queue.length > 0) advanceQueue();
          }}
          style={{
            background: "var(--panel)",
            border: "1px solid var(--rule)",
            borderLeft: "2px solid var(--sodium)",
            padding: 18,
            minHeight: 96,
            fontFamily: "var(--serif)",
            fontSize: 16,
            lineHeight: 2,
            cursor: busy || queue.length > 0 ? "pointer" : "default",
          }}
        >
          {waiting && !shown ? (
            <span style={{ color: "var(--dim)" }}>…</span>
          ) : shown ? (
            `「${shown}」`
          ) : (
            <span style={{ color: "var(--dim)" }}>
              {st.done ? "더 물을 것이 없다." : "…"}
            </span>
          )}
          {busy && <span style={{ animation: "blink 1s infinite" }}>▌</span>}
          {!busy && queue.length > 0 && (
            <span className="mono" style={{ color: "var(--sodium)", fontSize: 11 }}>
              {" "}
              ▼
            </span>
          )}
        </div>

        {!st.done ? (
          <>
            <div style={{ display: "flex", gap: 8 }}>
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && onAsk()}
                maxLength={120}
                placeholder="무엇을 묻겠습니까"
                style={{
                  flex: 1,
                  minWidth: 0,
                  background: "var(--panel2)",
                  border: "1px solid var(--rule)",
                  color: "var(--snow)",
                  padding: "11px 14px",
                  fontFamily: "var(--serif)",
                  fontSize: 14,
                  outline: "none",
                }}
              />
              <button className="btn" onClick={onAsk} disabled={talking}>
                묻는다
              </button>
            </div>

            <div>
              <div
                className="mono"
                style={{
                  fontSize: 10,
                  letterSpacing: ".18em",
                  color: "var(--dim)",
                  marginBottom: 8,
                  display: "flex",
                  justifyContent: "space-between",
                }}
              >
                <span>{sel ? "선택한 증거를 제시한다" : "증거를 고른다"}</span>
                <button
                  onClick={onOpenNote}
                  className="mono"
                  style={{
                    background: "none",
                    border: "none",
                    color: "var(--dim)",
                    cursor: "pointer",
                    fontSize: 10,
                    letterSpacing: ".12em",
                    padding: 0,
                  }}
                >
                  수첩 열기
                </button>
              </div>

              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {game.found.length === 0 && (
                  <span style={{ color: "var(--dim)", fontSize: 12 }}>
                    먼저 현장을 조사한다
                  </span>
                )}
                {game.found.map((e) => (
                  <button
                    key={e}
                    className="btn"
                    data-on={sel === e ? "true" : undefined}
                    onClick={() => {
                      Sound.sfx("page");
                      setSel(sel === e ? null : e);
                    }}
                    style={{
                      opacity: st.presented.includes(e) ? 0.5 : 1,
                    }}
                    title={st.presented.includes(e) ? "이미 제시했다" : undefined}
                  >
                    {e} {EVIDENCE[e].name}
                  </button>
                ))}
              </div>

              {sel && (
                <button
                  className="btn"
                  data-on="true"
                  onClick={onPresent}
                  disabled={waiting}
                  style={{ width: "100%", marginTop: 10, padding: "12px 0" }}
                >
                  {S.name}에게 들이댄다
                </button>
              )}
            </div>
          </>
        ) : (
          <div
            style={{
              border: "1px solid var(--rule)",
              padding: 16,
              color: "var(--frost)",
              fontFamily: "var(--serif)",
              fontSize: 14,
              lineHeight: 1.9,
            }}
          >
            {S.secret}
            <div
              className="mono"
              style={{
                fontSize: 10,
                color: "var(--dim)",
                marginTop: 10,
                letterSpacing: ".12em",
              }}
            >
              진술 붕괴 · 더 물을 것이 없다
            </div>
            {confessed && queue.length === 0 && !busy && (
              <button
                className="btn"
                data-on="true"
                onClick={onAccuse}
                style={{ width: "100%", marginTop: 14, padding: "12px 0" }}
              >
                지목으로 간다
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
