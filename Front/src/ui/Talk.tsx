import { useState } from "react";
import type { GameState, SuspectId, EvidenceId, Emotion } from "../types";
import { TIME, SUSPECT_IDS, bandOf } from "../types";
import type { Mutate } from "../App";
import { SUSPECTS } from "../data/suspects";
import { EVIDENCE } from "../data/evidence";
import { CONFESSION, CLEARED } from "../data/lines";
import { present } from "../engine/present";
import { recoverOthers, pushRecent } from "../engine/composure";
import { advanceClock, record } from "../engine/state";
import { ask } from "../ai/ask";
import { Portrait, Gauge, useTypewriter } from "./bits";

export default function Talk({
  game,
  mutate,
  say,
  onOpenNote,
}: {
  game: GameState;
  mutate: Mutate;
  say: (t: string) => void;
  onOpenNote: () => void;
}) {
  const [who, setWho] = useState<SuspectId>("baek");
  const [q, setQ] = useState("");
  const [line, setLine] = useState("");
  const [emotion, setEmotion] = useState<Emotion>("calm");
  const [sel, setSel] = useState<EvidenceId | null>(null);
  const [flash, setFlash] = useState(false);
  const [shake, setShake] = useState(false);
  const [waiting, setWaiting] = useState(false);
  /** 붕괴 대사를 순서대로 흘린다 */
  const [monologue, setMonologue] = useState<string[]>([]);

  const S = SUSPECTS[who];
  const st = game.suspects[who];
  const { shown, busy, skip } = useTypewriter(line);

  const speak = (text: string, emo: Emotion) => {
    setEmotion(emo);
    setLine(text);
    mutate((s) => record(s, SUSPECTS[who].name, text));
  };

  /** 붕괴 — 자백이든 알리바이 확정이든 여기서 흘러나온다 */
  const runCollapse = (id: SuspectId, confessed: boolean) => {
    const script = confessed ? CONFESSION[id] : CLEARED[id];
    setMonologue(script.slice(1));
    setEmotion("broken");
    setLine(script[0]);
    mutate((s) => record(s, SUSPECTS[id].name, script[0]));
    say(confessed ? "자백" : "용의자에서 제외");
  };

  const nextMonologue = () => {
    if (monologue.length === 0) return;
    const [head, ...rest] = monologue;
    setMonologue(rest);
    setLine(head);
    mutate((s) => record(s, SUSPECTS[who].name, head));
  };

  const onAsk = async () => {
    const text = q.trim();
    if (!text || waiting || st.done) return;
    setQ("");
    setWaiting(true);
    setLine("");

    const out = await ask(game, who, text);

    mutate((s) => {
      s.suspects[who].turns += 1;
      s.suspects[who].emotion = out.emotion;
      pushRecent(s, who, text, out.line);
      recoverOthers(s, who);
      advanceClock(s, TIME.ASK);
      record(s, SUSPECTS[who].name, out.line);
      // 심문 자체로도 조금씩 깎인다. 질문이 무의미하지 않게.
      s.suspects[who].composure = Math.max(0, s.suspects[who].composure - 3);
    });

    setWaiting(false);
    setEmotion(out.emotion);
    setLine(out.line);
  };

  const onPresent = () => {
    if (!sel || waiting || st.done) return;
    const evidence = sel;
    setSel(null);

    const r = mutate((s) => present(s, evidence, who));
    if (!r) return;

    if (r.kind === "graze") {
      if (r.delta > 0) say("빗나갔다 — 평정심 회복");
      const band = bandOf(Math.min(100, st.composure + r.delta));
      speak(
        band === "calm"
          ? "그게 저하고 무슨 상관입니까."
          : "…그건 아까 본 거 아닙니까.",
        "defensive",
      );
      return;
    }

    // 연출은 AI를 기다리지 않는다.
    setFlash(true);
    window.setTimeout(() => setFlash(false), 500);
    if (r.delta <= -25) {
      setShake(true);
      window.setTimeout(() => setShake(false), 420);
    }

    if (r.opened) say(`결정적 판독 — ${EVIDENCE[r.opened].name}`);
    else if (r.reveal) say(`${S.name}의 비밀이 드러났다`);

    if (r.line) speak(r.line, r.collapsed ? "broken" : "nervous");

    if (r.collapsed) {
      window.setTimeout(() => runCollapse(who, r.confessed), 1400);
    }
  };

  const talking = busy || waiting;

  return (
    <div className={shake ? "shake" : undefined}>
      <div style={{ display: "flex", gap: 4, padding: "12px 14px 0", flexWrap: "wrap" }}>
        {SUSPECT_IDS.map((id) => (
          <button
            key={id}
            className="btn"
            data-on={who === id ? "true" : undefined}
            onClick={() => {
              setWho(id);
              setLine("");
              setSel(null);
              setMonologue([]);
              setEmotion(game.suspects[id].emotion);
            }}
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
            else if (monologue.length > 0) nextMonologue();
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
            cursor: busy || monologue.length > 0 ? "pointer" : "default",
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
          {!busy && monologue.length > 0 && (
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
                    onClick={() => setSel(sel === e ? null : e)}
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
          </div>
        )}
      </div>
    </div>
  );
}
