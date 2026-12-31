import { z } from "zod";
import type { TextProvider } from "@/services/ai/provider";
import { OVERCLAIMS, unknownReference } from "./skill-agent";
import type { AuthenticityFlag, ClaimCandidate, Investigation, SessionEvent, SessionTask } from "./types";

const TOOLS = ["test_history", "edits", "timing", "observations"] as const;
type Tool = (typeof TOOLS)[number];

const minutes = (a: SessionEvent, b: SessionEvent) => Math.round((Date.parse(b.occurredAt) - Date.parse(a.occurredAt)) / 60_000);

/** Read-only views of events that already passed consent and sanitising. */
const LOOK: Record<Tool, (events: SessionEvent[]) => unknown> = {
  test_history: (events) => events.filter((e) => e.type === "test_run").map((e) => ({ event: e.eventId, test: e.data.testId, result: e.data.result })),
  edits: (events) => events.filter((e) => e.type === "code_edit").map((e) => ({ event: e.eventId, target: e.data.target, added: e.data.linesAdded, removed: e.data.linesRemoved })),
  timing: (events) => events.slice(1).map((e, i) => ({ event: e.eventId, type: e.type, minutesAfterPrevious: minutes(events[i]!, e) })),
  observations: (events) => events.filter((e) => ["error_observed", "debug_inspection", "command_run"].includes(e.type)).map((e) => ({ event: e.eventId, type: e.type, ...e.data })),
};

const actionSchema = z.object({ action: z.enum([...TOOLS, "finish"]), finding: z.string(), questionEn: z.string(), questionMr: z.string() });
const ACTION_JSON_SCHEMA = {
  type: "object",
  properties: { action: { type: "string", enum: [...TOOLS, "finish"] }, finding: { type: "string" }, questionEn: { type: "string" }, questionMr: { type: "string" } },
  required: ["action", "finding", "questionEn", "questionMr"],
  additionalProperties: false,
} as const;

const SYSTEM = `You investigate the record of one software work session. Fixed rules have already decided what is supported. You cannot change that decision.
Choose what to look at, one step at a time:
- "test_history": every test run
- "edits": every code edit
- "timing": minutes between events
- "observations": errors seen, inspections and commands
Look only at what helps. Then answer with action "finish" and:
- "finding": one or two plain English sentences on what the record shows. Name event IDs.
- "questionEn": if something is missing or unusual, one short, friendly question to the candidate asking for the smallest useful thing. Otherwise "".
- "questionMr": the same question in simple Marathi, or "".
Always return all four properties. For other actions set the other three to "", for example {"action":"edits","finding":"","questionEn":"","questionMr":""}. Use only facts you were given. Never accuse, praise or guess a reason. Return JSON only.`;

const ACCUSES = /\b(fak(e|ed|ing)|fraud\w*|cheat\w*|lying|lied|dishonest\w*|plagiari\w*|suspicious|fabricat\w*|forged)\b/i;
const ACCUSES_MR = /खोट|फसव|बनाव|नक्कल|लबाड|चोर/;
const MARATHI = /[\u0900-\u097F]/;
const MAX_STEPS = 3;

const usable = (text: string, facts: string, min: number) =>
  text.length >= min && text.length <= 400 && !OVERCLAIMS.test(text) && !ACCUSES.test(text) && !ACCUSES_MR.test(text) && !/https?:|[<>@]/.test(text) && !unknownReference(text, facts);

/**
 * Investigator Agent. The one agent in which a model chooses its next step. It
 * picks which views of the record to open and words the question for the
 * candidate. The outcome is not among the things it can return.
 */
export async function runInvestigator(input: { task: SessionTask; events: SessionEvent[]; candidate: ClaimCandidate; flags: AuthenticityFlag[]; provider: TextProvider | null }): Promise<Investigation> {
  const { task, events, candidate, flags, provider } = input;
  const nothing: Investigation = { source: "rules", looked: [], finding: null, question: null };
  if (!provider) return nothing;
  const open = candidate.missing.length > 0 || flags.length > 0;
  const looked: { action: Tool; result: unknown }[] = [];
  const context = {
    issue: task.issueCode, test: candidate.targetTestId, events: events.length,
    linkedEvidence: candidate.evidence.map((e) => ({ event: e.eventId, role: e.role })),
    missing: candidate.missing, unusual: flags.map((f) => f.reason),
  };
  try {
    for (let step = 1; step <= MAX_STEPS; step++) {
      const last = step === MAX_STEPS;
      const facts = JSON.stringify({ ...context, looked, ...(last ? { instruction: "Finish now." } : {}) });
      const answer = actionSchema.safeParse(await provider.generateJson({ system: SYSTEM, user: facts, schema: ACTION_JSON_SCHEMA }));
      if (!answer.success) return { ...nothing, looked: looked.map((l) => l.action), note: "AI output did not match the schema" };
      const { action, finding, questionEn, questionMr } = answer.data;
      if (action !== "finish") {
        // Asking twice for the same view is a loop, not an investigation.
        if (looked.some((l) => l.action === action)) break;
        looked.push({ action, result: LOOK[action](events) });
        continue;
      }
      const goodFinding = !MARATHI.test(finding) && usable(finding, facts, 20);
      const goodQuestion = open && !MARATHI.test(questionEn) && MARATHI.test(questionMr) && usable(questionEn, facts, 10) && usable(questionMr, facts, 10);
      return {
        source: goodFinding || goodQuestion ? "ai" : "rules", looked: looked.map((l) => l.action),
        finding: goodFinding ? finding : null, question: goodQuestion ? { en: questionEn, mr: questionMr } : null,
        ...(goodFinding || goodQuestion ? {} : { note: "AI answer refused" }),
      };
    }
    return { ...nothing, looked: looked.map((l) => l.action), note: "AI did not finish" };
  } catch (e) {
    console.error("[ai]", e instanceof Error ? e.message : "failed");
    return { ...nothing, looked: looked.map((l) => l.action), note: "AI provider unavailable" };
  }
}
