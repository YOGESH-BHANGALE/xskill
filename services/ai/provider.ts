import { z } from "zod";

export interface JsonRequest {
  system: string;
  user: string;
  schema: object;
}

/** Anything that can turn a prompt into JSON. The workflow knows nothing else about AI. */
export interface TextProvider {
  readonly id: ProviderId;
  readonly model: string;
  generateJson(request: JsonRequest): Promise<unknown>;
}

export const PROVIDER_IDS = ["auto", "template", "groq", "ollama", "openai-compatible", "anthropic"] as const;
export type ProviderId = (typeof PROVIDER_IDS)[number];

const TIMEOUT_MS = 45_000;

const MAX_WAIT_S = 5;

/** Carries the status and the provider's short error code, never the text of its answer. */
export class AiError extends Error {
  constructor(readonly status: number, readonly code: string) { super(`AI provider returned ${status}${code ? ` (${code})` : ""}`); }
}

async function post(url: string, headers: Record<string, string>, body: unknown, timeoutMs = TIMEOUT_MS): Promise<unknown> {
  const send = () => fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
    cache: "no-store",
  });
  let res = await send();
  // Free plans allow few requests a minute. A short wait is worth it, a long one is not.
  const wait = res.status === 429 ? Number(res.headers.get("retry-after")) : NaN;
  if (wait > 0 && wait <= MAX_WAIT_S) {
    await new Promise((done) => setTimeout(done, wait * 1000));
    res = await send();
  }
  // The body may echo the prompt or account details, so only the status and code are reported.
  if (!res.ok) {
    const body = z.object({ error: z.object({ code: z.string().regex(/^[a-z0-9_]{1,60}$/) }) }).safeParse(await res.json().catch(() => null));
    throw new AiError(res.status, body.success ? body.data.error.code : "");
  }
  return res.json();
}

export class OllamaProvider implements TextProvider {
  readonly id = "ollama";
  constructor(readonly model: string, private readonly baseUrl: string) {}
  async generateJson({ system, user, schema }: JsonRequest) {
    const out = await post(new URL("/api/chat", this.baseUrl).href, {}, {
      model: this.model, stream: false, format: schema, options: { temperature: 0.2 },
      messages: [{ role: "system", content: system }, { role: "user", content: user }],
    });
    return JSON.parse(z.object({ message: z.object({ content: z.string() }) }).parse(out).message.content);
  }
}

export class OpenAiCompatibleProvider implements TextProvider {
  readonly id = "openai-compatible";
  constructor(readonly model: string, private readonly baseUrl: string, private readonly apiKey: string | undefined) {}
  async generateJson({ system, user, schema }: JsonRequest) {
    const out = await post(`${this.baseUrl.replace(/\/$/, "")}/chat/completions`, this.apiKey ? { authorization: `Bearer ${this.apiKey}` } : {}, {
      model: this.model,
      messages: [{ role: "system", content: system }, { role: "user", content: user }],
      response_format: { type: "json_schema", json_schema: { name: "skill_draft", strict: true, schema } },
    });
    const parsed = z.object({ choices: z.array(z.object({ message: z.object({ content: z.string() }) })).min(1) }).parse(out);
    return JSON.parse(parsed.choices[0]!.message.content);
  }
}

/** Groq speaks the same interface. Its free plan has small limits, so answers are kept short. */
export class GroqProvider implements TextProvider {
  readonly id = "groq";
  constructor(readonly model: string, private readonly apiKey: string, private readonly baseUrl = "https://api.groq.com/openai/v1") {}
  async generateJson({ system, user, schema }: JsonRequest) {
    const ask = (instructions: string, format: object) => post(`${this.baseUrl}/chat/completions`, { authorization: `Bearer ${this.apiKey}` }, {
      model: this.model, max_completion_tokens: 1500, reasoning_effort: "low",
      messages: [{ role: "system", content: instructions }, { role: "user", content: user }],
      response_format: format,
    }, 15_000);
    // Groq sometimes rejects its own model's answer with this code. Asking once more, with the
    // schema in the instructions, usually works. Callers check the shape of every answer themselves.
    const out = await ask(system, { type: "json_schema", json_schema: { name: "answer", strict: true, schema } }).catch((e: unknown) => {
      if (!(e instanceof AiError) || e.code !== "json_validate_failed") throw e;
      return ask(`${system}\nAnswer with one JSON object that follows this JSON schema, with every property present:\n${JSON.stringify(schema)}`, { type: "json_object" });
    });
    const parsed = z.object({ choices: z.array(z.object({ message: z.object({ content: z.string() }) })).min(1) }).parse(out);
    return JSON.parse(parsed.choices[0]!.message.content);
  }
}

export class AnthropicProvider implements TextProvider {
  readonly id = "anthropic";
  constructor(readonly model: string, private readonly apiKey: string) {}
  async generateJson({ system, user, schema }: JsonRequest) {
    const out = await post("https://api.anthropic.com/v1/messages", { authorization: `Bearer ${this.apiKey}`, "anthropic-version": "2026-10-21" }, {
      model: this.model, max_tokens: 4096, system,
      messages: [{ role: "user", content: user }],
      output_config: { format: { type: "json_schema", schema } },
    });
    const parsed = z.object({ stop_reason: z.string(), content: z.array(z.looseObject({ type: z.string(), text: z.string().optional() })) }).parse(out);
    // Only a completed answer is guaranteed to match the schema.
    if (parsed.stop_reason !== "end_turn") throw new Error("AI answer was incomplete");
    return JSON.parse(parsed.content.filter((c) => c.type === "text").map((c) => c.text ?? "").join(""));
  }
}

export interface ProviderCredentials {
  groqKey?: string;
  ollamaUrl?: string;
  openAiUrl?: string;
  openAiKey?: string;
  anthropicKey?: string;
}

export const DEFAULT_MODELS: Record<Exclude<ProviderId, "template" | "auto">, string> = {
  groq: "openai/gpt-oss-120b",
  ollama: "llama3.1",
  "openai-compatible": "",
  anthropic: "claude-opus-5-6",
};

export function isConfigured(id: ProviderId, c: ProviderCredentials): boolean {
  if (id === "groq") return !!c.groqKey;
  if (id === "ollama") return !!c.ollamaUrl;
  if (id === "openai-compatible") return !!c.openAiUrl;
  if (id === "anthropic") return !!c.anthropicKey;
  return true;
}

/** One time limit for all calls of a run, so that a slow model cannot use up the whole request. */
export function withDeadline(provider: TextProvider, ms: number): TextProvider {
  const end = Date.now() + ms;
  return {
    id: provider.id,
    model: provider.model,
    generateJson: async (request) => {
      const left = end - Date.now();
      if (left <= 0) throw new Error("The time for AI is used up");
      let timer: ReturnType<typeof setTimeout> | undefined;
      const late = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("AI took too long")), left); });
      return Promise.race([provider.generateJson(request), late]).finally(() => clearTimeout(timer));
    },
  };
}

/** Null means standard wording: the workflow is complete without any AI provider. */
export function createProvider(id: ProviderId, model: string | null, c: ProviderCredentials): TextProvider | null {
  // "auto" needs no visit to the admin page: it uses Groq as soon as the server has a key.
  if (id === "auto") return createProvider("groq", null, c);
  if (id === "template" || !isConfigured(id, c)) return null;
  const name = model || DEFAULT_MODELS[id];
  if (!name) return null;
  if (id === "groq") return new GroqProvider(name, c.groqKey!);
  if (id === "ollama") return new OllamaProvider(name, c.ollamaUrl!);
  if (id === "openai-compatible") return new OpenAiCompatibleProvider(name, c.openAiUrl!, c.openAiKey);
  return new AnthropicProvider(name, c.anthropicKey!);
}
