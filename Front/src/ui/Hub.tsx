import { useEffect, useRef, useState } from "react";
import type { GameState } from "../types";
import { SUSPECT_IDS } from "../types";
import type { Mutate } from "../App";
import { formatClock, timeLeft } from "../engine/state";
import { actProgress, canAdvanceAct, advanceAct } from "../engine/acts";
import { CASE } from "../data/case";
import { Sound } from "../audio/sound";
import { portraitSrcs } from "./bits";
import Scene from "./Scene";
import Talk from "./Talk";
import Accuse from "./Accuse";
import Notebook from "./Notebook";

type Tab = "scene" | "talk" | "accuse";

export default function Hub({
  game,
  mutate,
  say,
  onActCard,
  onEnding,
}: {
  game: GameState;
  mutate: Mutate;
  say: (t: string) => void;
  onActCard: () => void;
  onEnding: () => void;
}) {
  const [tab, setTab] = useState<Tab>("scene");
  const [note, setNote] = useState(false);
  const [muted, setMuted] = useState(Sound.isMuted());
  const prog = actProgress(game);
  const left = timeLeft(game);

  // 탭이 곧 공간이다 — 조사·지목은 산장의 바람, 심문은 취조실의 압박.
  useEffect(() => {
    Sound.startAmbient(tab === "talk" ? "interrogation" : "lodge");
  }, [tab]);
  useEffect(() => () => Sound.startAmbient("none"), []);

  // 초상 전량 프리로드 — 표정 전환에서 깜빡이면 연출이 죽는다.
  useEffect(() => {
    for (const id of SUSPECT_IDS) {
      for (const { src } of portraitSrcs(id)) {
        const img = new Image();
        img.src = src;
      }
    }
  }, []);

  // 막 목표를 달성한 순간 한 번만 알린다 — 다음에 뭘 할지 헤매지 않게.
  const prevReady = useRef(false);
  useEffect(() => {
    if (prog.ready && !prevReady.current && game.act < 3) {
      say("막의 목표를 달성했다 — 다음 막으로 넘어갈 수 있다");
      Sound.sfx("unlock");
    }
    prevReady.current = prog.ready;
  }, [prog.ready, game.act, say]);

  // 마감 30분 전 — 한 번만 조인다.
  const warned = useRef(false);
  useEffect(() => {
    if (left <= 30 && !warned.current && !game.ending) {
      warned.current = true;
      say("아침이 가까워진다 — 곧 지목해야 한다");
      Sound.tickBurst(3);
    }
  }, [left, game.ending, say]);

  const nextAct = () => {
    const to = mutate((s) => advanceAct(s));
    if (to) {
      say(`ACT ${to}`);
      onActCard();
    }
  };

  return (
    <>
      <header
        style={{
          borderBottom: "1px solid var(--rule)",
          padding: "10px 14px",
          display: "flex",
          alignItems: "center",
          gap: 10,
          flexWrap: "wrap",
        }}
      >
        <span className="serif" style={{ fontSize: 15, letterSpacing: ".08em" }}>
          {CASE.place}
        </span>
        <span
          className="mono"
          style={{ fontSize: 10, color: "var(--dim)", letterSpacing: ".16em" }}
        >
          ACT {game.act} · {CASE.date}
        </span>

        <div style={{ flex: 1 }} />

        <span
          className="mono"
          style={{
            fontSize: 11,
            letterSpacing: ".1em",
            color: left <= 40 ? "var(--oxblood)" : "var(--frost)",
          }}
          title={`아홉 시까지 ${left}분`}
        >
          {formatClock(game)}
        </span>
        <button
          className="btn"
          onClick={() => setMuted(Sound.toggleMuted())}
          title={muted ? "소리 켜기" : "소리 끄기"}
          style={{ opacity: 0.75 }}
        >
          {muted ? "무음" : "소리"}
        </button>
        <button className="btn" onClick={() => setNote(true)}>
          수첩 {game.found.length}/8
        </button>
      </header>

      {/* 막 목표 — 지금 뭘 해야 하는지 항상 보인다 */}
      <div
        style={{
          padding: "8px 14px",
          borderBottom: "1px solid var(--rule)",
          background: "var(--panel)",
          display: "flex",
          alignItems: "center",
          gap: 10,
          flexWrap: "wrap",
        }}
      >
        <span
          className="serif"
          style={{ fontSize: 13, color: "var(--frost)", flex: 1, minWidth: 200 }}
        >
          {prog.goal}
        </span>
        <span className="mono" style={{ fontSize: 10, color: "var(--dim)" }}>
          {prog.done}/{prog.total}
        </span>
        {canAdvanceAct(game) && (
          <button className="btn" data-on="true" onClick={nextAct}>
            다음 막으로
          </button>
        )}
      </div>

      <nav style={{ display: "flex", borderBottom: "1px solid var(--rule)" }}>
        {(
          [
            ["scene", "조사"],
            ["talk", "심문"],
            ["accuse", "지목"],
          ] as [Tab, string][]
        ).map(([k, t]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className="mono"
            style={{
              flex: 1,
              padding: "11px 0",
              background: "none",
              border: "none",
              cursor: "pointer",
              borderBottom:
                tab === k ? "2px solid var(--sodium)" : "2px solid transparent",
              color: tab === k ? "var(--snow)" : "var(--dim)",
              fontSize: 11,
              letterSpacing: ".2em",
            }}
          >
            {t}
          </button>
        ))}
      </nav>

      <main style={{ flex: 1, overflow: "auto" }}>
        {tab === "scene" && <Scene game={game} mutate={mutate} say={say} />}
        {tab === "talk" && (
          <Talk
            game={game}
            mutate={mutate}
            say={say}
            onOpenNote={() => setNote(true)}
            onAccuse={() => setTab("accuse")}
          />
        )}
        {tab === "accuse" && (
          <Accuse game={game} mutate={mutate} onEnding={onEnding} />
        )}
      </main>

      {note && <Notebook game={game} onClose={() => setNote(false)} />}
    </>
  );
}
