/**
 * 공유 타입 계약. 「사건 설계서.txt」가 진실이고 이 파일은 그 코드판이다.
 * 둘이 어긋나면 문서가 옳다.
 */

export type SuspectId = "yoon" | "baek" | "cha" | "minu";
export type EvidenceId = "E1" | "E2" | "E3" | "E4" | "E5" | "E6" | "E7" | "E8";
export type LocationId =
  | "boiler"
  | "study"
  | "entry"
  | "kitchen"
  | "rooms"
  | "power";

/** 평정심 구간. 사건 설계서 §6 / 시나리오 가이드 §6 */
export type Band = "calm" | "guard" | "evade" | "broken";

/** 초상 표정 5종. 이미지 파일과 1:1로 맞춘다 (scenario-guide-2 §10) */
export type Emotion = "calm" | "nervous" | "defensive" | "angry" | "broken";

/** 시계가 진짜인지 조작인지 — 이 판정이 용의자 4명을 2명으로 가른다 */
export type WatchVerdict = "unknown" | "genuine" | "staged";

export type ActId = 1 | 2 | 3;

export type EndingId = "true" | "partial" | "wrong" | "blizzard";

export const SUSPECT_IDS: SuspectId[] = ["yoon", "baek", "cha", "minu"];
export const EVIDENCE_IDS: EvidenceId[] = [
  "E1", "E2", "E3", "E4", "E5", "E6", "E7", "E8",
];

/** 평정심 → 구간. 경계는 사건 설계서 §6 표와 일치해야 한다. */
export function bandOf(composure: number): Band {
  if (composure >= 70) return "calm";
  if (composure >= 40) return "guard";
  if (composure >= 15) return "evade";
  return "broken";
}

/** 구간 → 기본 표정. 대질 칸이 표정을 덮어쓸 수 있다. */
export const BAND_EMOTION: Record<Band, Emotion> = {
  calm: "calm",
  guard: "defensive",
  evade: "nervous",
  broken: "broken",
};

/** AI가 돌려주는 것. 대사·표정·누출 제안뿐이다. */
export interface AskOutput {
  line: string;
  emotion: Emotion;
  /** 모델의 제안일 뿐. 실제 해금은 engine/unlock.ts가 판정한다. */
  leak: EvidenceId | null;
}

/**
 * 클라이언트 → 프록시 와이어 포맷. 프롬프트는 서버가 조립한다.
 * 「04 AI활용기술문서」 §2의 AskInput 계약과 일치해야 한다.
 */
export interface AskRequest {
  suspectId: SuspectId;
  question: string;
  state: {
    turn: number;
    composure: number;
    /** 최근 6턴 */
    recentDialogue: string[];
    revealedEvidence: EvidenceId[];
    isCulprit: boolean;
    act: ActId;
    admitted: string[];
  };
}

/** 최근 대화 보관 턴 수. 「04 AI활용기술문서」 §2 */
export const RECENT_TURNS = 6;

/**
 * 누출 게이트. 「04 AI활용기술문서」 §2.
 *
 * AI는 leak을 제안만 한다. 조건을 만족하지 않으면 버리고 대사만 쓴다.
 * **이것이 AI가 게임 진행을 앞질러 나가는 것을 막는 장치다.**
 */
export const LEAK_THRESHOLD = 15;

export interface SuspectState {
  composure: number;
  /** 비밀이 드러났는가 (대질 reveal 칸) */
  revealed: boolean;
  /** 평정심 0 도달 — 더 물을 것이 없다 */
  done: boolean;
  /** 이 인물이 시인한 항목 키 */
  admitted: string[];
  /** 이 인물에게 이미 제시한 증거 */
  presented: EvidenceId[];
  /** 누적 심문 턴 — 해금 3층 안전장치가 이걸 본다 */
  turns: number;
  /** 최근 대화 (최대 6턴, 프롬프트 요약용) */
  recent: string[];
  /** 이미 쓴 혐의 전환 대사 — 같은 말을 반복하지 않게 */
  deflected: string[];
  emotion: Emotion;
}

export interface GameState {
  version: number;
  culprit: SuspectId;
  act: ActId;

  suspects: Record<SuspectId, SuspectState>;

  /** 확보한 증거 */
  found: EvidenceId[];
  /** 결정적 판독까지 연 증거 — 지목의 근거가 되는 것은 이쪽이다 */
  deepRead: EvidenceId[];
  /** 조사한 핫스팟 키 ("loc:index") */
  seen: string[];
  /** 해금된 장소 */
  locations: LocationId[];
  /** 열린 진술 키 */
  statements: string[];

  watch: WatchVerdict;

  /** 조서 — 수첩에 쌓인다 */
  record: { t: string; who: string; text: string }[];
  /** 게임 내 시계(분). 06:40 발견 시점부터 흐른다. */
  clock: number;

  accused: SuspectId | null;
  /** 지목 시 근거로 제출한 증거 3개 */
  grounds: EvidenceId[];
  ending: EndingId | null;

  aiCalls: number;
  aiFailures: number;
  /** 연속 실패가 쌓이면 폴백 전용으로 내려간다 */
  aiDown: boolean;
}

/** 대질 판정 결과. 전부 테이블 조회 — AI를 거치지 않는다. */
export interface PresentResult {
  kind: "decisive" | "graze";
  delta: number;
  /** 사전 작성 대사. 자백 직전 4칸은 이게 반드시 있다. */
  line: string | null;
  reveal: boolean;
  admits: string | null;
  /** 이 제시로 결정적 판독이 열렸는가 */
  opened: EvidenceId | null;
  collapsed: boolean;
  /** 붕괴한 것이 진범인가 — 자백이냐 알리바이 확정이냐를 가른다 */
  confessed: boolean;
}

/** 시간 비용(분). 추론은 벌하지 않는다 — 대질은 공짜다. */
export const TIME = {
  START: 6 * 60 + 40,
  DEADLINE: 9 * 60,
  ASK: 4,
  PRESENT: 0,
  INSPECT: 6,
  TRAVEL: 2,
} as const;
