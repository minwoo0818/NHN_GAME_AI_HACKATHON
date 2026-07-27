import type {
  GameState,
  SuspectId,
  EvidenceId,
  PresentResult,
} from "../types";
import { confrontCell, GRAZE_DELTA } from "../data/confront";
import { deepReadOf } from "../data/evidence";
import { applyDelta, addAdmission } from "./composure";

/**
 * 증거 제시 판정. **AI를 호출하지 않는다.**
 *
 * 대화의 자연스러움은 AI가, 게임의 판정은 코드가 담당한다.
 * 모델이 헛소리를 해도 사건의 진실은 흔들리지 않는다.
 */
export function present(
  s: GameState,
  evidence: EvidenceId,
  target: SuspectId,
): PresentResult {
  const st = s.suspects[target];
  const cell = confrontCell(evidence, target, s.culprit);

  // 빗나감 — 나머지 20칸. 평정심이 오히려 회복된다.
  if (!cell) {
    if (!st.presented.includes(evidence)) st.presented.push(evidence);
    applyDelta(s, target, GRAZE_DELTA);
    return {
      kind: "graze",
      delta: GRAZE_DELTA,
      line: null,
      reveal: false,
      admits: null,
      opened: null,
      collapsed: false,
      confessed: false,
    };
  }

  // 같은 증거를 두 번 들이대도 다시 깎이지 않는다.
  if (st.presented.includes(evidence)) {
    return {
      kind: "graze",
      delta: 0,
      line: null,
      reveal: false,
      admits: null,
      opened: null,
      collapsed: false,
      confessed: false,
    };
  }
  st.presented.push(evidence);

  const isCulprit = target === s.culprit;
  const delta =
    isCulprit && cell.culpritDelta !== undefined ? cell.culpritDelta : cell.delta;

  const dmg = applyDelta(s, target, delta);

  if (cell.reveal) st.revealed = true;
  if (cell.admits) addAdmission(s, target, cell.admits);

  // 결정적 판독은 이 판에 그 판독이 실제로 존재할 때만 열린다.
  // 예: E2→차미경은 항상 발동하지만, 결정적 판독은 차미경이 진범일 때만 있다.
  let opened: EvidenceId | null = null;
  if (cell.opens && deepReadOf(cell.opens, s.culprit)) {
    if (!s.deepRead.includes(cell.opens)) {
      s.deepRead.push(cell.opens);
      opened = cell.opens;
    }
  }

  return {
    kind: "decisive",
    delta,
    line: cell.line,
    reveal: !!cell.reveal,
    admits: cell.admits ?? null,
    opened,
    collapsed: dmg.collapsed,
    confessed: dmg.collapsed && isCulprit,
  };
}
