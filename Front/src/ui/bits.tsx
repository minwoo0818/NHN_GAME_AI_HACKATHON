import { useEffect, useRef, useState } from "react";
import type { SuspectId, Emotion } from "../types";
import { SUSPECTS } from "../data/suspects";

/** 에셋 경로. vite base 를 존중한다 (GitHub Pages 배포 대비). */
export const art = (name: string) => `${import.meta.env.BASE_URL}art/${name}.webp`;

/* ── 타이핑 ─────────────────────────────────────
   완성 후 한 번에 띄우면 대기가 그대로 체감된다.
   클릭하면 즉시 완성된다. */

export function useTypewriter(text: string, speed = 26) {
  const [shown, setShown] = useState("");
  const [busy, setBusy] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    if (timer.current) window.clearInterval(timer.current);
    if (!text) {
      setShown("");
      setBusy(false);
      return;
    }
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setShown(text);
      setBusy(false);
      return;
    }
    setShown("");
    setBusy(true);
    let i = 0;
    timer.current = window.setInterval(() => {
      i += 1;
      setShown(text.slice(0, i));
      if (i >= text.length) {
        if (timer.current) window.clearInterval(timer.current);
        setBusy(false);
      }
    }, speed);
    return () => {
      if (timer.current) window.clearInterval(timer.current);
    };
  }, [text, speed]);

  const skip = () => {
    if (timer.current) window.clearInterval(timer.current);
    setShown(text);
    setBusy(false);
  };

  return { shown, busy, skip };
}

/* ── 초상 ───────────────────────────────────────
   실제 심문실 이미지를 쓰고, 평정심에 따라 균열이 번진다. */

const CRACKS = [
  "M20,8 L46,34 L38,52 L58,74",
  "M180,10 L152,40 L166,58 L142,86",
  "M8,120 L40,104 L52,124 L30,146",
  "M192,132 L158,120 L150,142 L172,160",
  "M100,4 L92,36 L108,58 L96,92",
  "M60,196 L74,160 L60,138 L82,110",
];

const TONE: Record<Emotion, string> = {
  calm: "saturate(0.9) brightness(0.95)",
  nervous: "saturate(0.75) brightness(0.88) hue-rotate(-6deg)",
  defensive: "saturate(0.85) brightness(0.82) contrast(1.08)",
  angry: "saturate(1.15) brightness(0.9) contrast(1.12) hue-rotate(-10deg)",
  broken: "saturate(0.4) brightness(0.7) contrast(1.15)",
};

export function Portrait({
  id,
  emotion,
  composure,
  flash,
  thinking,
}: {
  id: SuspectId;
  emotion: Emotion;
  composure: number;
  flash?: boolean;
  thinking?: boolean;
}) {
  const cracks = Math.min(CRACKS.length, Math.floor((100 - composure) / 16));
  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        aspectRatio: "720 / 393",
        overflow: "hidden",
        border: "1px solid var(--rule)",
        background: "#070a10",
      }}
    >
      <img
        src={art(SUSPECTS[id].art)}
        alt={SUSPECTS[id].name}
        style={{
          width: "100%",
          height: "100%",
          objectFit: "cover",
          display: "block",
          filter: TONE[emotion],
          transition: "filter .6s ease",
          // 응답을 기다리는 동안 미세하게 숨쉰다 — 멈춘 화면을 보여주지 않는다.
          animation: thinking ? "breathe 2.4s ease-in-out infinite" : undefined,
        }}
      />

      {/* 평정심이 깎일수록 유리에 금이 간다 */}
      <svg
        viewBox="0 0 200 200"
        preserveAspectRatio="none"
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
      >
        <g stroke="var(--snow)" strokeWidth="0.8" fill="none" opacity="0.5">
          {CRACKS.map((d, i) => (
            <path
              key={i}
              d={d}
              strokeDasharray="200"
              strokeDashoffset={i < cracks ? 0 : 200}
              style={{ transition: "stroke-dashoffset .7s ease-out" }}
            />
          ))}
        </g>
      </svg>

      {/* 아래쪽 그라디언트 — 이름표가 읽히게 */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "linear-gradient(to bottom, rgba(7,10,16,.15) 0%, transparent 35%, rgba(7,10,16,.75) 100%)",
          pointerEvents: "none",
        }}
      />

      {flash && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: "var(--oxblood)",
            opacity: 0.34,
            pointerEvents: "none",
            animation: "fadeOut .5s ease-out forwards",
          }}
        />
      )}
    </div>
  );
}

/* ── 평정심 게이지 ─────────────────────────────── */

export function Gauge({ value }: { value: number }) {
  const color =
    value <= 14 ? "var(--oxblood)" : value <= 39 ? "var(--sodium)" : "var(--frost)";
  return (
    <div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "baseline",
          fontFamily: "var(--mono)",
          fontSize: 10,
          letterSpacing: ".14em",
          color: "var(--dim)",
          marginBottom: 6,
        }}
      >
        <span>평정심</span>
        <span style={{ color, fontSize: 12 }}>
          {String(Math.round(value)).padStart(3, "0")}
        </span>
      </div>
      <div
        style={{
          height: 3,
          background: "var(--rule)",
          position: "relative",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            height: "100%",
            width: `${value}%`,
            background: color,
            transition: "width .55s cubic-bezier(.2,.8,.3,1), background .4s",
          }}
        />
      </div>
    </div>
  );
}

/* ── 토스트 ─────────────────────────────────────── */

export function Toast({ text }: { text: string }) {
  if (!text) return null;
  return (
    <div
      className="rise"
      style={{
        position: "fixed",
        bottom: 22,
        left: "50%",
        transform: "translateX(-50%)",
        background: "var(--panel2)",
        border: "1px solid var(--sodium)",
        color: "var(--snow)",
        padding: "10px 18px",
        fontFamily: "var(--mono)",
        fontSize: 11,
        letterSpacing: ".1em",
        zIndex: 50,
        maxWidth: "90vw",
        textAlign: "center",
      }}
    >
      {text}
    </div>
  );
}

export function Label({ children }: { children: React.ReactNode }) {
  return <div className="label">{children}</div>;
}
