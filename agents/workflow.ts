import type { TextProvider } from "@/services/ai/provider";
import type { EventType } from "@/types/domain";
import { runAuthenticityAgent } from "./authenticity-agent";
import { runEvidenceAgent } from "./evidence-agent";
import { normaliseEvents } from "./normalise";
import { runSkillAgent } from "./skill-agent";
import type { ProcessedClaim, RawSessionEvent, SessionTask, WorkflowResult, WorkflowStep } from "./types";
import { runValidationAgent } from "./validation-agent";

export interface WorkflowInput {
  rawEvents: RawSessionEvent[];
  task: SessionTask;
  consentedTypes: readonly EventType[];
  provider: TextProvider | null;
}

/**
 * The seam for a different orchestrator. LangGraph or a separate agent service
 * implements this interface; callers and storage stay the same.
 */
export interface WorkflowEngine {
  readonly id: string;
  run(input: WorkflowInput): Promise<WorkflowResult>;
}

export const localEngine: WorkflowEngine = {
  id: "xskill-local",
  async run({ rawEvents, task, consentedTypes, provider }) {
    const startedAt = new Date().toISOString();
    const steps: WorkflowStep[] = [];
    const timed = async <T>(agent: WorkflowStep["agent"], work: () => T | Promise<T>, describe: (r: T) => string) => {
      const t = performance.now();
      const result = await work();
      steps.push({ agent, summary: describe(result), ms: Math.round(performance.now() - t) });
      return result;
    };

    const { events, stats } = normaliseEvents(rawEvents, consentedTypes);
    const evidence = await timed("evidence", () => runEvidenceAgent(events, task), (r) =>
      `${r.candidates.length} possible claim${r.candidates.length === 1 ? "" : "s"} from ${events.length} events`);
    const flags = await timed("authenticity", () => runAuthenticityAgent(events), (r) =>
      r.length === 0 ? "No unusual patterns" : `${r.length} pattern${r.length === 1 ? "" : "s"} for a person to look at`);

    // Unusual sessions keep only the main claim. A person looks at that first.
    const candidates = flags.length > 0 ? evidence.candidates.slice(0, 1) : evidence.candidates;
    const drafts = await timed("skill", () => Promise.all(candidates.map((c) => runSkillAgent(task, c, events, provider))), (r) => {
      const ai = r.filter((d) => d.source === "ai").length;
      const note = r.find((d) => d.note)?.note;
      return `${ai > 0 ? `${ai} worded by AI` : "Standard wording"}${note ? `. ${note}` : ""}`;
    });
    const reports = await timed("validation", () => candidates.map((c) => runValidationAgent(events, c, flags)), (r) =>
      r.map((v) => `${v.checks.filter((c) => c.passed).length} of ${v.checks.length} checks passed`).join("; "));

    const claims = candidates.map((candidate, i): ProcessedClaim => {
      const { text } = drafts[i]!;
      const report = reports[i]!;
      const full = candidate.missing.length === 0;
      const linked = new Set(candidate.evidence.map((e) => e.eventId));
      const flagged = [...new Set(flags.flatMap((f) => f.eventRefs))].filter((id) => !linked.has(id));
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
          ...candidate.evidence.map((e) => ({ ...e, result: flags.length > 0 ? ("questioned" as const) : ("accepted" as const) })),
          ...flagged.map((eventId) => ({ eventId, role: "flagged" as const, result: "questioned" as const })),
        ],
        flags,
      };
    });
    const usedAi = drafts.some((d) => d.source === "ai");
    return {
      run: { engine: this.id, provider: usedAi ? provider!.id : "template", model: usedAi ? provider!.model : null, steps, startedAt, finishedAt: new Date().toISOString() },
      events, stats, claims,
    };
  },
};
