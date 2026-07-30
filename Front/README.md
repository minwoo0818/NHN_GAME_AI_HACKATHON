# 《증언》 Chapter 1 — 폭설 산장

AI 심문 추리 어드벤처. 진범이 매 플레이마다 바뀐다.

설계 원본은 저장소 루트의 `사건 설계서.txt`, `scenario-guide-2.txt`, 그리고
`문서/` 아래의 제출 문서다. **코드와 문서가 어긋나면 문서가 옳다.**

---

## 실행

```bash
npm install
npm run dev          # http://localhost:5173
```

AI 대사를 쓰려면 프록시를 함께 띄운다. 별도 터미널에서:

```bash
cp .env.example .env   # ANTHROPIC_API_KEY 를 채운다
npm run proxy          # http://localhost:8787
```

**프록시 없이도 게임은 끝까지 돌아간다.** 사전 작성된 폴백 대사 80줄로 자동 전환된다.

---

## 명령

| | |
|---|---|
| `npm run dev` | 개발 서버 |
| `npm run proxy` | 로컬 AI 프록시 (node) |
| `npm run verify` | 데이터 무결성 + 진범 4패턴 체인 도달 검증 |
| `npm run typecheck` | 타입 검사 |
| `npm run build` | 프로덕션 빌드 |
| `npm run art` | 원본 PNG → WebP 변환 (53MB → 254KB) |

---

## 구조

```
src/
  types.ts          공유 타입 계약. 여기가 진실이다.
  data/             사건 설계서를 코드로 옮긴 것 (사람이 쓴다)
    case.ts           타임라인 · 4패턴 진실 테이블 · 시계 분할 · 3막
    suspects.ts       용의자 카드 4장 (말투 규칙 3줄 + 예시 대사)
    evidence.ts       증거 8종 (중립 판독 / 패턴별 결정적 판독)
    confront.ts       대질 결정 12칸 — 자백 직전 4칸은 고정 대사
    locations.ts      조사 장소와 핫스팟
    lines.ts          폴백 80줄 + 자백 4 + 무죄 확정 4
  engine/           판정. AI 출력을 절대 보지 않는다.
    state.ts          상태 생성 · 저장 · 시계
    composure.ts      평정심 증감 · 회복 · 최근 6턴
    present.ts        증거 제시 판정 (고정 테이블 조회)
    unlock.ts         누출 게이트 — AI 제안을 엔진이 재검증
    investigate.ts    조사 · 시계 재조사
    acts.ts           3막 진행
    ending.ts         엔딩 4종 분기
  ai/ask.ts         AI 경계. 타임아웃 3초 · 재시도 1회 · 폴백
  ui/               화면
server/             로컬 개발용 프록시
worker/             배포용 Cloudflare Workers 프록시
```

프롬프트 원본은 `server/prompt.mjs` **한 벌뿐이다.** Workers도 이걸 import 한다 —
두 벌이 되면 반드시 어긋난다.

---

## 설계 원칙

**AI는 대사만 만든다.** 평정심 계산, 단서 해금, 모순 판정, 엔딩 분기는 전부
결정론적 코드가 담당한다. AI 출력이 게임 상태를 직접 바꾸는 경로는 없다 —
`leak`조차 제안일 뿐이고 `engine/unlock.ts`가 재검증한다.

**AI가 죽어도 게임은 끝까지 간다.** 네트워크 실패·타임아웃·스키마 위반 시
폴백 대사로 자동 전환하며 에러 화면을 띄우지 않는다.

**진술은 고정, 표현만 유동.** 모순은 고정된 두 진술의 충돌이므로,
진술이 매 플레이마다 달라지면 플레이어가 모순을 잡을 수 없다.

---

## 배포

### GitHub Pages

```bash
BASE=/NHN_GAME_AI_HACKATHON/ npm run build
```

`base`를 저장소 이름으로 맞추지 않으면 배포 후 에셋이 전부 404다.
화면 전환은 상태로만 하고 라우터를 쓰지 않으므로 새로고침에서 깨지지 않는다.

### Cloudflare Workers 프록시

```bash
npx wrangler secret put ANTHROPIC_API_KEY
npx wrangler deploy
```

`wrangler.toml`의 `ALLOW_ORIGIN`을 GitHub Pages 도메인으로 제한할 것.
`*`로 두면 누구나 이 프록시를 쓸 수 있다.
빌드 시 `VITE_PROXY_URL`로 Workers 주소를 지정한다.

> **키를 `VITE_` 접두사로 두지 마라.** `VITE_`가 붙은 값은 빌드 결과물에
> 그대로 박혀서 압축만 풀면 누구나 꺼내 볼 수 있다.

---

## 제출 전 확인

- [ ] 시크릿 창에서 빌드 URL 열어보기
- [ ] 네트워크를 끊고 완주되는지 확인 (폴백 경로)
- [ ] 모바일 세로에서 심문 화면 동작 확인
- [ ] `npm run verify` 통과
- [ ] 진범 4패턴 각각 완주 (localStorage 지우고 반복)
- [ ] 프록시 로그의 `cache_r` 값이 0이 아닌지 확인 —
      0이면 캐싱이 조용히 안 되고 있는 것이다.
      오류가 나지 않으므로 로그가 유일한 감지 수단이다.
