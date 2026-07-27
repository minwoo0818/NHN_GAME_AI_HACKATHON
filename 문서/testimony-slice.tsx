import React, { useState, useEffect, useRef, useMemo } from "react";

/* ============================================================
   《증언》 Chapter 1 — 수직 슬라이스
   조사 → 증거 획득 → 심문 → 증거 제시 → 진술 붕괴 → 지목
   AI는 목(mock)으로 대체. 여기 담긴 대사가 곧 폴백 덱의 씨앗이다.
   ============================================================ */

const C = {
  ink: "#0A0D13",
  panel: "#141924",
  panel2: "#1B2130",
  rule: "#2A3444",
  snow: "#D4DCE7",
  frost: "#7E8FA8",
  dim: "#46536A",
  sodium: "#C9812F",
  oxblood: "#8C2E3A",
};

const F = {
  serif: "'Nanum Myeongjo', 'Batang', serif",
  mono: "ui-monospace, SFMono-Regular, Menlo, monospace",
  sans: "system-ui, -apple-system, 'Malgun Gothic', sans-serif",
};

/* ---------------- 데이터 ---------------- */

const SUSPECTS = {
  yoon: { id: "yoon", name: "윤세리", age: 34, job: "프리랜스 작가", base: 90, recover: 4,
    secret: "가명으로 예약했다. 이십 년 전 붕괴를 취재하러 왔다.",
    alibi: "23시부터 방에 있었다고 진술. 입증자 없음." },
  baek: { id: "baek", name: "백도훈", age: 47, job: "건설 하도급 대표", base: 60, recover: 8,
    secret: "이십 년 전 공정을 줄인 당사자. 그때부터 협박당해 왔다.",
    alibi: "23시 30분에 수면제를 먹고 잤다고 진술." },
  cha: { id: "cha", name: "차미경", age: 61, job: "산장 조리·관리인", base: 80, recover: 2,
    secret: "남편이 그 붕괴로 죽었다. 팔 년째 합의 서류를 찾고 있다.",
    alibi: "0시 30분부터 1시 20분까지 주방. 발효 타이머가 남아 있다." },
  minu: { id: "minu", name: "민재우", age: 26, job: "오정한의 조카", base: 70, recover: 6,
    secret: "도박 빚이 있다. 능선에 올라가 사채업자와 통화했다.",
    alibi: "0시 45분에 나가 2시 30분에 돌아왔다." },
};
const SIDS = ["yoon", "baek", "cha", "minu"];

const EVIDENCE = {
  E1: { id: "E1", name: "멈춘 손목시계", note: "01:12에 멈춰 있다", loc: "boiler" },
  E2: { id: "E2", name: "보일러실 예비 열쇠", note: "열쇠함에서 사라졌다", loc: "kitchen" },
  E3: { id: "E3", name: "젖은 등산화", note: "265mm. 아침에도 젖어 있다", loc: "entry" },
  E5: { id: "E5", name: "타다 남은 장부 조각", note: "날짜는 1월 17일", loc: "study" },
  E6: { id: "E6", name: "위스키 잔 두 개", note: "하나는 씻겨 있다", loc: "study" },
  E7: { id: "E7", name: "찻잔의 수면제", note: "절반쯤 마셨다", loc: "kitchen" },
  E8: { id: "E8", name: "가명 예약 기록", note: "이름과 신분증이 다르다", loc: "entry" },
};

const LOCATIONS = {
  boiler: { name: "보일러실", spots: [
    { t: "계단 아래", d: "시신이 있던 자리. 계단은 열두 칸, 손잡이가 없다." },
    { t: "손목", d: "시계가 01시 12분에 멈춰 있다.", give: "E1" },
    { t: "보일러", d: "밤새 돌아갔다. 방 안이 아직도 덥다." },
  ]},
  study: { name: "서재", spots: [
    { t: "책상", d: "장부 여러 장이 뜯겨 나갔다." },
    { t: "난로", d: "재 속에 타다 만 종이 조각이 있다.", give: "E5" },
    { t: "술 쟁반", d: "잔이 두 개. 하나는 씻겨서 엎어져 있다.", give: "E6" },
  ]},
  entry: { name: "현관·신발장", spots: [
    { t: "신발장", d: "등산화 한 켤레가 아직 젖어 있다.", give: "E3" },
    { t: "방명록", d: "예약자 이름과 신분증이 맞지 않는 투숙객이 있다.", give: "E8" },
  ]},
  kitchen: { name: "주방", spots: [
    { t: "열쇠함", d: "보일러실 예비 열쇠 자리가 비어 있다.", give: "E2" },
    { t: "찻잔", d: "가라앉은 가루가 남아 있다.", give: "E7" },
    { t: "반죽통", d: "새벽에 앉힌 반죽이 부풀어 있다." },
  ]},
};

/* 대질 테이블 — 결정적 칸만. 나머지는 자동으로 +5(빗나감) */
const CONFRONT = {
  E8: { yoon: { d: -35, line: "…이름 말입니까.", reveal: true } },
  E6: { yoon: { d: -20, line: "…잔이 두 개였습니까." } },
  E5: { baek: { d: -30, line: "그 인간이 이십 년을 나를 쥐고 있었어요. 이십 년을.", reveal: true } },
  E7: { baek: { d: -25, line: "…약을 안 먹은 게 죄는 아니잖습니까." },
        cha:  { d: -25, line: "…네. 제가 넣었습니다.", reveal: true } },
  E2: { cha:  { d: -20, line: "…열쇠는 제가 가지고 있었습니다." } },
  E3: { minu: { d: -25, line: "…빚이 좀 있어요. 능선까지 올라가야 전화가 터져서.", reveal: true } },
  E1: { yoon: { d: -30, line: "…유리가 안쪽으로 깨졌더군요. 그게 무슨 뜻인지는 아시겠죠." },
        baek: { d: -30, line: "시계요? 그건… 원래 그렇게 되어 있었어요." },
        cha:  { d: -30, line: "…시계는 제가 만지지 않았습니다." },
        minu: { d: -30, line: "아 그거, 저 내려가긴 했는데 잠깐이었어요. 진짜 잠깐." } },
};

/* 목 대사 — 평정심 구간별. 그대로 폴백 덱이 된다. */
const LINES = {
  yoon: {
    calm: ["그건 왜 물으시죠?", "제가 답해야 할 이유가 있나요.", "기록하고 계신가요?"],
    guard: ["방에 있었습니다.", "그 시간에 뭘 했는지가 중요합니까?", "아니요."],
    evade: ["…다음 질문 하시죠.", "그 얘기는 아까 했는데요.", "제가 뭘 잘못했습니까?"],
    broken: ["…어디까지 알고 계신 겁니까.", "묻고 싶은 걸 물으세요.", "…네. 제 이름은 그게 아닙니다."],
  },
  baek: {
    calm: ["그런 걸 왜 나한테 묻습니까.", "젊은 양반이 참 부지런하네.", "나야 아는 게 있어야 말을 하지."],
    guard: ["말했잖아요, 자고 있었다고.", "몇 번을 얘기해야 됩니까 대체.", "내가 지금 의심받는 겁니까?"],
    evade: ["…그게 지금 중요한 겁니까?", "기억이 안 난다니까 그러네.", "그만합시다."],
    broken: ["…내가 뭘 했다고 생각하는 겁니까.", "그 사람이 먼저였어요. 먼저.", "…물 좀 줘요."],
  },
  cha: {
    calm: ["네, 그렇습니다.", "저는 주방에 있었습니다.", "사장님은 좋은 분이셨습니다."],
    guard: ["…글쎄요, 잘 모르겠습니다.", "제가 볼 일은 아니라서요.", "그건 여쭤본 적이 없습니다."],
    evade: ["…죄송합니다.", "기억이 흐릿합니다.", "제가 드릴 말씀은 없습니다."],
    broken: ["…팔 년입니다.", "그이 이름을, 저 사람이 알고 있었습니다.", "…밥을 지었습니다. 팔 년 동안."],
  },
  minu: {
    calm: ["아니 저는 진짜 아무것도 몰라요.", "저 이런 거 처음이라 좀 떨리네요.", "그 사람이랑 저랑 별로 안 친했어요."],
    guard: ["나갔다고요? 아 그건… 잠깐 바람 좀.", "제가 그렇게 말했나요? 아닌데.", "기억이 좀 왔다갔다 해서."],
    evade: ["…아 몰라요 진짜.", "그건 아까 말한 거랑 다른 얘긴데요.", "저 좀 쉬면 안 돼요?"],
    broken: ["…나 진짜 돈 없었어요.", "그 사람이 나를 지운다고 했어요. 유언장에서.", "…밀려고 한 건 아니었어요."],
  },
};

const CONFESS = {
  yoon: "녹음기를 들이대니까 손목을 잡더군요. 뿌리쳤을 뿐입니다. …계단이 거기 있었던 건 제 잘못이 아니에요.",
  baek: "이십 년입니다. 이십 년을 뜯겼어요. 그날 밤에 또 액수를 올리더군요. …밀었습니다. 딱 한 번.",
  cha: "팔 년을 그 사람 밥을 지었습니다. 그날 서재에서 그이 이름을 봤어요. 합의서에. …불러 내렸습니다.",
  minu: "유언장에서 나를 지운다고 했어요. 웃으면서요. 그래서… 그래서 손이 먼저 나갔어요.",
};

const band = (c) => (c >= 70 ? "calm" : c >= 40 ? "guard" : c >= 15 ? "evade" : "broken");
const EMO = { calm: "calm", guard: "defensive", evade: "nervous", broken: "broken" };

/* ---------------- 실루엣 초상 ---------------- */

const POSE = {
  calm:      { x: 0,   y: 0,  r: 0,  s: 1,    glow: 0.85 },
  nervous:   { x: -9,  y: 3,  r: -4, s: 0.99, glow: 0.6 },
  defensive: { x: 11,  y: 4,  r: 5,  s: 0.98, glow: 0.55 },
  angry:     { x: 0,   y: -7, r: 0,  s: 1.07, glow: 1 },
  broken:    { x: 0,   y: 16, r: -9, s: 0.94, glow: 0.28 },
};

const CRACKS = [
  "M20,8 L46,34 L38,52 L58,74",
  "M180,10 L152,40 L166,58 L142,86",
  "M8,120 L40,104 L52,124 L30,146",
  "M192,132 L158,120 L150,142 L172,160",
  "M100,4 L92,36 L108,58 L96,92",
  "M60,196 L74,160 L60,138 L82,110",
];

function Portrait({ emotion, composure, flash }) {
  const p = POSE[emotion] || POSE.calm;
  const shown = Math.min(CRACKS.length, Math.floor((100 - composure) / 16));
  return (
    <div style={{ position: "relative", width: "100%", maxWidth: 260, margin: "0 auto", aspectRatio: "1 / 1" }}>
      <svg viewBox="0 0 200 200" style={{ width: "100%", height: "100%", display: "block" }}>
        <defs>
          <radialGradient id="lamp" cx="50%" cy="42%" r="52%">
            <stop offset="0%" stopColor={C.sodium} stopOpacity={p.glow} />
            <stop offset="55%" stopColor={C.sodium} stopOpacity={p.glow * 0.18} />
            <stop offset="100%" stopColor={C.sodium} stopOpacity="0" />
          </radialGradient>
          <linearGradient id="fig" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#05070B" />
            <stop offset="100%" stopColor="#0E131C" />
          </linearGradient>
        </defs>
        <rect width="200" height="200" fill="#070A10" />
        <circle cx="100" cy="86" r="86" fill="url(#lamp)" style={{ transition: "opacity .6s" }} />
        <g
          transform={`translate(${p.x} ${p.y}) rotate(${p.r} 100 120) scale(${p.s})`}
          style={{ transition: "transform .45s cubic-bezier(.2,.7,.3,1)", transformOrigin: "100px 120px" }}
        >
          <ellipse cx="100" cy="74" rx="30" ry="35" fill="url(#fig)" />
          <path d="M40,200 C40,150 66,116 100,116 C134,116 160,150 160,200 Z" fill="url(#fig)" />
          <path d="M72,48 C78,36 122,36 128,48" stroke="#1C2432" strokeWidth="1.5" fill="none" opacity=".8" />
        </g>
        <g stroke={C.snow} strokeWidth="1.1" fill="none" opacity=".55">
          {CRACKS.map((d, i) => (
            <path
              key={i}
              d={d}
              strokeDasharray="200"
              strokeDashoffset={i < shown ? 0 : 200}
              style={{ transition: "stroke-dashoffset .7s ease-out" }}
            />
          ))}
        </g>
        <rect x="1" y="1" width="198" height="198" fill="none" stroke={C.rule} strokeWidth="2" />
      </svg>
      {flash && (
        <div style={{
          position: "absolute", inset: 0, background: C.oxblood,
          opacity: 0.34, pointerEvents: "none", animation: "fade .5s ease-out forwards",
        }} />
      )}
    </div>
  );
}

/* ---------------- 게이지 ---------------- */

function Gauge({ value }) {
  return (
    <div>
      <div style={{
        display: "flex", justifyContent: "space-between", alignItems: "baseline",
        fontFamily: F.mono, fontSize: 10, letterSpacing: ".14em", color: C.dim, marginBottom: 6,
      }}>
        <span>평정심</span>
        <span style={{ color: value <= 15 ? C.oxblood : C.frost, fontSize: 12 }}>
          {String(Math.round(value)).padStart(3, "0")}
        </span>
      </div>
      <div style={{ height: 3, background: C.rule, position: "relative", overflow: "hidden" }}>
        <div style={{
          height: "100%", width: `${value}%`,
          background: value <= 15 ? C.oxblood : value <= 40 ? C.sodium : C.frost,
          transition: "width .55s cubic-bezier(.2,.8,.3,1), background .4s",
        }} />
      </div>
    </div>
  );
}

/* ---------------- 앱 ---------------- */

export default function App() {
  const [culprit] = useState(() => SIDS[Math.floor(Math.random() * 4)]);
  const [view, setView] = useState("scene");
  const [loc, setLoc] = useState("boiler");
  const [seen, setSeen] = useState({});
  const [found, setFound] = useState({});
  const [who, setWho] = useState("baek");
  const [state, setState] = useState(() => {
    const o = {};
    SIDS.forEach((id) => (o[id] = { comp: SUSPECTS[id].base, revealed: false, done: false }));
    return o;
  });
  const [line, setLine] = useState("");
  const [typed, setTyped] = useState("");
  const [emotion, setEmotion] = useState("calm");
  const [flash, setFlash] = useState(false);
  const [shake, setShake] = useState(false);
  const [sel, setSel] = useState(null);
  const [q, setQ] = useState("");
  const [record, setRecord] = useState([]);
  const [note, setNote] = useState(false);
  const [toast, setToast] = useState("");
  const [ending, setEnding] = useState(null);
  const [reveal, setReveal] = useState(false);
  const [busy, setBusy] = useState(false);
  const timer = useRef(null);
  const clock = useRef(9 * 60 + 12);

  const foundIds = useMemo(() => Object.keys(found), [found]);
  const cur = state[who];
  const S = SUSPECTS[who];

  /* 타이핑 */
  useEffect(() => {
    clearInterval(timer.current);
    if (!line) { setTyped(""); return; }
    setTyped("");
    let i = 0;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) { setTyped(line); setBusy(false); return; }
    timer.current = setInterval(() => {
      i++;
      setTyped(line.slice(0, i));
      if (i >= line.length) { clearInterval(timer.current); setBusy(false); }
    }, 26);
    return () => clearInterval(timer.current);
  }, [line]);

  const stamp = () => {
    clock.current += 2;
    const h = Math.floor(clock.current / 60), m = clock.current % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  };

  const push = (id, text) => setRecord((r) => [...r, { t: stamp(), who: SUSPECTS[id].name, text }].slice(-40));

  const say = (text, emo) => {
    setBusy(true);
    setEmotion(emo);
    setLine(text);
    push(who, text);
  };

  const bump = (id, delta) => {
    let broke = false, confess = false;
    setState((s) => {
      const c = Math.max(0, Math.min(100, s[id].comp + delta));
      if (c <= 0 && !s[id].done) { broke = true; confess = id === culprit; }
      return { ...s, [id]: { ...s[id], comp: c, done: s[id].done || c <= 0 } };
    });
    return { broke, confess };
  };

  const ask = () => {
    if (busy || !q.trim() || cur.done) return;
    setQ("");
    const next = Math.max(0, cur.comp - 3);
    bump(who, -3);
    const b = band(next);
    const pool = LINES[who][b];
    say(pool[Math.floor(Math.random() * pool.length)], EMO[b]);
  };

  const present = () => {
    if (busy || !sel || cur.done) return;
    const cell = CONFRONT[sel]?.[who];
    const id = who;
    setSel(null);

    if (!cell) {
      bump(id, +5);
      setEmotion("defensive");
      const pool = LINES[id][band(Math.min(100, cur.comp + 5))];
      say(pool[Math.floor(Math.random() * pool.length)], "defensive");
      setToast("빗나갔다 — 평정심 +5");
      return;
    }

    /* 연출은 AI를 기다리지 않는다 */
    setFlash(true); setTimeout(() => setFlash(false), 500);
    if (cell.d <= -25) { setShake(true); setTimeout(() => setShake(false), 420); }

    const r = bump(id, cell.d);
    if (cell.reveal) {
      setState((s) => ({ ...s, [id]: { ...s[id], revealed: true } }));
      setToast(`${SUSPECTS[id].name}의 비밀이 드러났다`);
    }
    if (r.broke) {
      setTimeout(() => {
        if (r.confess) say(CONFESS[id], "broken");
        else say(SUSPECTS[id].secret + " …이제 됐습니까.", "broken");
        setToast(r.confess ? "자백" : "용의자에서 제외");
      }, 620);
      say(cell.line, "broken");
    } else {
      say(cell.line, EMO[band(cur.comp + cell.d)]);
    }
  };

  const touch = (spot, i) => {
    const key = `${loc}:${i}`;
    setSeen((s) => ({ ...s, [key]: true }));
    if (spot.give && !found[spot.give]) {
      setFound((f) => ({ ...f, [spot.give]: true }));
      setToast(`증거 획득 — ${EVIDENCE[spot.give].name}`);
    }
  };

  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(""), 2400); return () => clearTimeout(t); }, [toast]);

  const accuse = (id) => setEnding({ right: id === culprit, picked: id });

  const reset = () => window.location.reload();

  /* ---------- 렌더 ---------- */

  const shell = {
    minHeight: "100vh", background: C.ink, color: C.snow,
    fontFamily: F.sans, display: "flex", flexDirection: "column",
  };

  if (ending) {
    return (
      <div style={{ ...shell, alignItems: "center", justifyContent: "center", padding: 24, textAlign: "center" }}>
        <Style />
        <div style={{ maxWidth: 520 }}>
          <div style={{ fontFamily: F.mono, fontSize: 10, letterSpacing: ".3em", color: C.dim, marginBottom: 20 }}>
            CHAPTER 1 — 폭설 산장
          </div>
          <h1 style={{ fontFamily: F.serif, fontSize: 30, fontWeight: 400, margin: "0 0 20px", lineHeight: 1.5 }}>
            {ending.right ? "그가 무너졌다" : "눈이 걷혔다"}
          </h1>
          <p style={{ fontFamily: F.serif, color: C.frost, lineHeight: 2, fontSize: 15, margin: "0 0 28px" }}>
            {ending.right
              ? `${SUSPECTS[ending.picked].name}이(가) 자백했다. ${CONFESS[culprit]}`
              : `${SUSPECTS[ending.picked].name}이(가) 끌려갔다. 진범은 ${SUSPECTS[culprit].name}이었다. 그는 아침 열차를 탔다.`}
          </p>
          <div style={{ border: `1px solid ${C.rule}`, padding: 18, textAlign: "left", marginBottom: 24 }}>
            <div style={{ fontFamily: F.mono, fontSize: 10, letterSpacing: ".2em", color: C.dim, marginBottom: 10 }}>
              이번 판의 진범
            </div>
            <div style={{ fontFamily: F.serif, fontSize: 18 }}>{SUSPECTS[culprit].name}</div>
            <div style={{ color: C.frost, fontSize: 13, marginTop: 8, lineHeight: 1.8 }}>{SUSPECTS[culprit].secret}</div>
          </div>
          <button onClick={reset} style={btn(true)}>다시 조사한다</button>
          <p style={{ color: C.dim, fontSize: 12, marginTop: 18, fontFamily: F.mono, letterSpacing: ".1em" }}>
            진범은 판마다 바뀝니다
          </p>
        </div>
      </div>
    );
  }

  return (
    <div style={shell}>
      <Style />

      {/* 헤더 */}
      <header style={{
        borderBottom: `1px solid ${C.rule}`, padding: "12px 16px",
        display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap",
      }}>
        <span style={{ fontFamily: F.serif, fontSize: 15, letterSpacing: ".08em" }}>설우재</span>
        <span style={{ fontFamily: F.mono, fontSize: 10, color: C.dim, letterSpacing: ".16em" }}>1월 18일</span>
        <div style={{ flex: 1 }} />
        <span style={{ fontFamily: F.mono, fontSize: 10, color: C.frost, letterSpacing: ".1em" }}>
          증거 {foundIds.length}/7
        </span>
        <button onClick={() => setNote(true)} style={btn()}>수첩</button>
      </header>

      {/* 탭 */}
      <nav style={{ display: "flex", borderBottom: `1px solid ${C.rule}` }}>
        {[["scene", "조사"], ["talk", "심문"], ["accuse", "지목"]].map(([k, t]) => (
          <button key={k} onClick={() => setView(k)} style={{
            flex: 1, padding: "11px 0", background: "none", border: "none", cursor: "pointer",
            borderBottom: view === k ? `2px solid ${C.sodium}` : "2px solid transparent",
            color: view === k ? C.snow : C.dim, fontFamily: F.mono, fontSize: 11, letterSpacing: ".2em",
          }}>{t}</button>
        ))}
      </nav>

      <main style={{ flex: 1, overflow: "auto" }}>
        {view === "scene" && (
          <div style={{ padding: 16 }}>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 18 }}>
              {Object.entries(LOCATIONS).map(([k, v]) => (
                <button key={k} onClick={() => setLoc(k)} style={{
                  ...btn(loc === k), fontSize: 11,
                }}>{v.name}</button>
              ))}
            </div>
            <div style={{ display: "grid", gap: 10 }}>
              {LOCATIONS[loc].spots.map((sp, i) => {
                const key = `${loc}:${i}`;
                const on = seen[key];
                return (
                  <button key={i} onClick={() => touch(sp, i)} style={{
                    textAlign: "left", background: on ? C.panel : C.panel2,
                    border: `1px solid ${on ? C.rule : C.dim}`, padding: "14px 16px", cursor: "pointer",
                    color: C.snow, transition: "all .25s",
                  }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: on ? 8 : 0 }}>
                      <span style={{
                        width: 5, height: 5, borderRadius: "50%",
                        background: on ? C.dim : C.sodium,
                        animation: on ? "none" : "pulse 2s infinite",
                      }} />
                      <span style={{ fontFamily: F.serif, fontSize: 15 }}>{sp.t}</span>
                    </div>
                    {on && (
                      <div style={{ color: C.frost, fontSize: 13, lineHeight: 1.85, fontFamily: F.serif }}>
                        {sp.d}
                        {sp.give && <span style={{ color: C.sodium, fontFamily: F.mono, fontSize: 10, marginLeft: 8 }}>
                          {sp.give} 확보
                        </span>}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {view === "talk" && (
          <div style={{ animation: shake ? "shake .4s" : "none" }}>
            <div style={{ display: "flex", gap: 4, padding: "12px 16px 0", flexWrap: "wrap" }}>
              {SIDS.map((id) => (
                <button key={id} onClick={() => { setWho(id); setLine(""); setSel(null); }} style={{
                  ...btn(who === id), fontSize: 11,
                  opacity: state[id].done ? 0.4 : 1,
                  textDecoration: state[id].done ? "line-through" : "none",
                }}>{SUSPECTS[id].name}</button>
              ))}
            </div>

            <div style={{ padding: 16, display: "grid", gap: 18, maxWidth: 460, margin: "0 auto" }}>
              <Portrait emotion={emotion} composure={cur.comp} flash={flash} />

              <div>
                <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginBottom: 10 }}>
                  <span style={{ fontFamily: F.serif, fontSize: 18 }}>{S.name}</span>
                  <span style={{ fontFamily: F.mono, fontSize: 10, color: C.dim, letterSpacing: ".1em" }}>
                    {S.age} · {S.job}
                  </span>
                </div>
                <Gauge value={cur.comp} />
              </div>

              <div style={{
                background: C.panel, border: `1px solid ${C.rule}`, borderLeft: `2px solid ${C.sodium}`,
                padding: "18px 18px", minHeight: 92, fontFamily: F.serif, fontSize: 16, lineHeight: 2,
              }}>
                {typed ? `「${typed}」` : <span style={{ color: C.dim }}>…</span>}
                {busy && <span style={{ animation: "blink 1s infinite" }}>▌</span>}
              </div>

              {!cur.done ? (
                <>
                  <div style={{ display: "flex", gap: 8 }}>
                    <input
                      value={q}
                      onChange={(e) => setQ(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && ask()}
                      placeholder="무엇을 묻겠습니까"
                      style={{
                        flex: 1, background: C.panel2, border: `1px solid ${C.rule}`, color: C.snow,
                        padding: "11px 14px", fontFamily: F.serif, fontSize: 14, outline: "none",
                      }}
                    />
                    <button onClick={ask} disabled={busy} style={btn(false, busy)}>묻는다</button>
                  </div>

                  <div>
                    <div style={{ fontFamily: F.mono, fontSize: 10, letterSpacing: ".18em", color: C.dim, marginBottom: 8 }}>
                      {sel ? "선택한 증거를 제시한다" : "증거를 고른다"}
                    </div>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      {foundIds.length === 0 && (
                        <span style={{ color: C.dim, fontSize: 12 }}>먼저 현장을 조사한다</span>
                      )}
                      {foundIds.map((e) => (
                        <button key={e} onClick={() => setSel(sel === e ? null : e)} style={{
                          ...btn(sel === e), fontSize: 11, fontFamily: F.mono, letterSpacing: ".06em",
                        }}>{e} {EVIDENCE[e].name}</button>
                      ))}
                    </div>
                    {sel && (
                      <button onClick={present} style={{ ...btn(true), width: "100%", marginTop: 10, padding: "12px 0" }}>
                        {SUSPECTS[who].name}에게 들이댄다
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <div style={{
                  border: `1px solid ${C.rule}`, padding: 16, color: C.frost,
                  fontFamily: F.serif, fontSize: 14, lineHeight: 1.9,
                }}>
                  {S.secret}
                  <div style={{ fontFamily: F.mono, fontSize: 10, color: C.dim, marginTop: 10, letterSpacing: ".12em" }}>
                    진술 붕괴 · 더 물을 것이 없다
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {view === "accuse" && (
          <div style={{ padding: 20, maxWidth: 460, margin: "0 auto" }}>
            <p style={{ fontFamily: F.serif, color: C.frost, lineHeight: 2, fontSize: 14, marginTop: 0 }}>
              아침이 온다. 눈이 걷히면 이들은 흩어진다.
            </p>
            <div style={{ display: "grid", gap: 8, marginTop: 20 }}>
              {SIDS.map((id) => (
                <button key={id} onClick={() => accuse(id)} style={{
                  textAlign: "left", background: C.panel, border: `1px solid ${C.rule}`,
                  padding: "14px 16px", cursor: "pointer", color: C.snow,
                }}>
                  <div style={{ fontFamily: F.serif, fontSize: 16 }}>{SUSPECTS[id].name}</div>
                  <div style={{ color: C.dim, fontSize: 12, marginTop: 5, fontFamily: F.mono, letterSpacing: ".06em" }}>
                    {SUSPECTS[id].job} · 평정심 {Math.round(state[id].comp)}
                  </div>
                </button>
              ))}
            </div>
            <button onClick={() => setReveal(!reveal)} style={{ ...btn(), marginTop: 20, fontSize: 10 }}>
              개발용 · 진범 보기
            </button>
            {reveal && (
              <div style={{ fontFamily: F.mono, fontSize: 11, color: C.sodium, marginTop: 10, letterSpacing: ".1em" }}>
                {SUSPECTS[culprit].name}
              </div>
            )}
          </div>
        )}
      </main>

      {/* 수첩 */}
      {note && (
        <div onClick={() => setNote(false)} style={{
          position: "fixed", inset: 0, background: "rgba(5,7,11,.88)", zIndex: 40,
          display: "flex", alignItems: "flex-end", justifyContent: "center",
        }}>
          <div onClick={(e) => e.stopPropagation()} style={{
            background: C.panel, borderTop: `1px solid ${C.rule}`, width: "100%", maxWidth: 520,
            maxHeight: "82vh", overflow: "auto", padding: 20, animation: "up .3s ease-out",
          }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
              <span style={{ fontFamily: F.serif, fontSize: 17 }}>수첩</span>
              <button onClick={() => setNote(false)} style={btn()}>닫는다</button>
            </div>

            <Label>증거 {foundIds.length}/7</Label>
            <div style={{ display: "grid", gap: 6, marginBottom: 22 }}>
              {Object.values(EVIDENCE).map((e) => {
                const has = !!found[e.id];
                return (
                  <div key={e.id} style={{
                    border: `1px solid ${has ? C.rule : "#1B222E"}`, padding: "10px 12px",
                    color: has ? C.snow : C.dim, display: "flex", gap: 10, alignItems: "baseline",
                  }}>
                    <span style={{ fontFamily: F.mono, fontSize: 10, color: has ? C.sodium : C.dim }}>{e.id}</span>
                    <span style={{ fontFamily: F.serif, fontSize: 14 }}>{has ? e.name : "―――"}</span>
                    {has && <span style={{ color: C.frost, fontSize: 12, marginLeft: "auto" }}>{e.note}</span>}
                  </div>
                );
              })}
            </div>

            <Label>조서</Label>
            <div style={{ display: "grid", gap: 8, marginBottom: 22 }}>
              {record.length === 0 && <span style={{ color: C.dim, fontSize: 12 }}>아직 아무 말도 듣지 못했다</span>}
              {record.slice().reverse().map((r, i) => (
                <div key={i} style={{ display: "flex", gap: 10, fontSize: 13, lineHeight: 1.8 }}>
                  <span style={{ fontFamily: F.mono, fontSize: 10, color: C.dim, flexShrink: 0, paddingTop: 3 }}>{r.t}</span>
                  <span style={{ color: C.frost, fontFamily: F.serif }}>
                    <span style={{ color: C.snow }}>{r.who}</span> 「{r.text}」
                  </span>
                </div>
              ))}
            </div>

            <Label>인물</Label>
            <div style={{ display: "grid", gap: 6 }}>
              {SIDS.map((id) => (
                <div key={id} style={{
                  border: `1px solid ${C.rule}`, padding: "10px 12px",
                  opacity: state[id].done ? 0.45 : 1,
                }}>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span style={{ fontFamily: F.serif, fontSize: 14 }}>{SUSPECTS[id].name}</span>
                    <span style={{ fontFamily: F.mono, fontSize: 10, color: C.dim }}>{Math.round(state[id].comp)}</span>
                  </div>
                  <div style={{ color: C.frost, fontSize: 12, marginTop: 6, lineHeight: 1.7, fontFamily: F.serif }}>
                    {state[id].revealed || state[id].done ? SUSPECTS[id].secret : SUSPECTS[id].alibi}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div style={{
          position: "fixed", bottom: 22, left: "50%", transform: "translateX(-50%)",
          background: C.panel2, border: `1px solid ${C.sodium}`, color: C.snow,
          padding: "10px 18px", fontFamily: F.mono, fontSize: 11, letterSpacing: ".1em",
          zIndex: 50, animation: "up .25s ease-out",
        }}>{toast}</div>
      )}
    </div>
  );
}

/* ---------------- 조각 ---------------- */

const Label = ({ children }) => (
  <div style={{
    fontFamily: F.mono, fontSize: 10, letterSpacing: ".22em", color: C.dim,
    borderBottom: `1px solid ${C.rule}`, paddingBottom: 6, marginBottom: 10,
  }}>{children}</div>
);

const btn = (active, disabled) => ({
  background: active ? C.sodium : "transparent",
  border: `1px solid ${active ? C.sodium : C.rule}`,
  color: active ? C.ink : disabled ? C.dim : C.frost,
  padding: "8px 14px", fontFamily: F.mono, fontSize: 11, letterSpacing: ".12em",
  cursor: disabled ? "default" : "pointer", transition: "all .2s",
});

const Style = () => (
  <style>{`
    @import url('https://fonts.googleapis.com/css2?family=Nanum+Myeongjo:wght@400;700&display=swap');
    * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
    body { margin: 0; }
    button:focus-visible, input:focus-visible { outline: 2px solid ${C.sodium}; outline-offset: 2px; }
    @keyframes pulse { 0%,100% { opacity:1 } 50% { opacity:.25 } }
    @keyframes blink { 0%,100% { opacity:1 } 50% { opacity:0 } }
    @keyframes fade { to { opacity: 0 } }
    @keyframes up { from { transform: translateY(14px); opacity: 0 } to { transform: none; opacity: 1 } }
    @keyframes shake {
      0%,100% { transform: translateX(0) }
      20% { transform: translateX(-7px) } 40% { transform: translateX(6px) }
      60% { transform: translateX(-4px) } 80% { transform: translateX(3px) }
    }
    @media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important } }
  `}</style>
);
