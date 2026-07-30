import { useState } from "react";
import type { GameState, LocationId } from "../types";
import { TIME } from "../types";
import type { Mutate } from "../App";
import { LOCATIONS } from "../data/locations";
import { EVIDENCE } from "../data/evidence";
import { availableLocations, spotsAt, inspect } from "../engine/investigate";
import { advanceClock } from "../engine/state";
import { Sound } from "../audio/sound";
import { art } from "./bits";

/**
 * 장소마다 공기의 색이 다르다. 이미지가 없는 장소도 배경이 구분돼야
 * 「이동했다」는 감각이 생긴다.
 */
const TINT: Record<LocationId, string> = {
  boiler: "radial-gradient(ellipse at 30% 70%, rgba(140,46,58,.13), transparent 62%)",
  study: "radial-gradient(ellipse at 70% 30%, rgba(201,129,47,.11), transparent 62%)",
  entry: "radial-gradient(ellipse at 50% 15%, rgba(126,143,168,.13), transparent 65%)",
  kitchen: "radial-gradient(ellipse at 40% 45%, rgba(201,129,47,.07), transparent 60%)",
  rooms: "radial-gradient(ellipse at 60% 50%, rgba(126,143,168,.09), transparent 62%)",
  power: "radial-gradient(ellipse at 50% 65%, rgba(96,168,128,.09), transparent 60%)",
};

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
  /**
   * 조사 결과 원문. inspect() 는 결정적 판독을 이어 붙여 돌려주는데,
   * 정적 데이터(spot.text)만 그리면 그 판독이 화면에 안 보인다 —
   * 눈밭을 파헤쳐도 토스트 한 줄로 끝나버린다. 여기 저장해서 그린다.
   */
  const [texts, setTexts] = useState<Record<string, string>>({});

  const here = locs.includes(loc) ? loc : locs[0];
  const spots = spotsAt(game, here);
  const bg = LOCATIONS[here].art;

  const go = (k: LocationId) => {
    if (k === here) return;
    Sound.sfx("door");
    setLoc(k);
    mutate((s) => advanceClock(s, TIME.TRAVEL));
  };

  const touch = (index: number, locked: boolean, lockReason?: string) => {
    const key = `${here}:${index}`;
    if (locked) {
      Sound.sfx("graze");
      say(lockReason ?? "아직 볼 수 없다");
      return;
    }
    const r = mutate((s) => {
      const out = inspect(s, here, index);
      advanceClock(s, TIME.INSPECT);
      return out;
    });
    if (!r) return;

    setTexts((t) => ({ ...t, [key]: r.text }));

    // 소리의 위계 — 시계 판정 > 결정적 판독 > 증거 확보 > 그냥 본 것
    if (r.watchText) {
      Sound.sfx("verdict");
      say("시계의 정체가 드러났다");
    } else if (r.opened) {
      Sound.sfx("deep");
      say(`결정적 판독 — ${EVIDENCE[r.opened].name}`);
    } else if (r.gained) {
      Sound.sfx("unlock");
      say(`증거 확보 — ${EVIDENCE[r.gained].name}`);
    } else {
      Sound.sfx("page");
    }
  };

  return (
    <div style={{ position: "relative", minHeight: "100%" }}>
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
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: TINT[here],
          pointerEvents: "none",
          transition: "background .6s",
        }}
      />

      <div style={{ position: "relative", padding: 16 }}>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 18 }}>
          {locs.map((k) => (
            <button
              key={k}
              className="btn"
              data-on={here === k ? "true" : undefined}
              onClick={() => go(k)}
            >
              {LOCATIONS[k].name}
            </button>
          ))}
        </div>

        <div style={{ display: "grid", gap: 10, maxWidth: 620 }}>
          {spots.map(({ index, spot, seen, locked, lockReason }) => {
            const key = `${here}:${index}`;
            return (
              <button
                key={index}
                onClick={() => touch(index, locked, lockReason)}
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
                      {lockReason ?? "잠김"}
                    </span>
                  )}
                </div>

                {seen && (
                  <div
                    className="serif"
                    style={{
                      color: "var(--frost)",
                      fontSize: 13,
                      lineHeight: 1.85,
                      whiteSpace: "pre-line",
                    }}
                  >
                    {texts[key] ?? spot.text}
                    {spot.gives && game.found.includes(spot.gives) && (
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
            );
          })}
        </div>
      </div>
    </div>
  );
}
