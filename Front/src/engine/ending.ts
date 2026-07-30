import type { GameState, SuspectId, EndingId, EvidenceId } from "../types";
import { PATTERNS, HOOK } from "../data/case";
import { SUSPECTS } from "../data/suspects";
import { EVIDENCE } from "../data/evidence";

/**
 * 엔딩 판정. 「사건 설계서.txt」 §8.
 * 모델 출력을 보지 않는다 — 전부 상태로만 결정된다.
 */

/** 이 판의 결정 체인 3개 중 몇 개를 결정적 판독까지 열었는가 */
export function proofCount(s: GameState): number {
  const chain = PATTERNS[s.culprit].chain;
  return chain.filter((e) => s.deepRead.includes(e)).length;
}

export function chainStatus(
  s: GameState,
): { id: EvidenceId; name: string; open: boolean }[] {
  return PATTERNS[s.culprit].chain.map((id) => ({
    id,
    name: EVIDENCE[id].name,
    open: s.deepRead.includes(id),
  }));
}

/**
 * 지목. 「03 게임소개및설명문서」 §4 —
 * 인물 한 명과 **근거 증거 세 개를 골라** 지목한다.
 *
 * 근거로 제출한 증거가 실제 결정 체인과 맞고, 결정적 판독까지 열려 있어야
 * 진엔딩이 열린다. 증거를 들고만 있는 것으로는 부족하다.
 */
export function accuse(
  s: GameState,
  target: SuspectId,
  grounds: EvidenceId[],
): EndingId {
  s.accused = target;
  s.grounds = grounds;

  if (target !== s.culprit) {
    s.ending = "wrong";
    return s.ending;
  }

  const chain = PATTERNS[s.culprit].chain;
  const valid = grounds.filter(
    (e) => chain.includes(e) && s.deepRead.includes(e),
  );
  s.ending = valid.length >= 3 ? "true" : "partial";
  return s.ending;
}

/** 지목에 쓸 수 있는 증거 — 확보했고 결정적 판독까지 연 것 */
export function usableGrounds(s: GameState): EvidenceId[] {
  return s.deepRead.filter((e) => s.found.includes(e));
}

/** 시간 초과 — 지목하지 못한 채 아침이 온다. */
export function blizzardEnding(s: GameState): EndingId {
  s.accused = null;
  s.ending = "blizzard";
  return s.ending;
}

export interface EndingCopy {
  title: string;
  lead: string;
  body: string[];
}

export function endingCopy(s: GameState): EndingCopy {
  const culprit = SUSPECTS[s.culprit];
  const pattern = PATTERNS[s.culprit];
  const accused = s.accused ? SUSPECTS[s.accused] : null;

  switch (s.ending) {
    case "true":
      return {
        title: "그가 무너졌다",
        lead: `${culprit.name}이(가) 자백했다.`,
        body: [
          `사망 시각은 ${pattern.deathTime}. 시계는 ${
            pattern.watch === "genuine" ? "진짜였다" : "조작된 것이었다"
          }.`,
          "근거 세 가지가 전부 맞물렸다. 경찰이 도착했을 때 더 물을 것이 없었다.",
          "이십 년 전 그 붕괴의 진상도 함께 밝혀졌다. 일곱 명의 이름이 이제야 기록에 올랐다.",
        ],
      };

    case "partial":
      return {
        title: "자백은 받았다",
        lead: `${culprit.name}이(가) 자백했다. 그러나 입증할 수 없었다.`,
        body: [
          "말은 들었지만 근거가 모자랐다. 조서에 남은 것은 정황뿐이다.",
          "변호사가 도착하자 진술은 철회됐다. 그는 사흘 만에 풀려났다.",
          "당신은 옳았다. 옳았다는 것만으로는 아무것도 되지 않았다.",
        ],
      };

    case "wrong":
      return {
        title: "눈이 걷혔다",
        lead: `${accused?.name ?? "무고한 사람"}이(가) 끌려갔다.`,
        body: [
          `진범은 ${culprit.name}이었다.`,
          culprit.secret,
          "그는 아침 열차를 탔다. 창밖으로 눈 덮인 능선이 지나갔고, 그는 한 번도 뒤를 돌아보지 않았다.",
        ],
      };

    default:
      return {
        title: "폭설이 걷혔다",
        lead: "아침이 왔고, 아무도 지목되지 않았다.",
        body: [
          "제설차가 진입로를 열었다. 경찰이 올라왔을 때 네 사람은 각자의 진술을 반복했다.",
          `진범은 ${culprit.name}이었다.`,
          "사건은 미제로 넘어갔다. 서류 한 장이 되어 캐비닛에 들어갔다.",
        ],
      };
  }
}

export const NEXT_CHAPTER = HOOK;
