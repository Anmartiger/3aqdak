// One OpenAI-compatible client for both models:
// - LOCAL: Qwen3-4B-Instruct on llama-server (Replit) or Ollama (dev). Reviews clauses and answers questions.
// - VISION: a cloud vision model (Replit AI Integrations / OpenAI) that only transcribes page photos.
type Cfg = { base: string; key: string; model: string };
type Content = string | ({ type: "text"; text: string } | { type: "image_url"; image_url: { url: string; detail?: string } })[];
export type Msg = { role: "system" | "user" | "assistant"; content: Content };

const env = process.env;
export const LOCAL: Cfg = {
  base: (env.LLM_BASE_URL || "http://127.0.0.1:8080/v1").replace(/\/$/, ""),
  key: env.LLM_API_KEY || "local",
  model: env.LLM_MODEL || "qwen3-4b-instruct",
};
export const VISION: Cfg = {
  base: (env.VISION_BASE_URL || env.AI_INTEGRATIONS_OPENAI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, ""),
  key: env.VISION_API_KEY || env.AI_INTEGRATIONS_OPENAI_API_KEY || env.OPENAI_API_KEY || "",
  model: env.VISION_MODEL || "gpt-4.1-mini",
};

// ponytail: one local generation at a time (a 4B model on a few vCPUs gains nothing from parallel requests);
// raise llama-server --parallel and drop this lock on a bigger VM.
let tail: Promise<unknown> = Promise.resolve();
function lock(): Promise<() => void> {
  let release!: () => void;
  const held = new Promise<void>((r) => (release = r));
  const ready = tail.then(() => release);
  tail = tail.then(() => held);
  return ready;
}

// The web server starts before the model has downloaded and loaded (scripts/start.sh), so local calls
// wait for llama-server's /health instead of failing during warm-up.
let ready = false;
async function localReady(maxMs = 20 * 60_000) {
  if (ready || !LOCAL.base.includes("127.0.0.1")) return;
  const health = LOCAL.base.replace(/\/v1$/, "") + "/health";
  for (const end = Date.now() + maxMs; Date.now() < end; ) {
    if ((await fetch(health, { signal: AbortSignal.timeout(3000) }).catch(() => null))?.ok) { ready = true; return; }
    await new Promise((r) => setTimeout(r, 3000));
  }
  throw new Error("llm not ready");
}

async function post(cfg: Cfg, body: object, signal?: AbortSignal) {
  if (cfg === LOCAL) await localReady();
  const res = await fetch(`${cfg.base}/chat/completions`, {
    method: "POST",
    signal,
    headers: { "content-type": "application/json", authorization: `Bearer ${cfg.key}` },
    body: JSON.stringify({ model: cfg.model, temperature: 0, ...body }),
  });
  if (!res.ok) throw new Error(`${cfg === VISION ? "vision" : "llm"} ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return res;
}

/** One full reply. With `schema`, the server constrains output to that JSON schema and the parsed object is returned. */
export async function complete(cfg: Cfg, messages: Msg[], opts: { schema?: object; maxTokens?: number; timeoutMs?: number } = {}): Promise<string> {
  const release = cfg === LOCAL ? await lock() : () => {};
  try {
    const res = await post(cfg, {
      messages,
      max_tokens: opts.maxTokens ?? 800,
      ...(opts.schema && { response_format: { type: "json_schema", json_schema: { name: "result", strict: true, schema: opts.schema } } }),
    }, AbortSignal.timeout(opts.timeoutMs ?? 240_000));
    const j = await res.json();
    return j.choices?.[0]?.message?.content ?? "";
  } finally {
    release();
  }
}

/** Streams reply tokens (server-sent events). */
export async function* stream(cfg: Cfg, messages: Msg[], signal?: AbortSignal, maxTokens = 700): AsyncGenerator<string> {
  const release = cfg === LOCAL ? await lock() : () => {};
  try {
    const res = await post(cfg, { messages, stream: true, max_tokens: maxTokens }, signal);
    const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
    let buf = "";
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += value;
      let nl: number;
      while ((nl = buf.indexOf("\n")) !== -1) {
        const line = buf.slice(0, nl).trim();
        buf = buf.slice(nl + 1);
        if (!line.startsWith("data:") || line === "data: [DONE]") continue;
        const tok = JSON.parse(line.slice(5)).choices?.[0]?.delta?.content;
        if (tok) yield tok as string;
      }
    }
  } finally {
    release();
  }
}
