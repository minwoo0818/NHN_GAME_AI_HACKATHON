import { useState } from "react";
import type { GameState, SuspectId, EvidenceId } from "../types";
import { SUSPECT_IDS } from "../types";
import type { Mutate } from "../App";
import { SUSPECTS } from "../data/suspects";
import { EVIDENCE } from "../data/evidence";
import { accuse, usableGrounds } from "../engine/ending";
import { timeLeft } from "../engine/state";
import { WATCH_SPLIT } from "../data/case";
import { Sound } from "../audio/sound";
import { art } from "./bits";

/**
 * 지목. 「03 게임소개및설명문서」 §4 —
 * 인물 한 명과 근거 증거 세 개를 골라 지목한다.
 *
 * 되돌릴 수 없다는 것을 화면이 말해야 한다. 확인 단계를 반드시 거친다.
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
  const [grounds, setGrounds] = useState<EvidenceId[]>([]);
  const [confirming, setConfirming] = useState(false);

  const usable = usableGrounds(game);
  const left = timeLeft(game);
  const narrowed = game.watch === "unknown" ? null : WATCH_SPLIT[game.watch];
  // 근거 3개가 없어도 지목은 가능하다 — 그게 미완 엔딩이다 (설계서 §9).
  // 3개를 요구하면 근거가 모자란 판에서 지목 자체가 막혀버린다.
  const ready = pick !== null;

  const toggle = (e: EvidenceId) => {
    Sound.sfx("page");
    setGrounds((g) =>
      g.includes(e) ? g.filter((x) => x !== e) : g.length >= 3 ? g : [...g, e],
    );
  };

  const confirm = () => {
    if (!pick) return;
    // 되돌릴 수 없는 순간 — 정전음이 문을 닫는다.
    Sound.sfx("blackout");
    mutate((s) => accuse(s, pick, grounds));
    onEnding();
  };

  return (
    <div style={{ position: "relative", minHeight: "100%" }}>
      {/* 단체샷 — 네 사람이 시신 앞에 서 있다. 이 중 하나다. */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage: `url(${art("group")})`,
          backgroundSize: "cover",
          backgroundPosition: "center 20%",
          opacity: 0.14,
          filter: "saturate(0.6)",
          pointerEvents: "none",
        }}
      />
      <div
        style={{
          position: "relative",
          padding: 20,
          maxWidth: 520,
          margin: "0 auto",
        }}
      >
      <p
        className="serif"
        style={{ color: "var(--frost)", lineHeight: 2, fontSize: 14, marginTop: 0 }}
      >
        아침 아홉 시에 제설차가 올라온다. 눈이 걷히면 이들은 흩어진다.
        <br />
        지목은 한 번뿐이고, 되돌릴 수 없다.
      </p>

      <div
        className="mono"
        style={{
          fontSize: 10,
          letterSpacing: ".16em",
          color: left <= 40 ? "var(--oxblood)" : "var(--dim)",
          marginBottom: 18,
        }}
      >
        남은 시간 {left}분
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
          시계 판정에 따라 남는 사람은{" "}
          {narrowed.map((id) => SUSPECTS[id].name).join(", ")} 둘이다.
        </div>
      )}

      {/* 1단계 — 인물 */}
      <div className="label">누구인가</div>
      <div style={{ display: "grid", gap: 8, marginBottom: 24 }}>
        {SUSPECT_IDS.map((id) => {
          const s = game.suspects[id];
          const out = narrowed ? !narrowed.includes(id) : false;
          return (
            <button
              key={id}
              onClick={() => {
                Sound.sfx("select");
                setPick(id);
              }}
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
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "baseline",
                }}
              >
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
                style={{
                  color: "var(--dim)",
                  fontSize: 11,
                  marginTop: 5,
                  letterSpacing: ".06em",
                }}
              >
                {SUSPECTS[id].job} · 평정심 {Math.round(s.composure)}
                {/* 무죄가 무너지면 알리바이가 확정되어 목록에서 지워진다 */}
                {s.done && (id === game.culprit ? " · 자백함" : " · 알리바이 확정")}
              </div>
            </button>
          );
        })}
      </div>

      {/* 2단계 — 근거 3개 */}
      <div className="label">근거 {grounds.length}/3</div>
      {usable.length === 0 ? (
        <div
          className="serif"
          style={{ color: "var(--dim)", fontSize: 13, lineHeight: 1.9, marginBottom: 24 }}
        >
          아직 결정적 판독까지 연 증거가 없다.
          <br />
          근거 없이 지목하면 자백을 받아도 입증할 수 없다.
        </div>
      ) : (
        <div style={{ display: "grid", gap: 6, marginBottom: 24 }}>
          {usable.map((e) => {
            const on = grounds.includes(e);
            return (
              <button
                key={e}
                onClick={() => toggle(e)}
                style={{
                  textAlign: "left",
                  background: on ? "var(--panel2)" : "var(--panel)",
                  border: `1px solid ${on ? "var(--sodium)" : "var(--rule)"}`,
                  padding: "10px 14px",
                  cursor: "pointer",
                  color: on ? "var(--snow)" : "var(--frost)",
                  display: "flex",
                  gap: 10,
                  alignItems: "baseline",
                }}
              >
                <span
                  className="mono"
                  style={{ fontSize: 10, color: on ? "var(--sodium)" : "var(--dim)" }}
                >
                  {on ? "■" : "□"} {e}
                </span>
                <span className="serif" style={{ fontSize: 13.5 }}>
                  {EVIDENCE[e].name}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {!confirming ? (
        <button
          className="btn"
          data-on={ready ? "true" : undefined}
          disabled={!ready}
          onClick={() => setConfirming(true)}
          style={{ width: "100%", padding: "12px 0" }}
        >
          {pick === null
            ? "인물을 고른다"
            : grounds.length < 3
              ? "이대로 지목한다 (근거 부족)"
              : "지목으로 넘어간다"}
        </button>
      ) : (
        <div className="rise" style={{ border: "1px solid var(--oxblood)", padding: 16 }}>
          <div className="serif" style={{ fontSize: 14, lineHeight: 1.9 }}>
            {pick && SUSPECTS[pick].name}을(를) 지목합니다.
            <div style={{ color: "var(--frost)", fontSize: 13, marginTop: 8 }}>
              근거 —{" "}
              {grounds.length > 0
                ? grounds.map((e) => EVIDENCE[e].name).join(" · ")
                : "없음"}
            </div>
            {grounds.length < 3 && (
              <div style={{ color: "var(--oxblood)", fontSize: 13, marginTop: 8 }}>
                근거가 세 개에 못 미친다. 자백을 받아도 입증하지 못할 수 있다.
              </div>
            )}
            <div style={{ color: "var(--frost)", marginTop: 8 }}>
              이 선택은 되돌릴 수 없습니다.
            </div>
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
            <button className="btn" onClick={() => setConfirming(false)}>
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
    </div>
  );
}
