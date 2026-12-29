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

export const PROVIDER_IDS = ["template", "ollama", "openai-compatible", "anthropic"] as const;
export type ProviderId = (typeof PROVIDER_IDS)[number];

const TIMEOUT_MS = 45_000;

async function post(url: string, headers: Record<string, string>, body: unknown): Promise<unknown> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: "no-store",
  });
  // The body may echo the prompt or account details, so only the status is reported.
  if (!res.ok) throw new Error(`AI provider returned ${res.status}`);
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
  ollamaUrl?: string;
  openAiUrl?: string;
  openAiKey?: string;
  anthropicKey?: string;
}

export const DEFAULT_MODELS: Record<Exclude<ProviderId, "template">, string> = {
  ollama: "llama3.1",
  "openai-compatible": "",
  anthropic: "claude-opus-5-6",
};

export function isConfigured(id: ProviderId, c: ProviderCredentials): boolean {
  if (id === "ollama") return !!c.ollamaUrl;
  if (id === "openai-compatible") return !!c.openAiUrl;
  if (id === "anthropic") return !!c.anthropicKey;
  return true;
}

/** Null means standard wording: the workflow is complete without any AI provider. */
export function createProvider(id: ProviderId, model: string | null, c: ProviderCredentials): TextProvider | null {
  if (id === "template" || !isConfigured(id, c)) return null;
  const name = model || DEFAULT_MODELS[id];
  if (!name) return null;
  if (id === "ollama") return new OllamaProvider(name, c.ollamaUrl!);
  if (id === "openai-compatible") return new OpenAiCompatibleProvider(name, c.openAiUrl!, c.openAiKey);
  return new AnthropicProvider(name, c.anthropicKey!);
}
