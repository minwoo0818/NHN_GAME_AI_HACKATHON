import type { GameState, EvidenceId, SuspectId } from "../types";
import { LEAK_THRESHOLD } from "../types";
import { EVIDENCE } from "../data/evidence";

/**
 * 누출 판정. 「04 AI활용기술문서」 §2.
 *
 * AI가 돌려준 leak 은 **제안일 뿐**이다. 해금 여부는 여기서 최종 결정한다.
 * 조건을 만족하지 않으면 leak 을 버리고 대사만 쓴다.
 *
 *   canLeak = 평정심 15 이하
 *           && 그 증거가 등장할 막에 도달했고
 *           && 아직 발견되지 않았다
 *
 * 이 게이트가 없으면 무죄인 인물이 비밀을 너무 쉽게 말하고,
 * AI가 게임 진행을 앞질러 나간다.
 */
export function canLeak(
  s: GameState,
  suspect: SuspectId,
  id: EvidenceId,
): boolean {
  if (s.suspects[suspect].composure > LEAK_THRESHOLD) return false;
  if (s.act < EVIDENCE[id].act) return false;
  if (s.found.includes(id)) return false;
  return true;
}

/**
 * 검증을 통과한 누출만 반영한다.
 * 반환값은 실제로 열린 증거 — 아니면 null.
 */
export function resolveLeak(
  s: GameState,
  suspect: SuspectId,
  leak: EvidenceId | null,
): EvidenceId | null {
  if (!leak) return null;
  if (!EVIDENCE[leak]) return null;
  if (!canLeak(s, suspect, leak)) {
    console.info(`[누출 기각] ${suspect} → ${leak}`);
    return null;
  }
  s.found.push(leak);
  return leak;
}
