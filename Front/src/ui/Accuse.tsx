import { useState } from "react";
import type { GameState, SuspectId } from "../types";
import { SUSPECT_IDS } from "../types";
import type { Mutate } from "../App";
import { SUSPECTS } from "../data/suspects";
import { accuse, chainStatus, proofCount } from "../engine/ending";
import { timeLeft } from "../engine/state";
import { WATCH_SPLIT } from "../data/case";

/**
 * 지목. 되돌릴 수 없다는 것을 화면이 말해야 한다.
 * 확인 단계를 반드시 한 번 거친다.
 */
export default function Accuse({
  game,
  mutate,
  onEnding,
}: {
  game: GameState;
  mutate: Mutate;
  onEnding: () => void;
}) {
  const [pick, setPick] = useState<SuspectId | null>(null);
  const chain = chainStatus(game);
  const proofs = proofCount(game);
  const left = timeLeft(game);

  // 시계를 판정했다면 용의자가 둘로 줄어든다.
  const narrowed = game.watch === "unknown" ? null : WATCH_SPLIT[game.watch];

  const confirm = () => {
    if (!pick) return;
    mutate((s) => accuse(s, pick));
    onEnding();
  };

  return (
    <div style={{ padding: 20, maxWidth: 520, margin: "0 auto" }}>
      <p
        className="serif"
        style={{ color: "var(--frost)", lineHeight: 2, fontSize: 14, marginTop: 0 }}
      >
        아침 아홉 시에 제설차가 올라온다. 눈이 걷히면 이들은 흩어진다.
        <br />
        지목은 한 번뿐이고, 되돌릴 수 없다.
      </p>

      <div
        style={{
          border: "1px solid var(--rule)",
          padding: "12px 14px",
          marginBottom: 18,
        }}
      >
        <div
          className="mono"
          style={{ fontSize: 10, letterSpacing: ".18em", color: "var(--dim)" }}
        >
          근거 {proofs}/3 · 남은 시간 {left}분
        </div>
        <div style={{ display: "grid", gap: 4, marginTop: 10 }}>
          {chain.map((c) => (
            <div
              key={c.id}
              className="serif"
              style={{
                fontSize: 12.5,
                color: c.open ? "var(--snow)" : "var(--dim)",
                display: "flex",
                gap: 8,
              }}
            >
              <span className="mono" style={{ fontSize: 10, color: c.open ? "var(--sodium)" : "var(--dim)" }}>
                {c.open ? "■" : "□"}
              </span>
              {c.open ? c.name : "아직 열리지 않은 근거"}
            </div>
          ))}
        </div>
        {proofs < 3 && (
          <div
            className="serif"
            style={{ fontSize: 12, color: "var(--frost)", marginTop: 10, lineHeight: 1.8 }}
          >
            근거가 모자라면 자백을 받아도 입증할 수 없다.
          </div>
        )}
      </div>

      {narrowed && (
        <div
          style={{
            border: "1px solid var(--sodium)",
            padding: "10px 14px",
            marginBottom: 18,
            fontFamily: "var(--serif)",
            fontSize: 12.5,
            lineHeight: 1.9,
          }}
        >
          시계 판정에 따라 남는 사람은 {narrowed.map((id) => SUSPECTS[id].name).join(", ")} 둘이다.
        </div>
      )}

      <div style={{ display: "grid", gap: 8 }}>
        {SUSPECT_IDS.map((id) => {
          const s = game.suspects[id];
          const out = narrowed ? !narrowed.includes(id) : false;
          return (
            <button
              key={id}
              onClick={() => setPick(id)}
              style={{
                textAlign: "left",
                background: pick === id ? "var(--panel2)" : "var(--panel)",
                border: `1px solid ${pick === id ? "var(--sodium)" : "var(--rule)"}`,
                padding: "14px 16px",
                cursor: "pointer",
                color: "var(--snow)",
                opacity: out ? 0.5 : 1,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                <span className="serif" style={{ fontSize: 16 }}>
                  {SUSPECTS[id].name}
                </span>
                {out && (
                  <span className="mono" style={{ fontSize: 9, color: "var(--dim)" }}>
                    시계와 어긋남
                  </span>
                )}
              </div>
              <div
                className="mono"
                style={{ color: "var(--dim)", fontSize: 11, marginTop: 5, letterSpacing: ".06em" }}
              >
                {SUSPECTS[id].job} · 평정심 {Math.round(s.composure)}
                {s.done && " · 진술 붕괴"}
              </div>
            </button>
          );
        })}
      </div>

      {pick && (
        <div
          className="rise"
          style={{
            marginTop: 20,
            border: "1px solid var(--oxblood)",
            padding: 16,
          }}
        >
          <div className="serif" style={{ fontSize: 14, lineHeight: 1.9 }}>
            {SUSPECTS[pick].name}을(를) 지목합니다.
            <br />
            <span style={{ color: "var(--frost)" }}>
              이 선택은 되돌릴 수 없습니다.
            </span>
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
            <button className="btn" onClick={() => setPick(null)}>
              다시 생각한다
            </button>
            <button
              className="btn"
              onClick={confirm}
              style={{
                background: "var(--oxblood)",
                borderColor: "var(--oxblood)",
                color: "var(--snow)",
                flex: 1,
              }}
            >
              지목한다
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
