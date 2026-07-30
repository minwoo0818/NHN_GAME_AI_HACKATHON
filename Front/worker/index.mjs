/**
 * Cloudflare Workers 프록시. 「04 AI활용기술문서」 §2·§8.
 *
 * server/proxy.mjs 와 같은 일을 하지만 배포용이다.
 * 로컬 개발은 node 프록시를, 배포는 이쪽을 쓴다.
 *
 * 배포:
 *   npx wrangler deploy
 *   npx wrangler secret put ANTHROPIC_API_KEY
 *
 * 환경변수
 *   ANTHROPIC_API_KEY  필수. 시크릿으로 넣는다. 코드·저장소에 두지 않는다.
 *   ASK_MODEL          모델명. 심사 중 장애가 나도 재배포 없이 바꿀 수 있다.
 *   ALLOW_ORIGIN       CORS 허용 오리진. GitHub Pages 도메인으로 제한한다.
 *   RATE_LIMIT         IP당 분당 허용 횟수 (기본 20)
 */
// 프롬프트 원본은 한 벌만 둔다. 두 벌이 되면 반드시 어긋난다.
// server/prompt.mjs 는 node 전용 API를 쓰지 않으므로 Workers에서도 그대로 돈다.
import {
  buildStablePrefix,
  buildVolatileBlock,
  ASK_SCHEMA,
  SUSPECT_IDS,
} from "../server/prompt.mjs";

const WINDOW = 60_000;

/**
 * 레이트 리밋.
 * Workers 인스턴스는 여러 개로 흩어지므로 이 카운터는 인스턴스 로컬이다.
 * 엄밀한 제한이 필요하면 Durable Objects 로 올려야 한다 —
 * 심사 기간 스크립트 남용을 막는 수준으로는 이걸로 충분하다.
 */
const hits = new Map();

function rateLimited(ip, limit) {
  const now = Date.now();
  const rec = hits.get(ip);
  if (!rec || now - rec.start > WINDOW) {
    hits.set(ip, { start: now, n: 1 });
    // 맵이 무한정 커지지 않게 가끔 치운다.
    if (hits.size > 5000) {
      for (const [k, v] of hits) if (now - v.start > WINDOW) hits.delete(k);
    }
    return false;
  }
  rec.n += 1;
  return rec.n > limit;
}

function cors(env) {
  return {
    "Access-Control-Allow-Origin": env.ALLOW_ORIGIN ?? "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
  };
}

const json = (body, status, env) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...cors(env) },
  });

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors(env) });
    }

    const url = new URL(request.url);
    if (request.method !== "POST" || !url.pathname.startsWith("/api/ask")) {
      return json({ error: "not found" }, 404, env);
    }

    const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
    const limit = Number(env.RATE_LIMIT ?? 20);
    if (rateLimited(ip, limit)) return json({ error: "rate limited" }, 429, env);

    if (!env.ANTHROPIC_API_KEY) {
      // 키가 없어도 500을 내지 않는다. 클라이언트는 폴백으로 진행한다.
      return json({ error: "no api key" }, 503, env);
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return json({ error: "bad body" }, 400, env);
    }

    const { suspectId, question, state } = body ?? {};
    if (!SUSPECT_IDS.includes(suspectId)) {
      return json({ error: "bad suspectId" }, 400, env);
    }
    if (typeof question !== "string" || question.trim().length === 0) {
      return json({ error: "bad question" }, 400, env);
    }
    if (typeof state !== "object" || state === null) {
      return json({ error: "bad state" }, 400, env);
    }

    const payload = {
      model: env.ASK_MODEL ?? "claude-sonnet-5",
      max_tokens: 300,
      // 생략하면 adaptive thinking 이 켜져 지연이 폭발한다.
      thinking: { type: "disabled" },
      output_config: {
        effort: "low",
        format: { type: "json_schema", schema: ASK_SCHEMA },
      },
      system: [
        {
          type: "text",
          text: buildStablePrefix(suspectId, !!state.isCulprit),
          // 인물 카드 + 타임라인은 세션 내내 동일하다.
          cache_control: { type: "ephemeral", ttl: "1h" },
        },
        { type: "text", text: buildVolatileBlock(state) },
      ],
      messages: [{ role: "user", content: question.slice(0, 200) }],
    };

    try {
      const t0 = Date.now();
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": env.ANTHROPIC_API_KEY,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        console.error("[upstream]", res.status, await res.text());
        return json({ error: "upstream" }, 502, env);
      }

      const msg = await res.json();
      const u = msg.usage ?? {};
      // 캐시가 안 걸려도 오류가 나지 않는다. 이 로그가 유일한 감지 수단이다.
      console.log(
        `[ask] ${suspectId} ${Date.now() - t0}ms in=${u.input_tokens ?? 0} ` +
          `out=${u.output_tokens ?? 0} cache_w=${u.cache_creation_input_tokens ?? 0} ` +
          `cache_r=${u.cache_read_input_tokens ?? 0}`,
      );

      const text = msg.content?.find((b) => b.type === "text")?.text ?? "";
      try {
        return json(JSON.parse(text), 200, env);
      } catch {
        return json({ error: "bad model output" }, 502, env);
      }
    } catch (e) {
      console.error("[ask 실패]", e?.message ?? e);
      return json({ error: "upstream" }, 502, env);
    }
  },
};
