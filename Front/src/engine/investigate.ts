import type { GameState, EvidenceId, LocationId } from "../types";
import { LOCATIONS, spotAvailable, type Hotspot } from "../data/locations";
import { deepReadOf, EVIDENCE } from "../data/evidence";
import { PATTERNS, WATCH_TEXT } from "../data/case";

/** 지금 들어갈 수 있는 장소 */
export function availableLocations(s: GameState): LocationId[] {
  return s.locations.filter((id) => LOCATIONS[id].act <= s.act);
}

export interface SpotView {
  index: number;
  spot: Hotspot;
  seen: boolean;
  locked: boolean;
}

export function spotsAt(s: GameState, loc: LocationId): SpotView[] {
  return LOCATIONS[loc].spots.map((spot, index) => ({
    index,
    spot,
    seen: s.seen.includes(`${loc}:${index}`),
    locked: !spotAvailable(spot, s.act),
  }));
}

export interface InspectResult {
  text: string;
  gained: EvidenceId | null;
  /** 시계 재조사로 결정적 판독이 열렸을 때 */
  opened: EvidenceId | null;
  watchText: string | null;
}

/**
 * 핫스팟 하나를 조사한다.
 *
 * Act 3의 시계 재조사(reexamine)가 이 게임의 축이다 —
 * 여기서 오토매틱 판정이 나오고 용의자 4명이 2명으로 줄어든다.
 */
export function inspect(
  s: GameState,
  loc: LocationId,
  index: number,
): InspectResult {
  const spot = LOCATIONS[loc].spots[index];
  const key = `${loc}:${index}`;
  if (!s.seen.includes(key)) s.seen.push(key);

  let gained: EvidenceId | null = null;
  if (spot.gives && !s.found.includes(spot.gives)) {
    s.found.push(spot.gives);
    gained = spot.gives;
  }

  let opened: EvidenceId | null = null;
  let watchText: string | null = null;

  if (spot.reexamine) {
    const id = spot.reexamine;
    // 증거를 확보하지 않았으면 재조사할 것도 없다.
    if (s.found.includes(id)) {
      const deep = deepReadOf(id, s.culprit);
      if (deep && !s.deepRead.includes(id)) {
        s.deepRead.push(id);
        opened = id;
      }
      if (id === "E1") {
        const verdict = PATTERNS[s.culprit].watch;
        s.watch = verdict;
        watchText = WATCH_TEXT[verdict];
      }
    }
  }

  return { text: spot.text, gained, opened, watchText };
}

/** 확보했고 결정적 판독까지 연 증거의 판독문 */
export function readingOf(s: GameState, id: EvidenceId): string {
  if (!s.found.includes(id)) return "―――";
  if (s.deepRead.includes(id)) {
    return deepReadOf(id, s.culprit) ?? EVIDENCE[id].neutral;
  }
  return EVIDENCE[id].neutral;
}
