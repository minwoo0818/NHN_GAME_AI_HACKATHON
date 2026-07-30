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
  /**
   * 이 핫스팟이 그 증거의 결정적 판독을 연다.
   * 단, 이 판에 해당 판독이 존재할 때만이다 (evidence.ts deepReadOf).
   */
  opensDeep?: EvidenceId;
  /**
   * opensDeep 이 걸리려면 여기 적힌 핫스팟들도 조사돼 있어야 한다.
   * 키 형식은 "장소:인덱스".
   * E7 이 이걸 쓴다 — 찻잔과 약통을 **둘 다** 봐야 어느 쪽이 이상한지 알 수 있다.
   */
  needsAlso?: string[];
  /** 이 증거를 확보해야 보이는 핫스팟. E3 를 봐야 바깥 눈밭이 열린다. */
  needsEvidence?: EvidenceId;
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
        // E5 획득처 1 — 중립. 뜯긴 자리가 두 군데라는 것이 함정의 씨앗이다.
        title: "책상",
        text: "장부 여러 장이 뜯겨 나갔다. 뜯긴 자리가 두 군데인데, 결이 서로 다르다.",
      },
      {
        // E5 획득처 2 — 백도훈이 태운 조각. 항상 참.
        title: "난로",
        text: "재 속에 타다 만 종이 조각이 있다. 숫자 몇 개와 날짜가 남았다 — 1월 17일.",
        gives: "E5",
        opensDeep: "E5",
        act: 2,
      },
      {
        title: "술 쟁반",
        text: "잔이 두 개. 하나는 씻겨서 엎어져 있다.",
        gives: "E6",
        opensDeep: "E6",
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
        opensDeep: "E3",
      },
      {
        // rev.3 — E8 획득처. Act 1 이다. 어느 막에도 없어 획득 불가였다.
        title: "방명록",
        text: "예약자 이름과 신분증이 맞지 않는 투숙객이 하나 있다.",
        gives: "E8",
      },
      {
        title: "문 앞의 눈",
        text: "밤사이 발자국이 한 줄 났다가 눈에 덮였다. 능선 쪽으로 향해 있다.",
      },
      {
        /**
         * E5 획득처 3 — rev.2 신규. **이게 없으면 민재우 패턴이 소프트락이다.**
         * 결정 체인 증거를 획득할 장소가 없어 4판 중 1판이 진엔딩 도달 불가였다.
         * E3(젖은 등산화)를 확인해야 열린다.
         */
        title: "바깥 눈밭",
        text: "발자국을 따라가 눈을 파헤쳐 본다.",
        opensDeep: "E5",
        needsEvidence: "E3",
        act: 2,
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
        opensDeep: "E2",
      },
      {
        // E7 획득처 1. 약통(rooms:0)까지 봐야 결정적 판독이 열린다.
        title: "찻잔",
        text: "가라앉은 가루가 남아 있다. 절반쯤 마신 채로 식었다.",
        gives: "E7",
        opensDeep: "E7",
        needsAlso: ["rooms:0"],
      },
      {
        title: "반죽통",
        text: "새벽에 앉힌 반죽이 부풀어 있다. 발효 타이머가 01시 20분에 멈춰 있다. 반죽을 앉혀두고 자리를 비울 수는 있다.",
      },
    ],
  },

  rooms: {
    id: "rooms",
    name: "각자의 방",
    act: 2,
    spots: [
      {
        // E7 획득처 2 — rev.2 신규. 찻잔(kitchen:1)과 짝을 이룬다.
        // 인덱스 0을 유지할 것. needsAlso 키가 "rooms:0" 으로 박혀 있다.
        title: "백도훈의 방 · 약통",
        text: "처방 수면제가 침대맡에 있다. 처방일과 남은 알 수를 세어 본다.",
        gives: "E7",
        opensDeep: "E7",
        needsAlso: ["kitchen:1"],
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
        opensDeep: "E4",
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
