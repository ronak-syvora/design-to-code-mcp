import { Mistral } from "@mistralai/mistralai";
import { getConfig } from "../config.js";
import { logger } from "../logger.js";

let client: Mistral | null = null;

function getClient(): Mistral {
  if (client) return client;
  const { mistralApiKey } = getConfig();
  client = new Mistral({ apiKey: mistralApiKey });
  return client;
}

export interface ChatOptions {
  system: string;
  user: string;
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
}

const RATE_LIMIT_DELAY_MS = 1_500; // free tier ~1 req/sec
let lastCallAt = 0;

async function throttle() {
  const since = Date.now() - lastCallAt;
  if (since < RATE_LIMIT_DELAY_MS) {
    await new Promise((r) => setTimeout(r, RATE_LIMIT_DELAY_MS - since));
  }
  lastCallAt = Date.now();
}

/** Call Mistral once with retry-on-429 (exponential backoff). */
export async function mistralChat(opts: ChatOptions): Promise<string> {
  const { mistralModel } = getConfig();
  let attempt = 0;
  let lastErr: unknown = null;
  while (attempt < 4) {
    await throttle();
    try {
      const res = await getClient().chat.complete({
        model: mistralModel,
        temperature: opts.temperature ?? 0.2,
        maxTokens: opts.maxTokens ?? 2048,
        responseFormat: opts.jsonMode ? { type: "json_object" } : undefined,
        messages: [
          { role: "system", content: opts.system },
          { role: "user", content: opts.user },
        ],
      });
      const choice = res.choices?.[0]?.message?.content;
      if (typeof choice === "string") return choice;
      if (Array.isArray(choice)) {
        // Some Mistral SDK versions return content chunks; join text chunks.
        return choice
          .map((c: unknown) => (typeof c === "string" ? c : (c as { text?: string }).text ?? ""))
          .join("");
      }
      throw new Error("Mistral returned no text content");
    } catch (err) {
      lastErr = err;
      const status = (err as { statusCode?: number }).statusCode;
      if (status === 429 || status === 503) {
        const wait = Math.min(15_000, 1000 * 2 ** attempt);
        logger.warn({ attempt, status, wait }, "mistral rate-limited; retrying");
        await new Promise((r) => setTimeout(r, wait));
        attempt += 1;
        continue;
      }
      throw err;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error("Mistral retries exhausted");
}

/** Helper: call with jsonMode and parse, with one repair attempt. */
export async function mistralJson<T>(opts: ChatOptions, validate: (v: unknown) => T): Promise<T> {
  const raw = await mistralChat({ ...opts, jsonMode: true });
  try {
    return validate(JSON.parse(raw));
  } catch (err) {
    logger.warn({ raw: raw.slice(0, 500), err: (err as Error).message }, "mistral returned invalid json; retrying");
    const repair = await mistralChat({
      ...opts,
      jsonMode: true,
      user: `${opts.user}\n\nYour previous output was not valid JSON. Output ONLY valid JSON, no commentary.`,
    });
    return validate(JSON.parse(repair));
  }
}
