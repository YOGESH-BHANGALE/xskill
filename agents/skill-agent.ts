import { z } from "zod";
import type { TextProvider } from "@/services/ai/provider";
import type { ClaimCandidate, ClaimText, SessionEvent, SessionTask } from "./types";
import { templateFor } from "./vocabulary";

const draftSchema = z.object({ claim: z.string(), summaryEn: z.string(), summaryMr: z.string() });
export const DRAFT_JSON_SCHEMA = {
  type: "object",
  properties: { claim: { type: "string" }, summaryEn: { type: "string" }, summaryMr: { type: "string" } },
  required: ["claim", "summaryEn", "summaryMr"],
  additionalProperties: false,
} as const;

export const OVERCLAIMS =
  /\b(expert|expertise|master(y|ed|ful)?|guarantee\w*|prove[ns]?|flawless\w*|perfect\w*|best|world[- ]class|exceptional\w*|outstanding|senior|always|never fails|certified|verified|100%)\b/i;

/** True if the text names an ID or number that the given facts do not contain. */
export function unknownReference(text: string, facts: string): boolean {
  const known = new Set(facts.match(/[A-Za-z-]*\d[\w-]*/g) ?? []);
  return (text.match(/[A-Za-z-]*[\d\u0966-\u096F][\w\u0966-\u096F-]*/g) ?? []).some((token) => !known.has(token));
}

/**
 * Returns why AI wording must be refused, or null. The model may choose words.
 * It may not introduce a test ID, event ID or number that is not in the evidence.
 */
export function rejectReason(draft: z.infer<typeof draftSchema>, events: SessionEvent[], source: ClaimText): string | null {
  const english = `${draft.claim} ${draft.summaryEn}`;
  const all = `${english} ${draft.summaryMr}`;
  if (draft.claim.length < 20 || draft.claim.length > 240 || draft.summaryEn.length < 20 || draft.summaryEn.length > 500 || draft.summaryMr.length > 700) return "length";
  if (!/[\u0900-\u097F]/.test(draft.summaryMr)) return "marathi_missing";
  if (/[\u0900-\u097F]/.test(english)) return "wrong_language";
  if (OVERCLAIMS.test(english)) return "overclaim";
  if (/https?:|[<>@]/.test(all)) return "unexpected_markup";
  const reference = [source.claim, source.summaryEn, source.summaryMr, ...events.flatMap((e) => [e.eventId, e.data.testId ?? ""])].join(" ");
  return unknownReference(all, reference) ? "unknown_reference" : null;
}

const SYSTEM = `You write short, factual descriptions of observed software work for a skill record.
Rules:
- Use only the facts supplied. Do not add tools, numbers, IDs, outcomes or praise.
- Never say the person is an expert, and never say anything is proven or guaranteed.
- "claim" is one English sentence. "summaryEn" is at most two plain English sentences.
- "summaryMr" says the same as summaryEn in simple, natural Marathi. Keep technical terms and test IDs unchanged.
Return JSON only.`;

export interface SkillAgentResult {
  text: ClaimText;
  source: "template" | "ai";
  note?: string;
}

/** Skill Agent. Words the claim. It cannot change evidence, checks or the outcome. */
export async function runSkillAgent(task: SessionTask, candidate: ClaimCandidate, events: SessionEvent[], provider: TextProvider | null): Promise<SkillAgentResult> {
  const template = templateFor(task, candidate);
  // Incomplete claims always use the fixed, narrowed wording.
  if (!provider || candidate.missing.length > 0) return { text: template, source: "template" };
  try {
    const used = new Set(candidate.evidence.map((e) => e.eventId));
    const facts = {
      claim: template.claim,
      summary: template.summaryEn,
      evidence: events.filter((e) => used.has(e.eventId)).map((e) => ({ type: e.type, testId: e.data.testId, result: e.data.result, target: e.data.target })),
    };
    const parsed = draftSchema.safeParse(await provider.generateJson({ system: SYSTEM, user: JSON.stringify(facts), schema: DRAFT_JSON_SCHEMA }));
    if (!parsed.success) return { text: template, source: "template", note: "AI output did not match the schema" };
    const reason = rejectReason(parsed.data, events, template);
    if (reason) return { text: template, source: "template", note: `AI wording refused (${reason})` };
    return { text: { ...template, ...parsed.data }, source: "ai" };
  } catch (e) {
    console.error("[ai]", e instanceof Error ? e.message : "failed");
    return { text: template, source: "template", note: "AI provider unavailable" };
  }
}
