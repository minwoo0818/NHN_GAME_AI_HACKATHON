import type { GameState, ActId } from "../types";
import { SUSPECT_IDS } from "../types";
import { ACTS } from "../data/case";
import { setAct } from "./state";

/**
 * 3막 진행. 「사건 설계서.txt」 §7.
 * 각 막은 조사 → 심문 → 해금으로 닫힌다.
 */

export interface ActProgress {
  act: ActId;
  goal: string;
  done: number;
  total: number;
  ready: boolean;
}

export function actProgress(s: GameState): ActProgress {
  const act = ACTS[s.act];

  if (s.act === 1) {
    // 네 명 전원의 표면 진술 확보 + 증거 3종 발견.
    // 「03 게임소개및설명문서」 §5
    const spoke = SUSPECT_IDS.filter((id) => s.suspects[id].turns > 0).length;
    const evidence = Math.min(3, s.found.length);
    const done = spoke + evidence;
    return { act: 1, goal: act.goal, done, total: 7, ready: spoke >= 4 && evidence >= 3 };
  }

  if (s.act === 2) {
    // 전원의 평정심을 50 이하로 — 넷 다 무언가를 숨기고 있다는 것이 드러나야 한다.
    const done = SUSPECT_IDS.filter(
      (id) => s.suspects[id].composure <= 50 || s.suspects[id].revealed,
    ).length;
    return { act: 2, goal: act.goal, done, total: 4, ready: done >= 4 };
  }

  // Act 3 — 시계를 재조사했으면 지목할 준비가 된 것으로 본다.
  const done = s.watch === "unknown" ? 0 : 1;
  return { act: 3, goal: act.goal, done, total: 1, ready: done >= 1 };
}

export function canAdvanceAct(s: GameState): boolean {
  return s.act < 3 && actProgress(s).ready;
}

export function advanceAct(s: GameState): ActId | null {
  if (!canAdvanceAct(s)) return null;
  const next = (s.act + 1) as ActId;
  setAct(s, next);
  return next;
}
