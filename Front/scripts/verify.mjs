/**
 * 데이터 무결성 + 진범 4패턴 완주 검증.
 *
 *   npm run verify
 *
 * 「04 AI활용기술문서」 §8이 주장하는 「진범 4패턴 전부에 대해 완주 테스트」의 실체다.
 * 실제 엔진을 그대로 호출한다 — 검증용 사본을 만들지 않는다. 사본은 반드시 어긋난다.
 *
 * 모듈은 Vite 의 SSR 로더로 읽는다. Node ESM 은 확장자를 요구하는데,
 * 앱 코드에 .ts/.tsx 확장자를 달면 77곳이 지저분해진다.
 * Vite 는 이미 devDependency 이므로 새 의존성도 없다.
 */
import { createServer } from "vite";

const vite = await createServer({
  server: { middlewareMode: true },
  appType: "custom",
  logLevel: "error",
});

const load = (p) => vite.ssrLoadModule(p);

const { SUSPECTS } = await load("/src/data/suspects.ts");
const { EVIDENCE } = await load("/src/data/evidence.ts");
const { CONFRONT, confrontCell } = await load("/src/data/confront.ts");
const { FALLBACK, CONFESSION, CLEARED } = await load("/src/data/lines.ts");
const { LOCATIONS } = await load("/src/data/locations.ts");
const { PATTERNS, WATCH_SPLIT } = await load("/src/data/case.ts");
const { DEFLECTIONS } = await load("/src/data/deflections.ts");
const { createGame, setAct } = await load("/src/engine/state.ts");
const { availableLocations, spotsAt, inspect } = await load(
  "/src/engine/investigate.ts",
);
const { present } = await load("/src/engine/present.ts");
const { accuse } = await load("/src/engine/ending.ts");

const IDS = ["yoon", "baek", "cha", "minu"];
const EIDS = ["E1", "E2", "E3", "E4", "E5", "E6", "E7", "E8"];
const BANDS = ["calm", "guard", "evade", "broken"];

let fails = 0;
const ok = (cond, msg, detail = "") => {
  if (cond) {
    console.log(`  ✓ ${msg}`);
  } else {
    fails += 1;
    console.log(`  ✗ ${msg}${detail ? `\n      ${detail}` : ""}`);
  }
};
const section = (t) =>
  console.log(`\n── ${t} ${"─".repeat(Math.max(0, 46 - t.length))}`);

/* ── 1. 용의자 ─────────────────────────────── */
section("용의자");
ok(IDS.every((id) => SUSPECTS[id]), "4인 카드 존재");
for (const id of IDS) {
  const s = SUSPECTS[id];
  ok(
    s.speech.length === 3,
    `${s.name} 말투 규칙 3줄`,
    `실제 ${s.speech.length}줄 — 형용사가 아니라 행동 규칙이어야 한다`,
  );
  ok(s.examples.length >= 2, `${s.name} 예시 대사 2개 이상`);
  ok(s.culpritFacts?.length > 30, `${s.name} culpritFacts 작성됨`);
  ok(s.base >= 0 && s.base <= 100, `${s.name} 초기 평정심 ${s.base}`);
}
// rev.2 — 차미경 알리바이의 공백이 명시돼 있어야 한다.
// 명시하지 않으면 플레이어가 설계 구멍으로 읽는다.
ok(
  /자리를 비울 수|증거가 아니/.test(SUSPECTS.cha.alibi),
  "차미경 알리바이의 공백이 명시됨",
);

/* ── 2. 증거 ───────────────────────────────── */
section("증거");
ok(EIDS.every((e) => EVIDENCE[e]), "8종 정의됨");
for (const e of EIDS) ok(!!EVIDENCE[e].neutral, `${e} 중립 판독 있음`);

// rev.3 — E8 은 어느 막에도 획득처가 없었다. 소프트락이었다.
const givable = new Set();
for (const loc of Object.values(LOCATIONS))
  for (const sp of loc.spots) if (sp.gives) givable.add(sp.gives);
for (const e of EIDS) ok(givable.has(e), `${e} 획득 가능한 핫스팟 있음`);

// rev.2 — E1 에서 「유리 함몰」·「손목」 묘사를 삭제했다.
// 압력은 잡힌 쪽 손목에 걸리는데 시계는 피해자 것이라 인과가 반대였다.
for (const [k, v] of Object.entries(EVIDENCE.E1.deep)) {
  ok(!/유리|손목을 잡/.test(v), `E1 · ${k} 판독에 삭제된 묘사가 없음`);
}

// needsAlso 키 오타 하나로 결정적 판독이 영영 안 열린다.
for (const [lid, loc] of Object.entries(LOCATIONS)) {
  loc.spots.forEach((sp, i) => {
    for (const key of sp.needsAlso ?? []) {
      const [tl, ti] = key.split(":");
      ok(!!LOCATIONS[tl]?.spots[Number(ti)], `${lid}:${i} needsAlso "${key}" 실재`);
    }
  });
}

/* ── 3. 대질 12칸 ──────────────────────────── */
section("대질 테이블");
let cells = 0;
for (const e of EIDS)
  for (const id of IDS) if (CONFRONT[e]?.[id]) cells += 1;
ok(cells === 12, "결정적 12칸", `실제 ${cells}칸`);

for (const id of IDS) {
  const finals = EIDS.filter((e) => CONFRONT[e]?.[id]?.culpritOnly);
  ok(
    finals.includes(PATTERNS[id].finalBlow),
    `${SUSPECTS[id].name} finalBlow(${PATTERNS[id].finalBlow})가 culpritOnly 칸`,
    `culpritOnly: ${finals.join(", ") || "없음"}`,
  );
}

/* ── 4. 진실 테이블 ────────────────────────── */
section("진실 테이블");
for (const id of IDS) {
  const p = PATTERNS[id];
  ok(p.chain.length === 3 && new Set(p.chain).size === 3, `${SUSPECTS[id].name} 체인 3개`);
  ok(p.chain.every((e) => EIDS.includes(e)), `${SUSPECTS[id].name} 체인 ID 유효`);
  ok(
    WATCH_SPLIT[p.watch].includes(id),
    `${SUSPECTS[id].name} 시계 판정(${p.watch})과 분할 일치`,
  );
}
ok(
  WATCH_SPLIT.genuine.length === 2 && WATCH_SPLIT.staged.length === 2,
  "시계가 용의자를 2명씩으로 가른다",
);

/* ── 5. 폴백 덱 ────────────────────────────── */
section("폴백 덱");
let lines = 0;
for (const id of IDS)
  for (const b of BANDS) {
    const pool = FALLBACK[id]?.[b] ?? [];
    lines += pool.length;
    ok(pool.length === 5, `${SUSPECTS[id].name} · ${b} 5줄`, `실제 ${pool.length}줄`);
  }
ok(lines === 80, "폴백 총 80줄", `실제 ${lines}줄`);
for (const id of IDS) {
  ok(CONFESSION[id]?.length >= 3, `${SUSPECTS[id].name} 자백 대사`);
  ok(CLEARED[id]?.length >= 3, `${SUSPECTS[id].name} 무죄 확정 대사`);
}

/* ── 6. 혐의 전환 (rev.2) ──────────────────── */
section("혐의 전환");
let deflectLines = 0;
for (const id of IDS) {
  const list = DEFLECTIONS[id] ?? [];
  deflectLines += list.length;
  ok(list.length === 3, `${SUSPECTS[id].name} 전환 대사 3줄`, `실제 ${list.length}줄`);
  ok(list.every((d) => d.points !== id), `${SUSPECTS[id].name} 자기를 지목하지 않음`);
  ok(list.every((d) => IDS.includes(d.points)), `${SUSPECTS[id].name} 지목 대상 유효`);
}
ok(deflectLines === 12, "혐의 전환 총 12줄", `실제 ${deflectLines}줄`);
for (const id of IDS) {
  ok(
    IDS.some((f) => (DEFLECTIONS[f] ?? []).some((d) => d.points === id)),
    `${SUSPECTS[id].name} 이(가) 최소 한 번 지목당함`,
  );
}

/* ── 7. 완주 시뮬레이션 (핵심) ─────────────── */
section("완주 시뮬레이션");
/**
 * 실제 엔진을 그대로 돌려 4패턴 각각을 진엔딩까지 완주시킨다.
 * AI는 한 번도 호출하지 않는다 — 판정이 전부 결정론적 코드이기 때문이다.
 */
for (const culprit of IDS) {
  const s = createGame(culprit);
  const trace = [];

  for (const act of [1, 2, 3]) {
    setAct(s, act);
    // 같은 막을 두 번 돈다 — needsEvidence/needsAlso 로 뒤늦게 열리는 것들 때문이다.
    for (let pass = 0; pass < 2; pass++) {
      for (const loc of availableLocations(s)) {
        for (const v of spotsAt(s, loc)) {
          if (v.locked || v.seen) continue;
          const r = inspect(s, loc, v.index);
          if (r.gained) trace.push(`+${r.gained}`);
          if (r.opened) trace.push(`판독${r.opened}`);
          if (r.watchText) trace.push(`시계=${s.watch}`);
        }
      }
    }
  }

  for (const e of EIDS) {
    if (!s.found.includes(e)) continue;
    const before = s.deepRead.length;
    present(s, e, culprit);
    if (s.deepRead.length > before) trace.push(`대질${e}`);
  }

  const chain = PATTERNS[culprit].chain;
  const missing = chain.filter((e) => !s.deepRead.includes(e));

  ok(
    missing.length === 0,
    `${SUSPECTS[culprit].name} 패턴 — 근거 3개(${chain.join("·")}) 확보`,
    missing.length ? `못 연 것: ${missing.join(", ")}\n      경로: ${trace.join(" ")}` : "",
  );
  ok(s.watch !== "unknown", `${SUSPECTS[culprit].name} 패턴 — 시계 판정 도달`);

  const ending = accuse(s, culprit, chain);
  ok(ending === "true", `${SUSPECTS[culprit].name} 패턴 — 진엔딩 도달`, `실제 «${ending}»`);
}

/* ── 결과 ──────────────────────────────────── */
console.log(fails === 0 ? "\n  전부 통과.\n" : `\n  ${fails}건 실패.\n`);
await vite.close();
process.exitCode = fails === 0 ? 0 : 1;
