import type { EvidenceId, LocationId, ActId } from "../types";

/**
 * 조사 장소와 핫스팟. 「사건 설계서.txt」 §7의 막별 해금과 맞물린다.
 *
 * 핫스팟의 첫 문장은 *무엇이 보이는지*를 확정한다 — 사람이 쓴다.
 * 두 번째 문장은 분위기다 (scenario-guide-2 §4).
 */
export interface Hotspot {
  title: string;
  text: string;
  /** 조사하면 얻는 증거 */
  gives?: EvidenceId;
  /** Act 3의 시계 재조사 — 결정적 판독을 연다 */
  reexamine?: EvidenceId;
  /** 이 막부터 조사 가능 */
  act?: ActId;
}

export interface Location {
  id: LocationId;
  name: string;
  art?: string;
  act: ActId;
  spots: Hotspot[];
}

export const LOCATIONS: Record<LocationId, Location> = {
  boiler: {
    id: "boiler",
    name: "보일러실",
    art: "boiler",
    act: 1,
    spots: [
      {
        title: "계단 아래",
        text: "시신이 있던 자리. 계단은 열두 칸이고 손잡이가 없다. 바닥에 석탄재가 얇게 깔려 있다.",
      },
      {
        title: "손목",
        text: "시계가 01시 12분에 멈춰 있다. 유리에 흠이 있다.",
        gives: "E1",
      },
      {
        title: "보일러",
        text: "밤새 돌아갔다. 방 안이 아직도 덥다. 그래서 체온으로는 사망 시각을 좁힐 수 없다.",
      },
      {
        // Act 3의 핵심. 이 재조사가 용의자 4명을 2명으로 가른다.
        title: "시계를 다시 본다",
        text: "이 시계는 오토매틱이다. 주인이 죽어도 여덟 시간은 더 간다. 01시 12분에 멈췄다는 것은 그냥 멈춘 게 아니라는 뜻이다.",
        reexamine: "E1",
        act: 3,
      },
    ],
  },

  study: {
    id: "study",
    name: "서재",
    act: 1,
    spots: [
      {
        title: "책상",
        text: "장부 여러 장이 뜯겨 나갔다. 뜯긴 자리가 두 군데인데, 결이 서로 다르다.",
      },
      {
        title: "난로",
        text: "재 속에 타다 만 종이 조각이 있다. 숫자 몇 개와 날짜가 남았다.",
        gives: "E5",
        act: 2,
      },
      {
        title: "술 쟁반",
        text: "잔이 두 개. 하나는 씻겨서 엎어져 있다.",
        gives: "E6",
      },
    ],
  },

  entry: {
    id: "entry",
    name: "현관·신발장",
    act: 1,
    spots: [
      {
        title: "신발장",
        text: "등산화 한 켤레가 아직 젖어 있다. 265밀리.",
        gives: "E3",
      },
      {
        title: "방명록",
        text: "예약자 이름과 신분증이 맞지 않는 투숙객이 하나 있다.",
        gives: "E8",
        act: 2,
      },
      {
        title: "문 앞의 눈",
        text: "밤사이 발자국이 한 줄 났다가 눈에 덮였다. 능선 쪽으로 향해 있다.",
      },
    ],
  },

  kitchen: {
    id: "kitchen",
    name: "주방",
    act: 2,
    spots: [
      {
        title: "열쇠함",
        text: "보일러실 예비 열쇠 자리가 비어 있다.",
        gives: "E2",
      },
      {
        title: "찻잔",
        text: "가라앉은 가루가 남아 있다. 절반쯤 마신 채로 식었다.",
        gives: "E7",
      },
      {
        title: "반죽통",
        text: "새벽에 앉힌 반죽이 부풀어 있다. 발효 타이머가 01시 20분에 멈춰 있다.",
      },
    ],
  },

  rooms: {
    id: "rooms",
    name: "각자의 방",
    act: 2,
    spots: [
      {
        title: "백도훈의 방",
        text: "약통이 침대맡에 있다. 처방일과 남은 알 수가 맞지 않는다.",
      },
      {
        title: "윤세리의 방",
        text: "가방 안쪽에 녹음기가 있다. 전원이 꺼져 있고, 최근 파일 하나가 지워졌다.",
      },
      {
        title: "민재우의 방",
        text: "젖은 양말이 라디에이터에 널려 있다. 휴대폰 통화 기록이 새벽 한 시대에 몰려 있다.",
      },
      {
        title: "차미경의 방",
        text: "장롱 밑에 낡은 신문 스크랩 뭉치가 있다. 전부 이십 년 전 붕괴 기사다.",
      },
    ],
  },

  power: {
    id: "power",
    name: "전력실",
    act: 3,
    spots: [
      {
        title: "배전반",
        text: "00시 40분 차단, 01시 05분 복구. 폭설로 인한 것으로 기록됐다.",
        gives: "E4",
      },
      {
        title: "방별 히터 로그",
        text: "복전 시 각 방의 전기히터가 자동 재작동한다. 방마다 시각이 찍혀 있다.",
      },
    ],
  },
};

export const LOCATION_IDS = Object.keys(LOCATIONS) as LocationId[];

/** 그 막에서 들어갈 수 있는 장소 */
export function locationsForAct(act: ActId): LocationId[] {
  return LOCATION_IDS.filter((id) => LOCATIONS[id].act <= act);
}

/** 그 막에서 조사할 수 있는 핫스팟인가 */
export function spotAvailable(spot: Hotspot, act: ActId): boolean {
  return (spot.act ?? 1) <= act;
}
