import { z } from "zod";
import type { TextProvider } from "@/services/ai/provider";
import type { ClaimCandidate, ClaimText, SessionEvent, SessionTask } from "./types";
import { templateFor } from "./vocabulary";

const draftSchema = z.object({ claim: z.string(), summaryEn: z.string() });
export const DRAFT_JSON_SCHEMA = {
  type: "object",
  properties: { claim: { type: "string" }, summaryEn: { type: "string" } },
  required: ["claim", "summaryEn"],
  additionalProperties: false,
} as const;

export const OVERCLAIMS =
  /\b(expert|expertise|master(y|ed|ful)?|guarantee\w*|prove[ns]?|flawless\w*|perfect\w*|best|world[- ]class|exceptional\w*|outstanding|senior|always|never fails|certified|verified|100%)\b/i;

/** True if the text names an ID or number that the given facts do not contain. */
export function unknownReference(text: string, facts: string): boolean {
  const known = new Set(facts.match(/[A-Za-z-]*\d[\w-]*/g) ?? []);
  return (text.match(/[A-Za-z-]*[\d\u0966-\u096F][\w\u0966-\u096F-]*/g) ?? []).some((token) => !known.has(token));
}

/** Plain words for describing a fix. Nothing about importance, size, business, money, teams or security. */
const NEUTRAL = `a an and as at after again before both but by cannot did do does during each first for from had has have if in into is it its last
later no not of on once one only or same several since so still than that the their them then there these they this those through to twice two three
until up using use used when where whether which while who with without was were be been being initial initially previous previously prior next now
original multiple different relevant related specific additional further subsequent subsequently finally
address adjust analyse analyze apply assess attempt cause change check code confirm correct correction cover debug demonstrate demonstration detect
determine diagnose edit evidence examine execute execution fail failure find found fix follow handle identify implement indicate inspect inspection
investigate investigation issue look make made modify modification observe occur pass perform problem produce record repeat reproduce resolve
resolution result return revise run ran rerun saw see seen session show shown source state step success successful successfully system test time try
trigger update validate validation work runtime behaviour behavior logic error cycle attempt`.split(/\s+/);
const stem = (word: string) => word.replace(/(ies|ied|y)$/, "i").replace(/(ions?|ing|ed|es|s)$/, "").replace(/(.)\1$/, "$1").replace(/e$/, "");
const words = (text: string) => (text.toLowerCase().replace(/[a-z-]*\d[\w-]*/g, " ").match(/[a-z]+/g) ?? []).map(stem);
const NEUTRAL_STEMS = new Set(words(NEUTRAL.join(" ")));

/** The first word that is neither neutral nor part of the fixed wording, or undefined. */
export function strayWord(text: string, source: string): string | undefined {
  const known = new Set(words(source));
  return words(text).find((w) => !known.has(w) && !NEUTRAL_STEMS.has(w));
}

/**
 * Returns why AI wording must be refused, or null. The text ends up on a signed
 * card, so the model may only rearrange: every word has to be neutral or come
 * from the fixed wording, and every ID or number from the evidence.
 */
export function rejectReason(draft: z.infer<typeof draftSchema>, events: SessionEvent[], source: ClaimText): string | null {
  const english = `${draft.claim} ${draft.summaryEn}`;
  if (draft.claim.length < 20 || draft.claim.length > 240 || draft.summaryEn.length < 20 || draft.summaryEn.length > 500) return "length";
  if (/[^\x20-\x7E\u2010-\u2019]/.test(english)) return "wrong_language";
  if (OVERCLAIMS.test(english)) return "overclaim";
  if (/https?:|[<>@]/.test(english)) return "unexpected_markup";
  const fixed = `${source.claim} ${source.summaryEn}`;
  if (unknownReference(english, [fixed, ...events.flatMap((e) => [e.eventId, e.data.testId ?? ""])].join(" "))) return "unknown_reference";
  return strayWord(english, fixed) ? "unknown_word" : null;
}

const SYSTEM = `You improve the wording of a factual description of observed software work for a signed skill record.
Rules:
- Say exactly what the supplied claim and summary say, in clear plain English. Reuse their words. Add no new facts, tools, numbers, IDs, outcomes, reasons or praise.
- "claim" is one sentence. "summaryEn" is at most two sentences. Keep test IDs unchanged.
Return JSON only.`;

export interface SkillAgentResult {
  text: ClaimText;
  source: "template" | "ai";
  note?: string;
}

/** Skill Agent. Words the claim in English; Marathi always uses the fixed text, which says the same. It cannot change evidence, checks or the outcome. */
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
