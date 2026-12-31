import { Annotation, Command, END, interrupt, MemorySaver, START, StateGraph } from "@langchain/langgraph";
import { withDeadline, type TextProvider } from "@/services/ai/provider";
import type { EventType } from "@/types/domain";
import { runAuthenticityAgent } from "./authenticity-agent";
import { runEvidenceAgent } from "./evidence-agent";
import { runInvestigator } from "./investigator";
import { normaliseEvents } from "./normalise";
import { copyFlag, type CopyMatch } from "./similarity";
import { runSkillAgent } from "./skill-agent";
import type { AuthenticityFlag, ClaimCandidate, Investigation, NormalisationStats, ProcessedClaim, RawSessionEvent, SessionEvent, SessionTask, WantedItem, WorkflowResult, WorkflowStep } from "./types";
import { runValidationAgent } from "./validation-agent";

const AI_TIME_MS = 25_000;
export const ENGINE_ID = "langgraph";

/** What the graph is paused on. It stays paused, in the database, until a person answers. */
export type Wait = { kind: "missing_item"; item: string; wanted: WantedItem | null } | { kind: "human_review" } | { kind: "candidate_approval" };
export type Answer =
  | { kind: "evidence"; events: SessionEvent[]; stats: NormalisationStats }
  | { kind: "explained" }
  | { kind: "declined" }
  | { kind: "decision"; decision: "support" | "correct" | "reject" | "request_context" }
  | { kind: "approved" };

export interface WorkflowDeps {
  provider: TextProvider | null;
  /** Looks for an earlier session with the same measurements. */
  findCopy?: (events: SessionEvent[]) => Promise<CopyMatch | null>;
}

const State = Annotation.Root({
  task: Annotation<SessionTask>,
  // Consented and sanitised events only. Raw events never enter the graph, so no checkpoint can hold them.
  events: Annotation<SessionEvent[]>,
  stats: Annotation<NormalisationStats>,
  startedAt: Annotation<string>,
  candidates: Annotation<ClaimCandidate[]>,
  flags: Annotation<AuthenticityFlag[]>,
  investigation: Annotation<Investigation>,
  drafts: Annotation<Awaited<ReturnType<typeof runSkillAgent>>[]>,
  claims: Annotation<ProcessedClaim[]>,
  steps: Annotation<WorkflowStep[]>,
  finishedAt: Annotation<string>,
  underReview: Annotation<boolean>,
});
type S = typeof State.State;

async function timed<T>(agent: WorkflowStep["agent"], work: () => T | Promise<T>, describe: (r: T) => string): Promise<[T, WorkflowStep]> {
  const t = performance.now();
  const result = await work();
  return [result, { agent, summary: describe(result), ms: Math.round(performance.now() - t) }];
}
const many = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
const VIEW_NAMES: Record<string, string> = { test_history: "test runs", edits: "edits", timing: "timing", observations: "errors and commands" };

function buildClaims(s: S): ProcessedClaim[] {
  return s.candidates.map((candidate, i) => {
    const { text } = s.drafts[i]!;
    const report = runValidationAgent(s.events, candidate, s.flags);
    const full = candidate.missing.length === 0;
    const linked = new Set(candidate.evidence.map((e) => e.eventId));
    const flagged = [...new Set(s.flags.flatMap((f) => f.eventRefs))].filter((id) => !linked.has(id));
    return {
      title: text.title,
      skillSlugs: text.skillSlugs,
      draftedText: text.claim,
      // An unsupported statement is withdrawn here, before anyone can approve it.
      claimText: full ? text.claim : text.narrowedClaim.en,
      summaryEn: full ? text.summaryEn : text.narrowedClaim.en,
      summaryMr: full ? text.summaryMr : text.narrowedClaim.mr,
      outcome: report.outcome,
      checks: report.checks,
      limitations: text.limitations,
      missingItem: report.missingItem,
      evidence: [
        ...candidate.evidence.map((e) => ({ ...e, result: s.flags.length > 0 ? ("questioned" as const) : ("accepted" as const) })),
        ...flagged.map((eventId) => ({ eventId, role: "flagged" as const, result: "questioned" as const })),
      ],
      flags: s.flags,
    };
  });
}

/**
 * evidence -> authenticity -> investigator -> skill -> validation, then one of
 * three pauses. An answer that brings the missing item sends the graph back to
 * the start of the checks. Nothing else can turn a claim into a supported one
 * except a person's decision.
 */
function buildGraph({ provider, findCopy }: WorkflowDeps, checkpointer: MemorySaver) {
  return new StateGraph(State)
    .addNode("collect_evidence", async (s) => {
      const [r, step] = await timed("evidence", () => runEvidenceAgent(s.events, s.task), (x) => `${many(x.candidates.length, "possible claim")} from ${s.events.length} events`);
      return { candidates: r.candidates, steps: [step] };
    })
    .addNode("check_authenticity", async (s) => {
      const [flags, step] = await timed("authenticity", async () => {
        const copied = copyFlag(s.events, findCopy ? await findCopy(s.events) : null);
        return [...runAuthenticityAgent(s.events), ...(copied ? [copied] : [])];
      }, (x) => (x.length === 0 ? "No unusual patterns" : `${many(x.length, "pattern")} for a person to look at`));
      // Unusual sessions keep only the main claim. A person looks at that first.
      return { flags, candidates: flags.length > 0 ? s.candidates.slice(0, 1) : s.candidates, steps: [...s.steps, step] };
    })
    .addNode("investigate", async (s) => {
      const [investigation, step] = await timed("investigator", () => runInvestigator({ task: s.task, events: s.events, candidate: s.candidates[0]!, flags: s.flags, provider }), (x) => {
        if (x.source === "ai") return x.looked.length > 0 ? `AI looked at: ${x.looked.map((l) => VIEW_NAMES[l]).join(", ")}` : "AI read the overview";
        return x.note ? `Fixed questions used. ${x.note}` : "Fixed questions used";
      });
      return { investigation, steps: [...s.steps, { ...step, finding: investigation.finding, question: investigation.question }] };
    })
    .addNode("word_claims", async (s) => {
      const [drafts, step] = await timed("skill", () => Promise.all(s.candidates.map((c) => runSkillAgent(s.task, c, s.events, provider))), (x) => {
        const ai = x.filter((d) => d.source === "ai").length;
        const note = x.find((d) => d.note)?.note;
        return `${ai > 0 ? `${ai} worded by AI` : "Standard wording"}${note ? `. ${note}` : ""}`;
      });
      return { drafts, steps: [...s.steps, step] };
    })
    .addNode("validate", async (s) => {
      const [claims, step] = await timed("validation", () => buildClaims(s), (x) => x.map((c) => `${c.checks.filter((k) => k.passed).length} of ${c.checks.length} checks passed`).join("; "));
      return { claims, steps: [...s.steps, step], finishedAt: new Date().toISOString() };
    })
    .addNode("wait_for_item", (s) => {
      const answer = interrupt<Wait, Answer>({ kind: "missing_item", item: s.claims[0]!.missingItem ?? "", wanted: s.underReview ? null : s.candidates[0]!.wanted });
      if (answer.kind === "evidence") return new Command({ goto: "collect_evidence", update: { events: answer.events, stats: answer.stats, startedAt: new Date().toISOString() } });
      // Declining is allowed. Without a reviewer involved, the claim simply stays unverified.
      return new Command({ goto: answer.kind === "explained" || s.underReview ? "wait_for_reviewer" : END });
    }, { ends: ["collect_evidence", "wait_for_reviewer", END] })
    .addNode("wait_for_reviewer", () => {
      const answer = interrupt<Wait, Answer>({ kind: "human_review" });
      const decision = answer.kind === "decision" ? answer.decision : "reject";
      return new Command({ goto: decision === "request_context" ? "wait_for_item" : decision === "reject" ? END : "wait_for_approval", update: { underReview: true } });
    }, { ends: ["wait_for_item", "wait_for_approval", END] })
    .addNode("wait_for_approval", () => {
      interrupt<Wait, Answer>({ kind: "candidate_approval" });
      return {};
    })
    .addEdge(START, "collect_evidence")
    .addEdge("collect_evidence", "check_authenticity")
    .addEdge("check_authenticity", "investigate")
    .addEdge("investigate", "word_claims")
    .addEdge("word_claims", "validate")
    .addConditionalEdges("validate", (s) => ({ supported: "wait_for_approval", needs_context: "wait_for_item", flagged: "wait_for_reviewer", rejected: END })[s.claims[0]!.outcome], ["wait_for_approval", "wait_for_item", "wait_for_reviewer", END])
    .addEdge("wait_for_approval", END)
    .compile({ checkpointer });
}

export interface WorkflowInput extends WorkflowDeps {
  rawEvents: RawSessionEvent[];
  task: SessionTask;
  consentedTypes: readonly EventType[];
}
export interface Paused {
  result: WorkflowResult;
  waiting: Wait | null;
}

async function advance(input: Partial<S> | Command, deps: WorkflowDeps, saver: MemorySaver, threadId: string): Promise<Paused> {
  const graph = buildGraph({ ...deps, provider: deps.provider && withDeadline(deps.provider, AI_TIME_MS) }, saver);
  const config = { configurable: { thread_id: threadId } };
  await graph.invoke(input as Parameters<typeof graph.invoke>[0], config);
  const now = await graph.getState(config);
  const s = now.values as S;
  return {
    waiting: (now.tasks.flatMap((t) => t.interrupts)[0]?.value as Wait | undefined) ?? null,
    result: {
      // Named whenever a model was asked, also if its answer was refused: it has seen the events.
      run: { engine: ENGINE_ID, provider: deps.provider?.id ?? "template", model: deps.provider?.model ?? null, steps: s.steps, startedAt: s.startedAt, finishedAt: s.finishedAt },
      events: s.events, stats: s.stats, claims: s.claims,
    },
  };
}

/** Runs the checks until the graph needs a person. */
export function startWorkflow({ rawEvents, task, consentedTypes, ...deps }: WorkflowInput, saver = new MemorySaver(), threadId = "run"): Promise<Paused> {
  const { events, stats } = normaliseEvents(rawEvents, consentedTypes);
  return advance({ task, events, stats, startedAt: new Date().toISOString(), underReview: false }, deps, saver, threadId);
}
/** Hands a person's answer to a paused graph and lets it go on from there. */
export const resumeWorkflow = (answer: Answer, deps: WorkflowDeps, saver: MemorySaver, threadId: string) => advance(new Command({ resume: answer }), deps, saver, threadId);

/** For demonstrations and tests, where nobody comes back to answer. */
export const runWorkflow = async (input: WorkflowInput) => (await startWorkflow(input)).result;
