import { useEffect, useState } from "react";
import { art } from "./bits";
import { hasSave } from "../engine/state";
import { CASE } from "../data/case";
import { Sound } from "../audio/sound";

export default function Title({
  onNew,
  onResume,
}: {
  onNew: () => void;
  onResume: () => void;
}) {
  const [lit, setLit] = useState(false);
  const [muted, setMuted] = useState(Sound.isMuted());
  const saved = hasSave();

  // 버튼 클릭이 첫 제스처다 — 여기서 오디오를 깨운다.
  const start = (go: () => void) => () => {
    Sound.init();
    go();
  };

  // 검은 화면에서 시작해 산장이 떠오른다.
  useEffect(() => {
    const t = window.setTimeout(() => setLit(true), 350);
    return () => window.clearTimeout(t);
  }, []);

  return (
    <div
      style={{
        flex: 1,
        position: "relative",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
        padding: 24,
      }}
    >
      <img
        src={art("lodge")}
        alt=""
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          objectFit: "cover",
          opacity: lit ? 0.42 : 0,
          transition: "opacity 2.2s ease",
          filter: "saturate(0.7) brightness(0.75)",
        }}
      />
      <div className="snowfall" />
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(ellipse at 50% 45%, transparent 20%, rgba(10,13,19,.85) 75%)",
        }}
      />

      <div
        className="fade"
        style={{ position: "relative", textAlign: "center", maxWidth: 460 }}
      >
        <div
          className="mono"
          style={{
            fontSize: 10,
            letterSpacing: ".34em",
            color: "var(--dim)",
            marginBottom: 22,
          }}
        >
          CHAPTER 1
        </div>

        <h1
          className="serif"
          style={{
            fontSize: 58,
            fontWeight: 400,
            margin: "0 0 8px",
            letterSpacing: ".22em",
            textIndent: ".22em",
          }}
        >
          증언
        </h1>

        <div
          className="serif"
          style={{ fontSize: 15, color: "var(--frost)", marginBottom: 34 }}
        >
          폭설 산장
        </div>

        <p
          className="serif"
          style={{
            color: "var(--frost)",
            fontSize: 14,
            lineHeight: 2,
            margin: "0 0 34px",
          }}
        >
          {CASE.where} 「{CASE.place}」. 폭설로 진입로가 끊겼다.
          <br />
          주인이 죽었고, 남은 것은 네 사람과 아침까지의 시간뿐이다.
        </p>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 10,
            alignItems: "center",
          }}
        >
          {saved && (
            <button
              className="btn"
              data-on="true"
              onClick={start(onResume)}
              style={{ minWidth: 220 }}
            >
              이어서 조사한다
            </button>
          )}
          <button
            className="btn"
            data-on={!saved ? "true" : undefined}
            onClick={start(onNew)}
            style={{ minWidth: 220 }}
          >
            {saved ? "처음부터 다시" : "조사를 시작한다"}
          </button>
          <button
            className="btn"
            onClick={() => {
              Sound.init();
              setMuted(Sound.toggleMuted());
            }}
            style={{ minWidth: 220, opacity: 0.7 }}
          >
            소리 {muted ? "꺼짐" : "켜짐"}
          </button>
        </div>

        <p
          className="mono"
          style={{
            color: "var(--dim)",
            fontSize: 10,
            marginTop: 26,
            letterSpacing: ".14em",
            lineHeight: 1.9,
          }}
        >
          진범은 판마다 바뀝니다
          <br />
          공략을 봐도 소용없습니다
        </p>
      </div>
    </div>
  );
}
