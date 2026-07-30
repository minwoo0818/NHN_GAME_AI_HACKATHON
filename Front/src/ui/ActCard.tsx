import { useEffect, useState } from "react";
import type { ActId } from "../types";
import { ACTS } from "../data/case";
import { Sound } from "../audio/sound";

/**
 * 막 전환 인터타이틀.
 * 이게 「한 판」이 아니라 「한 편」으로 읽히게 만드는 장치다.
 */
export default function ActCard({
  act,
  onDone,
}: {
  act: ActId;
  onDone: () => void;
}) {
  const [step, setStep] = useState(0);
  const a = ACTS[act];

  // 정전음 — 이 챕터의 시그니처. 막이 열릴 때마다 같은 소리가 난다.
  useEffect(() => {
    Sound.startAmbient("none");
    Sound.sfx("blackout");
  }, [act]);

  useEffect(() => {
    const t1 = window.setTimeout(() => setStep(1), 500);
    const t2 = window.setTimeout(() => setStep(2), 1500);
    const t3 = window.setTimeout(onDone, 4200);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [act, onDone]);

  return (
    <div
      onClick={onDone}
      style={{
        flex: 1,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        cursor: "pointer",
        padding: 24,
        background: "var(--ink)",
      }}
    >
      <div style={{ textAlign: "center", maxWidth: 480 }}>
        <div
          className="mono"
          style={{
            fontSize: 10,
            letterSpacing: ".34em",
            color: "var(--dim)",
            opacity: step >= 1 ? 1 : 0,
            transition: "opacity .8s",
          }}
        >
          ACT {act}
        </div>

        <h2
          className="serif"
          style={{
            fontSize: 40,
            fontWeight: 400,
            margin: "16px 0 20px",
            letterSpacing: ".16em",
            textIndent: ".16em",
            opacity: step >= 1 ? 1 : 0,
            transform: step >= 1 ? "none" : "translateY(10px)",
            transition: "opacity 1s, transform 1s",
          }}
        >
          {a.title}
        </h2>

        <p
          className="serif"
          style={{
            color: "var(--frost)",
            fontSize: 15,
            lineHeight: 2,
            margin: 0,
            opacity: step >= 2 ? 1 : 0,
            transition: "opacity 1.2s",
          }}
        >
          {a.subtitle}
        </p>

        <div
          className="mono"
          style={{
            marginTop: 40,
            fontSize: 10,
            letterSpacing: ".16em",
            color: "var(--dim)",
            opacity: step >= 2 ? 0.7 : 0,
            transition: "opacity 1.2s",
          }}
        >
          화면을 누르면 넘어갑니다
        </div>
      </div>
    </div>
  );
}
