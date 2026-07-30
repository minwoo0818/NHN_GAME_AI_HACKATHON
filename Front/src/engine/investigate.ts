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
  /** 왜 잠겼는가 — 이유 없는 「잠김」은 플레이어에게 버그로 읽힌다 */
  lockReason?: string;
}

export function spotsAt(s: GameState, loc: LocationId): SpotView[] {
  return LOCATIONS[loc].spots.map((spot, index) => {
    const actLocked = !spotAvailable(spot, s.act);
    const needLocked =
      !!spot.needsEvidence && !s.found.includes(spot.needsEvidence);
    return {
      index,
      spot,
      seen: s.seen.includes(`${loc}:${index}`),
      locked: actLocked || needLocked,
      lockReason: actLocked
        ? "아직 볼 때가 아니다"
        : needLocked
          ? "단서가 더 필요하다"
          : undefined,
    };
  });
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
/** 결정적 판독을 연다. 이 판에 그 판독이 존재할 때만 열린다. */
function openDeep(s: GameState, id: EvidenceId): EvidenceId | null {
  if (!deepReadOf(id, s.culprit)) return null;
  if (s.deepRead.includes(id)) return null;
  s.deepRead.push(id);
  return id;
}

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

  // 이 핫스팟이 결정적 판독을 여는가.
  // needsAlso 가 있으면 짝이 되는 핫스팟까지 조사돼 있어야 한다 (E7의 찻잔+약통).
  if (spot.opensDeep) {
    const paired = (spot.needsAlso ?? []).every((k) => s.seen.includes(k));
    if (paired) opened = openDeep(s, spot.opensDeep);
  }

  // 짝을 나중에 채운 경우 — 이 핫스팟을 보는 순간 상대편 조건이 완성될 수 있다.
  if (!opened) {
    for (const [lid, l] of Object.entries(LOCATIONS)) {
      l.spots.forEach((sp, i) => {
        if (opened || !sp.opensDeep || !sp.needsAlso) return;
        if (!s.seen.includes(`${lid}:${i}`)) return;
        if (!sp.needsAlso.every((k) => s.seen.includes(k))) return;
        opened = openDeep(s, sp.opensDeep);
      });
    }
  }

  if (spot.reexamine) {
    const id = spot.reexamine;
    // 증거를 확보하지 않았으면 재조사할 것도 없다.
    if (s.found.includes(id)) {
      opened = openDeep(s, id) ?? opened;
      if (id === "E1") {
        const verdict = PATTERNS[s.culprit].watch;
        s.watch = verdict;
        watchText = WATCH_TEXT[verdict];
      }
    }
  }

  // 결정적 판독이 열렸으면 그 문장을 이어 붙인다.
  // 바깥 눈밭처럼 아무것도 안 나오는 판도 있다 — 그때는 핫스팟 문장만 남는다.
  const deep = opened ? deepReadOf(opened, s.culprit) : null;
  const text = deep ? `${spot.text}\n\n${deep}` : spot.text;

  return { text, gained, opened, watchText };
}

/** 확보했고 결정적 판독까지 연 증거의 판독문 */
export function readingOf(s: GameState, id: EvidenceId): string {
  if (!s.found.includes(id)) return "―――";
  if (s.deepRead.includes(id)) {
    return deepReadOf(id, s.culprit) ?? EVIDENCE[id].neutral;
  }
  return EVIDENCE[id].neutral;
}
