import { useEffect, useState } from "react";
import type { GameState } from "../types";
import { SUSPECTS } from "../data/suspects";
import { endingCopy, proofCount, chainStatus, NEXT_CHAPTER } from "../engine/ending";
import { formatClock } from "../engine/state";
import { TIME } from "../types";
import { Sound } from "../audio/sound";
import { Portrait, art } from "./bits";

export default function Ending({
  game,
  onRestart,
}: {
  game: GameState;
  onRestart: () => void;
}) {
  const copy = endingCopy(game);
  const [step, setStep] = useState(0);
  const culprit = SUSPECTS[game.culprit];
  const wrong = game.ending === "wrong";
  const chain = chainStatus(game);

  useEffect(() => {
    const ts = [
      window.setTimeout(() => setStep(1), 600),
      window.setTimeout(() => setStep(2), 1800),
      window.setTimeout(() => setStep(3), 3400),
    ];
    return () => ts.forEach(window.clearTimeout);
  }, []);

  // 엔딩의 소리 — 진·미완은 피아노, 오심은 낮은 두 음, 폭설은 바람만.
  useEffect(() => {
    const t = window.setTimeout(() => {
      if (game.ending === "wrong") Sound.playPiano("wrong");
      else if (game.ending === "blizzard") Sound.startAmbient("lodge");
      else Sound.playPiano("ending");
    }, 700);
    return () => window.clearTimeout(t);
  }, [game.ending]);

  const elapsed = game.clock - TIME.START;

  return (
    <div
      style={{
        flex: 1,
        overflow: "auto",
        position: "relative",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
      }}
    >
      <img
        src={art("discovery")}
        alt=""
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          objectFit: "cover",
          opacity: 0.12,
          filter: "saturate(0.5) brightness(0.7)",
        }}
      />
      <div className="snowfall" style={{ opacity: 0.3 }} />

      <div style={{ position: "relative", maxWidth: 520, width: "100%" }}>
        <div
          className="mono"
          style={{
            fontSize: 10,
            letterSpacing: ".3em",
            color: "var(--dim)",
            marginBottom: 18,
            textAlign: "center",
          }}
        >
          CHAPTER 1 — 폭설 산장
        </div>

        <h1
          className="serif"
          style={{
            fontSize: 32,
            fontWeight: 400,
            margin: "0 0 18px",
            lineHeight: 1.5,
            textAlign: "center",
            opacity: step >= 1 ? 1 : 0,
            transition: "opacity 1s",
          }}
        >
          {copy.title}
        </h1>

        <p
          className="serif"
          style={{
            color: "var(--snow)",
            fontSize: 16,
            lineHeight: 2,
            textAlign: "center",
            margin: "0 0 24px",
            opacity: step >= 1 ? 1 : 0,
            transition: "opacity 1.2s",
          }}
        >
          {copy.lead}
        </p>

        {/* 오심 — 진범이 마지막 컷에서 플레이어를 정면으로 본다 */}
        {wrong && step >= 2 && (
          <div className="fade" style={{ margin: "0 0 24px" }}>
            <Portrait
              id={game.culprit}
              emotion="calm"
              composure={100}
            />
          </div>
        )}

        <div
          style={{
            opacity: step >= 2 ? 1 : 0,
            transition: "opacity 1.2s",
            marginBottom: 26,
          }}
        >
          {copy.body.map((b, i) => (
            <p
              key={i}
              className="serif"
              style={{
                color: "var(--frost)",
                fontSize: 14,
                lineHeight: 2,
                margin: "0 0 12px",
              }}
            >
              {b}
            </p>
          ))}
        </div>

        {/* 리캡 — 이번 판의 진범과 놓친 결정 체인. 「03 게임소개및설명문서」 §4 */}
        <div
          style={{
            border: "1px solid var(--rule)",
            padding: 16,
            marginBottom: 20,
            opacity: step >= 3 ? 1 : 0,
            transition: "opacity 1s",
          }}
        >
          <div
            className="mono"
            style={{ fontSize: 10, letterSpacing: ".2em", color: "var(--dim)", marginBottom: 10 }}
          >
            이번 판의 진범
          </div>
          <div className="serif" style={{ fontSize: 18 }}>
            {culprit.name}
            <span className="mono" style={{ fontSize: 10, color: "var(--dim)", marginLeft: 8 }}>
              {culprit.age} · {culprit.job}
            </span>
          </div>
          <div
            className="serif"
            style={{ color: "var(--frost)", fontSize: 13, marginTop: 8, lineHeight: 1.9 }}
          >
            {culprit.secret}
          </div>

          <div
            className="mono"
            style={{
              fontSize: 10,
              letterSpacing: ".2em",
              color: "var(--dim)",
              margin: "16px 0 10px",
              borderTop: "1px solid var(--rule)",
              paddingTop: 14,
            }}
          >
            결정 체인
          </div>
          <div style={{ display: "grid", gap: 5 }}>
            {chain.map((c) => {
              const used = game.grounds.includes(c.id);
              return (
                <div
                  key={c.id}
                  className="serif"
                  style={{
                    fontSize: 12.5,
                    display: "flex",
                    gap: 8,
                    color: c.open ? "var(--snow)" : "var(--dim)",
                  }}
                >
                  <span
                    className="mono"
                    style={{
                      fontSize: 10,
                      color: used ? "var(--sodium)" : c.open ? "var(--frost)" : "var(--dim)",
                      flexShrink: 0,
                    }}
                  >
                    {c.id}
                  </span>
                  <span style={{ flex: 1 }}>{c.name}</span>
                  <span className="mono" style={{ fontSize: 9, color: "var(--dim)" }}>
                    {used ? "제출" : c.open ? "놓침" : "못 찾음"}
                  </span>
                </div>
              );
            })}
          </div>

          <div
            className="mono"
            style={{
              fontSize: 10,
              color: "var(--dim)",
              marginTop: 14,
              lineHeight: 2,
              letterSpacing: ".08em",
              borderTop: "1px solid var(--rule)",
              paddingTop: 12,
            }}
          >
            소요 {Math.floor(elapsed / 60)}시간 {elapsed % 60}분 · 아침 {formatClock(game)}
            <br />
            증거 {game.found.length}/8 · 근거 {proofCount(game)}/3 · AI 호출 {game.aiCalls}회
            {game.aiFailures > 0 && ` (폴백 ${game.aiFailures})`}
          </div>
        </div>

        {/* 다음 챕터 훅 — 네 엔딩 공통 */}
        <div
          style={{
            borderLeft: "2px solid var(--sodium)",
            paddingLeft: 14,
            marginBottom: 26,
            opacity: step >= 3 ? 1 : 0,
            transition: "opacity 1.4s",
          }}
        >
          <p
            className="serif"
            style={{ color: "var(--frost)", fontSize: 13.5, lineHeight: 2, margin: 0 }}
          >
            {NEXT_CHAPTER.beat}
          </p>
          <div
            className="mono"
            style={{
              fontSize: 11,
              letterSpacing: ".2em",
              color: "var(--sodium)",
              marginTop: 14,
            }}
          >
            {NEXT_CHAPTER.next}
          </div>
        </div>

        <button
          className="btn"
          data-on="true"
          onClick={onRestart}
          style={{ width: "100%", padding: "12px 0" }}
        >
          다시 조사한다
        </button>

        <p
          className="mono"
          style={{
            color: "var(--dim)",
            fontSize: 10,
            marginTop: 16,
            textAlign: "center",
            letterSpacing: ".12em",
            lineHeight: 1.9,
          }}
        >
          진범은 판마다 바뀝니다
          <br />
          같은 사건, 네 개의 진실
        </p>
      </div>
    </div>
  );
}
