import { useCallback, useEffect, useRef, useState } from "react";
import type { GameState, SuspectId } from "./types";
import { createGame, loadGame, saveGame, clearSave } from "./engine/state";
import { blizzardEnding } from "./engine/ending";
import { isOutOfTime } from "./engine/state";
import { Sound } from "./audio/sound";
import { Toast } from "./ui/bits";
import Title from "./ui/Title";
import ActCard from "./ui/ActCard";
import Hub from "./ui/Hub";
import Ending from "./ui/Ending";

type Screen = "title" | "act" | "hub" | "ending";

export default function App() {
  const [screen, setScreen] = useState<Screen>("title");
  const [game, setGame] = useState<GameState | null>(null);
  const [toast, setToast] = useState("");
  const toastTimer = useRef<number | null>(null);

  /**
   * 엔진 함수들은 상태를 제자리에서 바꾼다.
   * 복제 → 변경 → 반영으로 React가 알아채게 한다.
   */
  const mutate = useCallback(
    <T,>(fn: (s: GameState) => T): T | undefined => {
      let out: T | undefined;
      setGame((prev) => {
        if (!prev) return prev;
        const next = structuredClone(prev) as GameState;
        out = fn(next);
        saveGame(next);
        return next;
      });
      return out;
    },
    [],
  );

  const say = useCallback((text: string) => {
    setToast(text);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 2600);
  }, []);

  const startNew = useCallback(() => {
    clearSave();
    const fresh = createGame();
    // 즉시 저장한다. 첫 행동 전에 새로고침하면 진범이 다시 뽑히는데,
    // 이어하기로 진범이 바뀌면 플레이어가 배신감을 느낀다.
    saveGame(fresh);
    setGame(fresh);
    setScreen("act");
  }, []);

  const resume = useCallback(() => {
    const saved = loadGame();
    if (!saved) {
      startNew();
      return;
    }
    setGame(saved);
    setScreen(saved.ending ? "ending" : "hub");
  }, [startNew]);

  const backToTitle = useCallback(() => {
    clearSave();
    setGame(null);
    setScreen("title");
  }, []);

  /**
   * AudioContext 는 사용자 제스처 없이는 못 만든다(자동재생 정책).
   * 어떤 경로로 들어와도 첫 입력에서 깨어나게 전역으로 한 번 건다 —
   * 새로고침으로 허브에 바로 진입하는 경우까지 덮는다.
   */
  useEffect(() => {
    const wake = () => Sound.init();
    window.addEventListener("pointerdown", wake, { once: true });
    window.addEventListener("keydown", wake, { once: true });
    return () => {
      window.removeEventListener("pointerdown", wake);
      window.removeEventListener("keydown", wake);
    };
  }, []);

  /** 아침 아홉 시 — 지목하지 못하면 폭설 엔딩으로 닫힌다. */
  useEffect(() => {
    if (!game || game.ending) return;
    if (screen !== "hub") return;
    if (!isOutOfTime(game)) return;
    mutate((s) => blizzardEnding(s));
    setScreen("ending");
  }, [game, screen, mutate]);

  return (
    <div className="shell">
      {screen === "title" && <Title onNew={startNew} onResume={resume} />}

      {screen === "act" && game && (
        <ActCard act={game.act} onDone={() => setScreen("hub")} />
      )}

      {screen === "hub" && game && (
        <Hub
          game={game}
          mutate={mutate}
          say={say}
          onActCard={() => setScreen("act")}
          onEnding={() => setScreen("ending")}
        />
      )}

      {screen === "ending" && game && (
        <Ending game={game} onRestart={backToTitle} />
      )}

      <Toast text={toast} />
    </div>
  );
}

export type Mutate = <T,>(fn: (s: GameState) => T) => T | undefined;
export type { SuspectId };
