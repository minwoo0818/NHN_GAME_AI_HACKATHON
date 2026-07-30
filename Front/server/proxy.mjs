/**
 * 심문 응답 프록시.
 *
 * API 키는 이 프로세스만 읽는다. 클라이언트 번들에 절대 들어가지 않는다.
 * 빌드에 키를 박아 배포하면 압축만 풀어도 문자열로 나온다.
 *
 *   node server/proxy.mjs
 */
import http from "node:http";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import {
  buildStablePrefix,
  buildVolatileBlock,
  ASK_SCHEMA,
  SUSPECT_IDS,
} from "./prompt.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT ?? 8787);

// .env 를 의존성 없이 읽는다.
try {
  const env = readFileSync(join(HERE, "..", ".env"), "utf8");
  for (const line of env.split("\n")) {
    const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*)\s*$/i);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
} catch {
  /* .env 가 없어도 된다 */
}

const KEY = process.env.ANTHROPIC_API_KEY;
if (!KEY) {
  console.warn(
    "\n  ! ANTHROPIC_API_KEY 가 없다. /api/ask 는 503을 돌려준다.\n" +
      "    게임은 폴백 대사로 끝까지 진행된다 — 죽지 않는다.\n" +
      "    .env.example 을 .env 로 복사하고 키를 채워라.\n",
  );
}

const client = KEY ? new Anthropic({ apiKey: KEY }) : null;

/**
 * 모델명은 환경변수로 분리한다. 「04 AI활용기술문서」 §2 —
 * 심사 중 특정 모델에 장애가 나도 재배포 없이 교체할 수 있어야 한다.
 */
const MODEL = process.env.ASK_MODEL ?? "claude-sonnet-5";

/** IP당 분당 20회. 「04 AI활용기술문서」 §8. 없으면 공개 Claude 릴레이가 된다. */
const hits = new Map();
const LIMIT = Number(process.env.RATE_LIMIT ?? 20);
const WINDOW = 60_000;

function rateLimited(ip) {
  const now = Date.now();
  const rec = hits.get(ip);
  if (!rec || now - rec.start > WINDOW) {
    hits.set(ip, { start: now, n: 1 });
    return false;
  }
  rec.n += 1;
  return rec.n > LIMIT;
}

// 오래된 기록을 치운다. 메모리 누수 방지.
setInterval(() => {
  const now = Date.now();
  for (const [ip, rec] of hits) if (now - rec.start > WINDOW) hits.delete(ip);
}, WINDOW).unref();

function send(res, code, body) {
  const json = JSON.stringify(body);
  res.writeHead(code, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Content-Length": Buffer.byteLength(json),
  });
  res.end(json);
}

function readBody(req, limit = 8192) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (c) => {
      size += c.length;
      if (size > limit) {
        reject(new Error("too large"));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") return send(res, 204, {});
  if (req.method !== "POST" || !req.url?.startsWith("/api/ask")) {
    return send(res, 404, { error: "not found" });
  }

  const ip = req.socket.remoteAddress ?? "unknown";
  if (rateLimited(ip)) return send(res, 429, { error: "rate limited" });

  if (!client) return send(res, 503, { error: "no api key" });

  let body;
  try {
    body = JSON.parse(await readBody(req));
  } catch {
    return send(res, 400, { error: "bad body" });
  }

  const { suspectId, question, state } = body ?? {};
  if (!SUSPECT_IDS.includes(suspectId)) {
    return send(res, 400, { error: "bad suspectId" });
  }
  if (typeof question !== "string" || question.trim().length === 0) {
    return send(res, 400, { error: "bad question" });
  }
  if (typeof state !== "object" || state === null) {
    return send(res, 400, { error: "bad state" });
  }

  try {
    const t0 = Date.now();
    const msg = await client.messages.create({
      model: MODEL,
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
          // 인물 카드 + 타임라인은 세션 내내 동일하다. 1시간 TTL이 형태에 맞다.
          cache_control: { type: "ephemeral", ttl: "1h" },
        },
        { type: "text", text: buildVolatileBlock(state) },
      ],
      messages: [{ role: "user", content: question.slice(0, 200) }],
    });

    const u = msg.usage ?? {};
    // 캐시가 안 걸려도 오류가 나지 않는다. 이 로그가 유일한 감지 수단이다.
    console.log(
      `[ask] ${suspectId} ${Date.now() - t0}ms  ` +
        `in=${u.input_tokens ?? 0} out=${u.output_tokens ?? 0} ` +
        `cache_w=${u.cache_creation_input_tokens ?? 0} cache_r=${u.cache_read_input_tokens ?? 0}`,
    );

    const text = msg.content.find((b) => b.type === "text")?.text ?? "";
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      return send(res, 502, { error: "bad model output" });
    }
    return send(res, 200, parsed);
  } catch (e) {
    console.error("[ask 실패]", e?.message ?? e);
    return send(res, 502, { error: "upstream" });
  }
});

server.listen(PORT, () => {
  console.log(`  프록시 → http://localhost:${PORT}/api/ask`);
  console.log(`  모델 ${MODEL} · 레이트 리밋 ${LIMIT}/분`);
  console.log(`  키 ${KEY ? "있음" : "없음 (폴백 모드)"}\n`);
});
