import type { GameState, SuspectId, Band } from "../types";
import { bandOf, BAND_EMOTION } from "../types";
import { SUSPECTS } from "../data/suspects";

/**
 * 평정심. 「사건 설계서.txt」 §3의 base/recover 를 그대로 쓴다.
 *
 * 회복이 있는 것이 이 게임의 압박 장치다 —
 * 백도훈은 화를 내며 8씩 되돌아오고, 차미경은 2밖에 안 돌아오지만
 * 한 번 무너지면 되돌아오지 않는다.
 */

export function bandOfSuspect(s: GameState, id: SuspectId): Band {
  return bandOf(s.suspects[id].composure);
}

export interface DamageResult {
  collapsed: boolean;
  bandChanged: boolean;
  band: Band;
  from: number;
  to: number;
}

export function applyDelta(
  s: GameState,
  id: SuspectId,
  delta: number,
): DamageResult {
  const st = s.suspects[id];
  const from = st.composure;
  const before = bandOf(from);

  const to = Math.max(0, Math.min(100, from + delta));
  st.composure = to;

  const band = bandOf(to);
  st.emotion = BAND_EMOTION[band];

  const collapsed = to <= 0 && !st.done;
  if (collapsed) st.done = true;

  return { collapsed, bandChanged: band !== before, band, from, to };
}

/**
 * 턴이 끝날 때 다른 용의자들이 조금씩 회복한다.
 * 방금 심문한 인물은 회복하지 않는다 — 몰아붙이는 것이 통해야 한다.
 * 이미 무너진 인물도 회복하지 않는다.
 */
export function recoverOthers(s: GameState, except: SuspectId): void {
  for (const id of Object.keys(s.suspects) as SuspectId[]) {
    if (id === except) continue;
    const st = s.suspects[id];
    if (st.done) continue;
    st.composure = Math.min(100, st.composure + SUSPECTS[id].recover);
    st.emotion = BAND_EMOTION[bandOf(st.composure)];
  }
}

export function addAdmission(s: GameState, id: SuspectId, key: string): void {
  const st = s.suspects[id];
  if (!st.admitted.includes(key)) st.admitted.push(key);
}

/** 최근 대화 3턴만 유지한다. 프롬프트 요약에 쓴다 — 별도 API 호출은 없다. */
export function pushRecent(
  s: GameState,
  id: SuspectId,
  q: string,
  a: string,
): void {
  const st = s.suspects[id];
  st.recent = [...st.recent, `문: ${q} / 답: ${a}`].slice(-3);
}

export function buildRecent(s: GameState, id: SuspectId): string {
  const st = s.suspects[id];
  if (st.recent.length === 0) return "(아직 대화 없음)";
  return st.recent.join("\n");
}
