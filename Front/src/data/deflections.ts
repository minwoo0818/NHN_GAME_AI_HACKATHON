import type { SuspectId } from "../types";

/**
 * 혐의 전환 목록. 「사건 설계서」 rev.2 §4.
 *
 * 평정심 30 이하로 떨어진 인물은 **이 목록에서 하나를 골라** 다른 사람을 지목한다.
 *
 * **AI가 새로 만들지 않는다. 목록에서 선택한다.**
 * 자유 생성을 허용하면 진술표에 없는 사실이 생기고, 플레이어가 그것을 들고 갔을 때
 * 대질 테이블에 없으므로 「빗나감」으로 처리된다.
 * 모순 판정이 코어인 게임에서 대사를 신뢰할 수 없게 되는 순간 게임이 붕괴한다.
 *
 * 목록의 모든 항목은 **실제로 참인 사실**을 가리킨다 —
 * 네 사람 모두 진짜로 숨기는 것이 있기 때문이다.
 * 따라서 거짓 정보가 아니라 정당한 레드 헤링이며,
 * 동시에 유형 B 모순(진술 대 진술)의 재료가 된다.
 */
export interface Deflection {
  line: string;
  /** 가리키는 대상 — 수첩에 「누가 누구를 지목했는가」로 쌓인다 */
  points: SuspectId;
  /** 가리키는 증거나 사건 (표시용) */
  about: string;
}

export const DEFLECTIONS: Record<SuspectId, Deflection[]> = {
  yoon: [
    { line: "부엌 사람은 왜 새벽에 깨어 있었을까요.", points: "cha", about: "E7" },
    { line: "조카분이 밖에 나갔다 온 건 아시나요.", points: "minu", about: "E3" },
    {
      line: "어제 서재에서 소리가 났습니다. 두 사람이었어요.",
      points: "baek",
      about: "20:30",
    },
  ],

  baek: [
    { line: "그 여자 이름이 진짜 이름이 아니라던데요.", points: "yoon", about: "E8" },
    {
      line: "부엌에서 일하는 사람이 열쇠를 다 갖고 있잖습니까.",
      points: "cha",
      about: "E2",
    },
    {
      line: "조카라는 놈이 돈이 급했어요. 그건 확실합니다.",
      points: "minu",
      about: "도박 빚",
    },
  ],

  cha: [
    {
      line: "그 여자분이 방명록에 쓴 이름이, 신분증과 달랐습니다.",
      points: "yoon",
      about: "E8",
    },
    {
      // 남을 지목하면서 자기 알리바이를 끼워 넣는데, 그 알리바이가 비어 있다.
      // 의도적이다 — 유형 B 모순의 재료가 된다.
      line: "새벽에 현관문이 열렸습니다. 저는 주방에 있었고요.",
      points: "minu",
      about: "E3",
    },
    {
      line: "사장님이 저녁에 그분과 큰 소리를 내셨습니다.",
      points: "baek",
      about: "20:30",
    },
  ],

  minu: [
    {
      line: "그 작가분이요? 저 그분 이름 검색해봤는데 안 나와요.",
      points: "yoon",
      about: "E8",
    },
    {
      line: "아줌마가 그 사람 차에 뭐 넣는 거 봤는데. 아 아니다, 아닐 수도 있고.",
      points: "cha",
      about: "E7",
    },
    {
      line: "아저씨가 어제 서재에서 소리 지르는 거 다 들렸어요.",
      points: "baek",
      about: "20:30",
    },
  ],
};

/** 혐의 전환이 발동하는 평정심. rev.2 §4 */
export const DEFLECT_THRESHOLD = 30;

/** 아직 쓰지 않은 것을 우선 고른다. 전부 썼으면 더 이상 발동하지 않는다. */
export function pickDeflection(
  id: SuspectId,
  used: string[],
): Deflection | null {
  const fresh = DEFLECTIONS[id].filter((d) => !used.includes(d.line));
  if (fresh.length === 0) return null;
  return fresh[Math.floor(Math.random() * fresh.length)];
}
