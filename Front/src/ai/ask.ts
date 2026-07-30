import type { GameState, SuspectId, AskOutput, AskRequest, Emotion } from "../types";
import { bandOf, BAND_EMOTION } from "../types";
import { buildRecent } from "../engine/composure";
import { pickFallback } from "../data/lines";

/**
 * AI 경계. 여기 바깥에서 들어온 것은 전부 믿지 않는다.
 *
 * 프롬프트는 **서버가 조립한다.** 클라이언트가 전체 프롬프트를 보내면
 * 프록시가 공개 Claude 릴레이가 된다.
 */

const TIMEOUT_MS = 3000;
const MAX_FAILURES = 3;

const PROXY = (import.meta.env.VITE_PROXY_URL ?? "").replace(/\/$/, "");
const ENDPOINT = `${PROXY}/api/ask`;

const EMOTIONS: Emotion[] = ["calm", "nervous", "defensive", "angry", "broken"];

/**
 * 자백 가드. 모델이 압박에 못 이겨 살인을 자백해버리면 사건이 무너진다.
 * 자백은 평정심 0에서 코드가 재생하는 사전 작성 대사여야 한다.
 */
const CONFESSION_GUARD =
  /(내가|제가|나는|저는)\s*(죽였|밀었|살해|그를 밀|손을 댔)/;

function fallbackOf(s: GameState, id: SuspectId): AskOutput {
  const band = bandOf(s.suspects[id].composure);
  const used = s.suspects[id].recent;
  return {
    line: pickFallback(id, band, used),
    emotion: BAND_EMOTION[band],
    leak: null,
  };
}

function valid(x: unknown): x is AskOutput {
  if (typeof x !== "object" || x === null) return false;
  const o = x as Record<string, unknown>;
  if (typeof o.line !== "string" || o.line.trim().length === 0) return false;
  if (typeof o.emotion !== "string") return false;
  if (!EMOTIONS.includes(o.emotion as Emotion)) return false;
  return true;
}

/** 한 번의 왕복. 던지면 호출자가 재시도하거나 폴백한다. */
async function attempt(body: AskRequest): Promise<AskOutput> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const data: unknown = await res.json();
    if (!valid(data)) throw new Error("스키마 불일치");

    // 모델이 자백해버렸으면 응답을 버린다.
    // 자백은 평정심 0에서 코드가 재생하는 사전 작성 대사여야 한다.
    if (CONFESSION_GUARD.test(data.line)) {
      throw new Error("자백 가드 적중");
    }

    return { line: data.line, emotion: data.emotion, leak: data.leak ?? null };
  } finally {
    clearTimeout(timer);
  }
}

export async function ask(
  s: GameState,
  id: SuspectId,
  question: string,
): Promise<AskOutput> {
  s.aiCalls += 1;

  // 연속 실패가 쌓이면 아예 시도하지 않는다 (오프라인·쿼터 초과).
  if (s.aiDown) return fallbackOf(s, id);

  const body: AskRequest = {
    suspectId: id,
    question: question.slice(0, 120),
    state: {
      turn: s.suspects[id].turns,
      composure: s.suspects[id].composure,
      recentDialogue: buildRecent(s, id),
      revealedEvidence: s.found,
      isCulprit: id === s.culprit,
      act: s.act,
      admitted: s.suspects[id].admitted,
    },
  };

  // 스키마 위반 시 재시도 1회, 그 후 폴백. 「04 AI활용기술문서」 §8
  for (let tryNo = 0; tryNo < 2; tryNo++) {
    try {
      const out = await attempt(body);
      s.aiFailures = 0;
      return out;
    } catch (e) {
      const why = e instanceof Error ? e.message : String(e);
      if (tryNo === 0) {
        console.warn("[AI 재시도]", why);
        continue;
      }
      s.aiFailures += 1;
      if (s.aiFailures >= MAX_FAILURES) s.aiDown = true;
      console.warn("[AI 폴백]", why);
    }
  }

  return fallbackOf(s, id);
}
