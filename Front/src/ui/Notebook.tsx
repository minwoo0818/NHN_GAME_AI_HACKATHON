import { useEffect, useState } from "react";
import type { GameState } from "../types";
import { SUSPECT_IDS, EVIDENCE_IDS } from "../types";
import { SUSPECTS } from "../data/suspects";
import { EVIDENCE } from "../data/evidence";
import { readingOf } from "../engine/investigate";
import { WATCH_TEXT } from "../data/case";
import { Sound } from "../audio/sound";
import { Label } from "./bits";

type Tab = "evidence" | "people" | "record";

export default function Notebook({
  game,
  onClose,
}: {
  game: GameState;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<Tab>("evidence");

  useEffect(() => {
    Sound.sfx("notebookOpen");
  }, []);

  const close = () => {
    Sound.sfx("notebookClose");
    onClose();
  };

  return (
    <div
      onClick={close}
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(5,7,11,.88)",
        zIndex: 40,
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "center",
      }}
    >
      <div
        className="rise"
        onClick={(e) => e.stopPropagation()}
        style={{
          background: "var(--panel)",
          borderTop: "1px solid var(--rule)",
          width: "100%",
          maxWidth: 560,
          maxHeight: "84vh",
          overflow: "auto",
          padding: 20,
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 16,
          }}
        >
          <span className="serif" style={{ fontSize: 17 }}>
            수첩
          </span>
          <button className="btn" onClick={close}>
            닫는다
          </button>
        </div>

        <div style={{ display: "flex", gap: 4, marginBottom: 18 }}>
          {(
            [
              ["evidence", "증거"],
              ["people", "인물"],
              ["record", "조서"],
            ] as [Tab, string][]
          ).map(([k, t]) => (
            <button
              key={k}
              className="btn"
              data-on={tab === k ? "true" : undefined}
              onClick={() => {
                Sound.sfx("page");
                setTab(k);
              }}
            >
              {t}
            </button>
          ))}
        </div>

        {tab === "evidence" && (
          <>
            {game.watch !== "unknown" && (
              <div
                style={{
                  border: "1px solid var(--sodium)",
                  padding: "12px 14px",
                  marginBottom: 16,
                  color: "var(--snow)",
                  fontFamily: "var(--serif)",
                  fontSize: 13,
                  lineHeight: 1.9,
                }}
              >
                {WATCH_TEXT[game.watch]}
              </div>
            )}

            <Label>증거 {game.found.length}/8</Label>
            <div style={{ display: "grid", gap: 6 }}>
              {EVIDENCE_IDS.map((id) => {
                const has = game.found.includes(id);
                const deep = game.deepRead.includes(id);
                return (
                  <div
                    key={id}
                    style={{
                      border: `1px solid ${deep ? "var(--sodium)" : has ? "var(--rule)" : "#1b222e"}`,
                      padding: "10px 12px",
                      color: has ? "var(--snow)" : "var(--dim)",
                    }}
                  >
                    <div style={{ display: "flex", gap: 10, alignItems: "baseline" }}>
                      <span
                        className="mono"
                        style={{
                          fontSize: 10,
                          color: deep ? "var(--sodium)" : has ? "var(--frost)" : "var(--dim)",
                        }}
                      >
                        {id}
                      </span>
                      <span className="serif" style={{ fontSize: 14 }}>
                        {has ? EVIDENCE[id].name : "―――"}
                      </span>
                      {deep && (
                        <span
                          className="mono"
                          style={{ fontSize: 9, color: "var(--sodium)", marginLeft: "auto" }}
                        >
                          결정적
                        </span>
                      )}
                    </div>
                    {has && (
                      <div
                        className="serif"
                        style={{
                          color: "var(--frost)",
                          fontSize: 12.5,
                          lineHeight: 1.8,
                          marginTop: 6,
                        }}
                      >
                        {readingOf(game, id)}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}

        {tab === "people" && (
          <div style={{ display: "grid", gap: 8 }}>
            {SUSPECT_IDS.map((id) => {
              const s = game.suspects[id];
              const S = SUSPECTS[id];
              return (
                <div
                  key={id}
                  style={{
                    border: "1px solid var(--rule)",
                    padding: "12px 14px",
                    opacity: s.done ? 0.55 : 1,
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span className="serif" style={{ fontSize: 15 }}>
                      {S.name}
                      <span
                        className="mono"
                        style={{ fontSize: 10, color: "var(--dim)", marginLeft: 8 }}
                      >
                        {S.age} · {S.job}
                      </span>
                    </span>
                    <span className="mono" style={{ fontSize: 11, color: "var(--dim)" }}>
                      {Math.round(s.composure)}
                    </span>
                  </div>

                  <div
                    className="serif"
                    style={{
                      color: "var(--frost)",
                      fontSize: 12.5,
                      marginTop: 8,
                      lineHeight: 1.8,
                    }}
                  >
                    {s.revealed || s.done ? S.secret : S.alibi}
                  </div>

                  {s.admitted.length > 0 && (
                    <ul
                      style={{
                        margin: "10px 0 0",
                        paddingLeft: 16,
                        color: "var(--sodium)",
                        fontSize: 11.5,
                        lineHeight: 1.9,
                        fontFamily: "var(--serif)",
                      }}
                    >
                      {s.admitted.map((a) => (
                        <li key={a}>{a}</li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {tab === "record" && (
          <div style={{ display: "grid", gap: 8 }}>
            {game.record.length === 0 && (
              <span style={{ color: "var(--dim)", fontSize: 12 }}>
                아직 아무 말도 듣지 못했다
              </span>
            )}
            {game.record
              .slice()
              .reverse()
              .map((r, i) => (
                <div
                  key={i}
                  style={{ display: "flex", gap: 10, fontSize: 13, lineHeight: 1.8 }}
                >
                  <span
                    className="mono"
                    style={{
                      fontSize: 10,
                      color: "var(--dim)",
                      flexShrink: 0,
                      paddingTop: 3,
                    }}
                  >
                    {r.t}
                  </span>
                  <span className="serif" style={{ color: "var(--frost)" }}>
                    <span style={{ color: "var(--snow)" }}>{r.who}</span> 「{r.text}」
                  </span>
                </div>
              ))}
          </div>
        )}
      </div>
    </div>
  );
}
