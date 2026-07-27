import type { EvidenceId, SuspectId } from "../types";

/**
 * 대질 테이블. 「사건 설계서.txt」 §6.
 *
 * 증거 8 × 용의자 4 = 32칸 중 **결정적인 12칸만** 손으로 쓴다.
 * 나머지 20칸은 빗나감으로 처리한다 —
 * 결정적인 칸이 결정적으로 느껴지는 이유는 나머지가 평범해서다.
 *
 * `line`은 사전 작성 대사다. AI를 거치지 않는다.
 * `culpritOnly`가 true면 그 인물이 진범인 판에서만 발동한다.
 * `culpritDelta`가 있으면 진범인 판에서 데미지가 커진다.
 *
 * 표의 키는 **증거**다. 한 증거 아래에 여러 인물의 칸이 온다.
 * 주석의 번호는 설계서 §6 표의 행 번호와 일치한다.
 *
 * 자백 직전 4칸(#3 #6 #9 #12)은 각 패턴에 정확히 하나씩 있고,
 * data/case.ts 의 PATTERNS[].finalBlow 와 짝을 이룬다.
 */
export interface ConfrontCell {
  delta: number;
  culpritDelta?: number;
  line: string;
  /** 비밀이 드러나는 칸 */
  reveal?: boolean;
  /** 시인 항목 키 — 프롬프트의 admitted 목록에 들어간다 */
  admits?: string;
  culpritOnly?: boolean;
  /**
   * 이 제시로 그 증거의 결정적 판독이 열린다.
   * 단, 이 판에 해당 판독이 존재할 때만이다 (evidence.ts deepReadOf).
   * 예: E2→차미경은 항상 발동하지만, 결정적 판독은 차미경이 진범일 때만 있다.
   */
  opens?: EvidenceId;
}

type Table = Partial<Record<EvidenceId, Partial<Record<SuspectId, ConfrontCell>>>>;

export const CONFRONT: Table = {
  /** #1 윤세리의 첫 관문. 모든 판에서 발생한다. */
  E8: {
    yoon: {
      delta: -35,
      line: "…이름 말입니까. (잠시) 네. 그건 제 이름이 아닙니다.",
      reveal: true,
      admits: "가명 예약과 취재 목적을 시인했다",
    },
  },

  /** #2 「서재에 들어간 적 없다」가 무너진다 */
  E6: {
    yoon: {
      delta: -20,
      culpritDelta: -40,
      line: "…잔이 두 개였습니까.",
      admits: "서재에 들어간 것을 시인했다",
      opens: "E6",
    },
  },

  /** #3 자백 직전 — 윤세리 패턴. 히터가 01:20에 켜졌다. */
  E4: {
    yoon: {
      delta: -45,
      culpritOnly: true,
      line: "…히터요. (긴 침묵) 방에 없었으니까요. 그 시간에는.",
      admits: "01:05~01:20 부재를 인정했다",
      opens: "E4",
    },
  },

  /** #10 민재우가 밖에 나간 진짜 이유 */
  E3: {
    minu: {
      delta: -25,
      culpritDelta: -35,
      line: "…빚이 좀 있어요. 능선까지 올라가야 전화가 터져서.",
      reveal: true,
      admits: "도박 빚과 통화 목적을 시인했다",
      opens: "E3",
    },
  },

  /** #8 차미경의 예비 열쇠 */
  E2: {
    cha: {
      delta: -20,
      culpritDelta: -40,
      line: "…열쇠는 제가 가지고 있었습니다.",
      admits: "예비 열쇠 소지를 시인했다",
      opens: "E2",
    },
  },

  /** 장부 — 세 인물이 각각 다른 이유로 반응한다. 이 사건의 가장 좋은 함정. */
  E5: {
    /** #4 이십 년의 협박 관계 */
    baek: {
      delta: -30,
      line: "그 인간이 이십 년을 나를 쥐고 있었어요. 이십 년을.",
      reveal: true,
      admits: "협박 관계와 공정 축소를 시인했다",
      opens: "E5",
    },
    /** #9 자백 직전 — 차미경 패턴. 남편 이름이 적힌 합의서. */
    cha: {
      delta: -45,
      culpritOnly: true,
      line: "…그이 이름이 거기 있었습니다. 팔 년을 찾았습니다. 팔 년을.",
      admits: "남편 이름의 합의서를 찾은 것을 인정했다",
      opens: "E5",
    },
    /** #11 상속에서 지워진다는 통보 */
    minu: {
      delta: -30,
      culpritOnly: true,
      line: "…그 사람이 저를 지운다고 했어요. 웃으면서요.",
      admits: "상속 배제 통보를 받은 것을 시인했다",
      opens: "E5",
    },
  },

  /** 수면제 — 두 사람이 각각 다른 이유로 무너진다 */
  E7: {
    /** #5 「23시 30분에 먹고 잤다」가 철회된다 */
    baek: {
      delta: -25,
      culpritDelta: -40,
      line: "…약을 안 먹은 게 죄는 아니잖습니까.",
      admits: "수면제를 먹었다는 진술을 철회했다",
      opens: "E7",
    },
    /** #7 넣은 것은 시인한다. 이유는 아직 말하지 않는다. */
    cha: {
      delta: -25,
      culpritDelta: -40,
      line: "…네. 제가 넣었습니다.",
      reveal: true,
      admits: "차에 수면제를 넣은 것을 시인했다",
      opens: "E7",
    },
  },

  /**
   * 시계 — 자백 직전 두 칸.
   * E1의 결정적 판독 자체는 대질이 아니라 Act 3의 재조사로 열린다.
   * 여기 두 칸은 그 뒤에 오는 마지막 한 방이다.
   */
  E1: {
    /** #6 자백 직전 — 백도훈 패턴. 크라운을 돌린 것을 인정한다. */
    baek: {
      delta: -45,
      culpritOnly: true,
      line: "…크라운이요. (긴 침묵) 그래요. 내가 돌렸습니다.",
      admits: "시계를 조작한 것을 인정했다",
      opens: "E1",
    },
    /** #12 자백 직전 — 민재우 패턴. 01:12에 거기 있었다. */
    minu: {
      delta: -45,
      culpritOnly: true,
      line: "…열두 시 십이 분이요. (말이 끊긴다) 저 거기 있었어요.",
      admits: "01:12에 보일러실에 있었음을 인정했다",
      opens: "E1",
    },
  },
};

/** 빗나갔을 때. 나머지 20칸이 여기로 온다. 평정심이 오히려 회복된다. */
export const GRAZE_DELTA = 5;

export function confrontCell(
  evidence: EvidenceId,
  suspect: SuspectId,
  culprit: SuspectId,
): ConfrontCell | null {
  const cell = CONFRONT[evidence]?.[suspect];
  if (!cell) return null;
  if (cell.culpritOnly && suspect !== culprit) return null;
  return cell;
}
