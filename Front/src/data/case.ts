import type { EvidenceId, SuspectId, ActId, WatchVerdict } from "../types";

/** 「사건 설계서.txt」 §1 */
export const CASE = {
  place: "설우재",
  where: "강원도 산장",
  date: "1월 18일",
  victim: { name: "오정한", age: 58, role: "산장 주인" },
  discovery: "1월 18일 06시 40분, 보일러실 계단 아래. 후두부 손상. 차미경이 발견했다.",
  /** 보일러실이 밤새 가동돼 체온 하강이 왜곡됐다. 그래서 시계가 유일한 단서가 된다. */
  deathWindow: "23:00 ~ 03:00",
  premise:
    "이십 년 전 오정한은 건설 현장 안전관리자였다. 붕괴로 일곱 명이 죽었고 그는 무혐의로 풀려났다. " +
    "설우재를 산 돈은 합의금이 아니라 입막음 대가였다. " +
    "네 사람은 각기 다른 이유로, 그러나 모두 그 붕괴로 이어지는 실을 쥐고 이 산장에 있다.",
} as const;

/** 전원 공통 확정 사실. 프롬프트에 그대로 주입해 AI가 사건과 모순되지 않게 한다. */
export const TIMELINE: { time: string; event: string }[] = [
  { time: "19:00", event: "저녁 식사. 차미경이 준비. 다섯 명 전원 참석." },
  { time: "20:30", event: "오정한이 백도훈을 서재로 부름. 문 밖까지 언성이 새어나옴." },
  { time: "21:40", event: "백도훈이 서재에서 나옴." },
  { time: "22:10", event: "차미경이 오정한의 서재에 차를 가져감. 그 차에 수면제가 들어 있었다." },
  { time: "23:00", event: "각자 방으로 흩어짐." },
  { time: "00:40", event: "정전. 폭설로 인한 것으로 기록됨." },
  { time: "01:05", event: "복전." },
  { time: "01:12", event: "오정한의 손목시계가 멈춘 시각." },
  { time: "02:30", event: "민재우가 산장 밖에서 돌아옴." },
  { time: "06:40", event: "차미경이 보일러실에서 시신 발견." },
];

/**
 * 진실 테이블. 「사건 설계서.txt」 §5.
 *
 * 각 패턴은 증거 3개로 확정된다. 최종 지목 시 이 3개를 **결정적 판독까지**
 * 열어둔 상태여야 진엔딩이 열린다.
 */
export interface Pattern {
  culprit: SuspectId;
  watch: Exclude<WatchVerdict, "unknown">;
  chain: [EvidenceId, EvidenceId, EvidenceId];
  deathTime: string;
  /** 자백 직전 마지막 한 방 */
  finalBlow: EvidenceId;
}

export const PATTERNS: Record<SuspectId, Pattern> = {
  yoon: {
    culprit: "yoon",
    watch: "genuine",
    chain: ["E1", "E4", "E6"],
    deathTime: "01:12",
    finalBlow: "E4",
  },
  baek: {
    culprit: "baek",
    watch: "staged",
    chain: ["E1", "E7", "E5"],
    deathTime: "00:50경",
    finalBlow: "E1",
  },
  cha: {
    culprit: "cha",
    watch: "staged",
    chain: ["E1", "E2", "E7"],
    deathTime: "00:55경",
    finalBlow: "E5",
  },
  minu: {
    culprit: "minu",
    watch: "genuine",
    chain: ["E1", "E3", "E5"],
    deathTime: "01:12",
    finalBlow: "E1",
  },
};

/**
 * 시계가 용의자를 반으로 가른다. 「사건 설계서.txt」 §2 장치 2.
 *
 * 오정한의 시계는 오토매틱이다. 착용자가 죽어도 파워리저브로 여덟 시간은 더 간다.
 * 따라서 01:12에 멈춘 시계는 충격으로 부서졌거나, 누가 맞춰 놓고 멈춘 것이다.
 *
 * 플레이어가 먼저 풀 문제는 「누가 죽였나」가 아니라 **「시계가 진짜인가」**다.
 */
export const WATCH_SPLIT: Record<Exclude<WatchVerdict, "unknown">, SuspectId[]> = {
  // 01:12에 알리바이가 없는 둘
  genuine: ["yoon", "minu"],
  // 01:12에만 알리바이가 있는 둘 — 그래서 시계를 옮길 동기가 있다
  staged: ["baek", "cha"],
};

export const WATCH_TEXT: Record<Exclude<WatchVerdict, "unknown">, string> = {
  genuine:
    "시계는 진짜다. 사망은 01시 12분. 그 시각에 알리바이가 없는 사람은 윤세리와 민재우 둘이다.",
  staged:
    "시계는 조작됐다. 실제 사망은 정전 중이다. 01시 12분에만 알리바이가 있는 사람은 백도훈과 차미경 둘이다.",
};

/** 3막 구조. 「사건 설계서.txt」 §7 */
export interface Act {
  id: ActId;
  title: string;
  subtitle: string;
  /** 이 막에서 열리는 장소 */
  unlocks: string[];
  /** 막을 닫는 조건 설명 (플레이어에게 보인다) */
  goal: string;
}

export const ACTS: Record<ActId, Act> = {
  1: {
    id: 1,
    title: "아침",
    subtitle: "여섯 시 사십 분, 차미경이 보일러실 문을 열었다.",
    unlocks: ["보일러실", "서재", "현관"],
    goal: "네 사람의 진술을 받고, 증거 세 가지를 찾는다.",
  },
  2: {
    id: 2,
    title: "거짓말",
    subtitle: "넷 다 무언가를 숨기고 있다. 문제는 그게 전부 살인은 아니라는 것이다.",
    unlocks: ["주방", "각자의 방"],
    goal: "네 사람 전원의 평정심을 50 이하로 떨어뜨려 비밀을 드러낸다.",
  },
  3: {
    id: 3,
    title: "시계",
    subtitle: "그 시계는 오토매틱이다. 주인이 죽어도 여덟 시간은 더 간다.",
    unlocks: ["전력실", "시계 재조사"],
    goal: "시계를 재조사해 용의자를 둘로 줄이고, 진범을 무너뜨린다.",
  },
};

/** 다음 챕터 훅. 엔딩 4종 공통. 「사건 설계서.txt」 §8 */
export const HOOK = {
  beat:
    "오정한의 장부 마지막 장에 이니셜이 다섯 개 있다. 윤·백·차·민 — 그리고 하나 더. " +
    "이 산장에 없던 사람. 그리고 그 이니셜 옆의 금액만 이십 년 동안 한 번도 지불되지 않았다.",
  next: "Chapter 2 — 다섯 번째 이름",
} as const;
