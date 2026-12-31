import type { Metadata } from "next";
import { AiForm } from "@/components/admin/ai-form";
import { PageHeader } from "@/components/shared/page";
import { requirePageActor } from "@/lib/auth/session";
import { aiSetting, providerStatus } from "@/services/ai/settings";
import { T } from "@/lib/i18n/text";

export const metadata: Metadata = { title: "AI providers" };
const ABOUT: Record<string, { label: string; detail: string }> = {
  auto: { label: "Automatic", detail: "Uses Groq as soon as GROQ_API_KEY is set, and standard wording until then." },
  groq: { label: "Groq", detail: "Free plan available. Set GROQ_API_KEY." },
  template: { label: "Standard wording", detail: "No AI. Summaries come from fixed English and Marathi sentences." },
  ollama: { label: "Ollama", detail: "Runs on your own machine or server. Set OLLAMA_BASE_URL." },
  "openai-compatible": { label: "OpenAI-compatible service", detail: "Any service with that interface. Set OPENAI_COMPATIBLE_BASE_URL and OPENAI_COMPATIBLE_API_KEY." },
  anthropic: { label: "Anthropic", detail: "Set ANTHROPIC_API_KEY." },
};

export default async function AiPage() {
  await requirePageActor("admin");
  const s = await aiSetting();
  return (
    <>
      <PageHeader title="AI providers" lead="AI may look through a record, ask the candidate one question and word summaries. It cannot add evidence, decide an outcome or take part in signing. If it fails or strays from the evidence, standard wording is used." />
      <AiForm options={providerStatus().map((p) => ({ ...p, ...ABOUT[p.id]! }))} provider={s.provider} model={s.model ?? ""} />
      <p className="mt-6 max-w-2xl text-sm text-muted-foreground"><T>Keys are read from server environment variables. They are not stored in the database or shown here.</T></p>
    </>
  );
}
