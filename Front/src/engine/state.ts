import type { GameState, SuspectId, SuspectState, ActId } from "../types";
import { TIME, SUSPECT_IDS } from "../types";
import { SUSPECTS } from "../data/suspects";
import { locationsForAct } from "../data/locations";

const SAVE_KEY = "testimony:ch1";
const SCHEMA_VERSION = 1;

/** 진범을 무작위로 뽑는다. 매 판 바뀌는 것이 이 게임의 논지다. */
function rollCulprit(): SuspectId {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return SUSPECT_IDS[buf[0] % SUSPECT_IDS.length];
}

function freshSuspect(id: SuspectId): SuspectState {
  return {
    composure: SUSPECTS[id].base,
    revealed: false,
    done: false,
    admitted: [],
    presented: [],
    turns: 0,
    recent: [],
    deflected: [],
    emotion: "calm",
  };
}

export function createGame(culprit?: SuspectId): GameState {
  const suspects = {} as Record<SuspectId, SuspectState>;
  for (const id of SUSPECT_IDS) suspects[id] = freshSuspect(id);

  return {
    version: SCHEMA_VERSION,
    culprit: culprit ?? rollCulprit(),
    act: 1,
    suspects,
    found: [],
    deepRead: [],
    seen: [],
    locations: locationsForAct(1),
    statements: [],
    watch: "unknown",
    record: [],
    clock: TIME.START,
    accused: null,
    grounds: [],
    ending: null,
    aiCalls: 0,
    aiFailures: 0,
    aiDown: false,
  };
}

export function saveGame(s: GameState): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(s));
  } catch {
    // 저장 실패로 게임을 멈추지 않는다 (시크릿 모드 등)
  }
}

/**
 * 스키마가 어긋나면 조용히 버린다.
 * 개발 중 낡은 세이브로 첫 화면이 죽는 사고가 잦다 (scenario-guide-2 §10).
 */
export function loadGame(): GameState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as GameState;
    if (s?.version !== SCHEMA_VERSION) return null;
    if (!s.culprit || !s.suspects) return null;
    for (const id of SUSPECT_IDS) {
      if (!s.suspects[id]) return null;
    }
    return s;
  } catch {
    return null;
  }
}

export function clearSave(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    /* 무시 */
  }
}

export function hasSave(): boolean {
  return loadGame() !== null;
}

export function advanceClock(s: GameState, minutes: number): void {
  s.clock = Math.min(TIME.DEADLINE, s.clock + minutes);
}

export function formatClock(s: GameState): string {
  const h = Math.floor(s.clock / 60);
  const m = s.clock % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function timeLeft(s: GameState): number {
  return Math.max(0, TIME.DEADLINE - s.clock);
}

export function isOutOfTime(s: GameState): boolean {
  return s.clock >= TIME.DEADLINE;
}

/** 조서에 한 줄 남긴다. 수첩에 쌓인다. */
export function record(s: GameState, who: string, text: string): void {
  s.record = [...s.record, { t: formatClock(s), who, text }].slice(-60);
}

export function setAct(s: GameState, act: ActId): void {
  s.act = act;
  s.locations = locationsForAct(act);
}
