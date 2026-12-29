import { ISSUES } from "./vocabulary";
import type { ClaimCandidate, EvidenceRef, EvidenceReport, SessionEvent, SessionTask } from "./types";

/**
 * Evidence Agent. Finds which real events could support which claim, and names
 * what is absent. It selects from the events it was given and has no way to add
 * one. Idle time is never selected: time passing is not evidence of skill.
 */
export function runEvidenceAgent(events: SessionEvent[], task: SessionTask): EvidenceReport {
  const runs = events.filter((e) => e.type === "test_run" && e.data.testId === task.targetTestId);
  const last = runs.at(-1);
  // The final run decides. A pass that was later followed by a failure is not a fix.
  const passing = last?.data.result === "pass" ? last : undefined;
  const failing = runs.findLast((r) => r.data.result === "fail" && (!passing || r.seq < passing.seq));
  const edits = failing
    ? events.filter((e) => e.type === "code_edit" && e.data.target !== "test" && e.seq > failing.seq && (!passing || e.seq < passing.seq))
    : [];

  const lastEdit = edits.at(-1);
  const missing: string[] = [];
  if (!task.targetTestId) missing.push("The ID of the test that shows the expected behaviour");
  else {
    if (!failing) missing.push(`A failing run of test ${task.targetTestId} from before the change`);
    if (failing && !lastEdit) missing.push(`The edit made after test ${task.targetTestId} failed`);
    if (!passing) missing.push(`The result of test ${task.targetTestId}${lastEdit ? ` after edit ${lastEdit.eventId}` : " after the change"}`);
  }

  const symptom = events.filter((e) => e.type === "error_observed" && (!failing || e.seq < failing.seq));
  const inspections = events.filter((e) => e.type === "debug_inspection" && (!edits[0] || e.seq < edits[0].seq));
  const chain: EvidenceRef[] = [
    ...symptom.map((e): EvidenceRef => ({ eventId: e.eventId, role: "supporting" })),
    ...(failing ? [{ eventId: failing.eventId, role: "failing_test" } as const] : []),
    ...edits.map((e): EvidenceRef => ({ eventId: e.eventId, role: "edit" })),
    ...(passing ? [{ eventId: passing.eventId, role: "passing_test" } as const] : []),
  ];
  const primary: ClaimCandidate = { key: "primary", targetTestId: task.targetTestId, evidence: chain, missing };
  const candidates = [primary];

  // Further skills are proposed only on top of a complete chain, each with its own evidence.
  if (missing.length === 0 && failing && passing) {
    const testEdits = events.filter((e) => e.type === "code_edit" && e.data.target === "test" && e.seq < failing.seq);
    const core = chain.filter((c) => c.role !== "supporting");
    // A whole automated check passing does not show that the edited test was the one that mattered.
    if (testEdits.length > 0 && !ISSUES[task.issueCode]?.wholeCheck) {
      candidates.push({
        key: "testing",
        targetTestId: task.targetTestId,
        evidence: [...testEdits.map((e): EvidenceRef => ({ eventId: e.eventId, role: "supporting" })), ...core],
        missing: [],
      });
    }
    if (inspections.length >= 2) {
      candidates.push({
        key: "investigation",
        targetTestId: task.targetTestId,
        evidence: [...inspections.map((e): EvidenceRef => ({ eventId: e.eventId, role: "supporting" })), ...core],
        missing: [],
      });
    }
  }
  return { candidates };
}
