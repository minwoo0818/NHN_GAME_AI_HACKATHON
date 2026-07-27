import { useState } from "react";
import type { GameState, LocationId } from "../types";
import { TIME } from "../types";
import type { Mutate } from "../App";
import { LOCATIONS } from "../data/locations";
import { EVIDENCE } from "../data/evidence";
import { availableLocations, spotsAt, inspect } from "../engine/investigate";
import { advanceClock } from "../engine/state";
import { art } from "./bits";

export default function Scene({
  game,
  mutate,
  say,
}: {
  game: GameState;
  mutate: Mutate;
  say: (t: string) => void;
}) {
  const locs = availableLocations(game);
  const [loc, setLoc] = useState<LocationId>(locs[0] ?? "boiler");
  const here = locs.includes(loc) ? loc : locs[0];
  const spots = spotsAt(game, here);
  const bg = LOCATIONS[here].art;

  const touch = (index: number, locked: boolean) => {
    if (locked) {
      say("아직 볼 수 없다");
      return;
    }
    const r = mutate((s) => {
      const out = inspect(s, here, index);
      advanceClock(s, TIME.INSPECT);
      return out;
    });
    if (!r) return;
    if (r.watchText) say("시계의 정체가 드러났다");
    else if (r.opened) say(`결정적 판독 — ${EVIDENCE[r.opened].name}`);
    else if (r.gained) say(`증거 확보 — ${EVIDENCE[r.gained].name}`);
  };

  return (
    <div style={{ position: "relative" }}>
      {bg && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            backgroundImage: `url(${art(bg)})`,
            backgroundSize: "cover",
            backgroundPosition: "center",
            opacity: 0.16,
            filter: "saturate(0.6)",
            pointerEvents: "none",
          }}
        />
      )}

      <div style={{ position: "relative", padding: 16 }}>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 18 }}>
          {locs.map((k) => (
            <button
              key={k}
              className="btn"
              data-on={here === k ? "true" : undefined}
              onClick={() => {
                setLoc(k);
                mutate((s) => advanceClock(s, TIME.TRAVEL));
              }}
            >
              {LOCATIONS[k].name}
            </button>
          ))}
        </div>

        <div style={{ display: "grid", gap: 10, maxWidth: 620 }}>
          {spots.map(({ index, spot, seen, locked }) => (
            <button
              key={index}
              onClick={() => touch(index, locked)}
              disabled={locked}
              style={{
                textAlign: "left",
                background: seen ? "var(--panel)" : "var(--panel2)",
                border: `1px solid ${locked ? "#1b222e" : seen ? "var(--rule)" : "var(--dim)"}`,
                padding: "14px 16px",
                cursor: locked ? "default" : "pointer",
                color: locked ? "var(--dim)" : "var(--snow)",
                transition: "all .25s",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  marginBottom: seen ? 8 : 0,
                }}
              >
                <span
                  style={{
                    width: 5,
                    height: 5,
                    borderRadius: "50%",
                    flexShrink: 0,
                    background: locked
                      ? "var(--dim)"
                      : seen
                        ? "var(--dim)"
                        : "var(--sodium)",
                    animation: !seen && !locked ? "pulse 2s infinite" : "none",
                  }}
                />
                <span className="serif" style={{ fontSize: 15 }}>
                  {spot.title}
                </span>
                {locked && (
                  <span
                    className="mono"
                    style={{ fontSize: 10, color: "var(--dim)", marginLeft: "auto" }}
                  >
                    잠김
                  </span>
                )}
              </div>

              {seen && (
                <div
                  className="serif"
                  style={{ color: "var(--frost)", fontSize: 13, lineHeight: 1.85 }}
                >
                  {spot.text}
                  {spot.gives && (
                    <span
                      className="mono"
                      style={{
                        color: "var(--sodium)",
                        fontSize: 10,
                        marginLeft: 8,
                      }}
                    >
                      {spot.gives} 확보
                    </span>
                  )}
                </div>
              )}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
