import "server-only";
import { env } from "@/lib/env";
import { rows } from "@/lib/errors";
import { serviceClient } from "@/lib/supabase/server";
import { createProvider, isConfigured, PROVIDER_IDS, type ProviderCredentials, type ProviderId } from "./provider";

const credentials = (): ProviderCredentials => ({
  groqKey: env().GROQ_API_KEY,
  ollamaUrl: env().OLLAMA_BASE_URL,
  openAiUrl: env().OPENAI_COMPATIBLE_BASE_URL,
  openAiKey: env().OPENAI_COMPATIBLE_API_KEY,
  anthropicKey: env().ANTHROPIC_API_KEY,
});

export async function readSetting<T>(key: string, fallback: T): Promise<T> {
  const row = await rows<{ value: T } | null>(serviceClient().from("system_settings").select("value").eq("key", key).maybeSingle());
  return row?.value ?? fallback;
}

export const aiSetting = () => readSetting<{ provider: ProviderId; model: string | null }>("ai", { provider: "auto", model: null });

export async function getTextProvider() {
  const setting = await aiSetting();
  return createProvider(setting.provider, setting.model, credentials());
}

const SERVICE_NAMES: Partial<Record<ProviderId, string>> = { groq: "Groq", anthropic: "Anthropic", ollama: "Ollama" };
/** The name to show before someone agrees, or null when no AI service receives anything. */
export async function aiServiceName(): Promise<string | null> {
  const provider = await getTextProvider();
  return provider && (SERVICE_NAMES[provider.id] ?? new URL(env().OPENAI_COMPATIBLE_BASE_URL!).hostname);
}

export const providerStatus = () => PROVIDER_IDS.map((id) => ({ id, configured: isConfigured(id, credentials()) }));
