import type { ValidationCheck } from "@/types/domain";
import type { AuthenticityFlag, ClaimCandidate, SessionEvent, ValidationReport } from "./types";

/**
 * Validation Agent. Plain rules over real events, with no AI involved. It reads
 * the events again rather than trusting the Evidence Agent's roles, so a wrong
 * link upstream shows up here as a failed check.
 */
export function runValidationAgent(events: SessionEvent[], candidate: ClaimCandidate, flags: AuthenticityFlag[]): ValidationReport {
  const byId = new Map(events.map((e) => [e.eventId, e]));
  const linked = (role: string) => candidate.evidence.filter((e) => e.role === role).map((e) => byId.get(e.eventId)).filter((e) => e !== undefined);
  const id = candidate.targetTestId;
  const failing = linked("failing_test").find((e) => e.type === "test_run" && e.data.result === "fail" && e.data.testId === id);
  const passing = linked("passing_test").find((e) => e.type === "test_run" && e.data.result === "pass" && e.data.testId === id && (!e.data.definition || !failing?.data.definition || e.data.definition === failing.data.definition));
  const edits = linked("edit").filter((e) => e.type === "code_edit");
  const refs = (...list: (SessionEvent | undefined)[]) => list.flatMap((e) => (e ? [e.eventId] : []));

  const check = (key: string, label: string, passed: boolean, yes: string, no: string, eventRefs: string[]): ValidationCheck => ({
    id: key, label, passed, detail: passed ? yes : no, eventRefs,
  });
  const chain = [failing, ...edits, passing].filter((e) => e !== undefined);
  const ordered = chain.every((e, i) => i === 0 || (e.seq > chain[i - 1]!.seq && Date.parse(e.occurredAt) >= Date.parse(chain[i - 1]!.occurredAt)));
  const allExist = candidate.evidence.every((e) => byId.has(e.eventId));

  const checks: ValidationCheck[] = [
    check("test_id", "Names a test", id !== null, `The task is tied to test ${id}.`, "No test ID is linked to this task.", []),
    check("failing_run", "Issue was reproduced", !!failing, `${id} failed in ${failing?.eventId}.`, `No failing run of ${id ?? "the test"} was found.`, refs(failing)),
    check("edit", "Change was made", edits.length > 0, `${edits.length} edit${edits.length === 1 ? "" : "s"} after the failure.`, "No edit was found after the failure.", refs(...edits)),
    check("passing_run", "Result was confirmed", !!passing, `${id} passed in ${passing?.eventId}.`, `No passing run of ${id ?? "the test"} was found after the change.`, refs(passing)),
    check("order", "Order is consistent", chain.length > 1 && ordered, "Sequence numbers and times agree.", chain.length > 1 ? "Sequence numbers and times disagree." : "There is not enough evidence to establish an order.", refs(...chain)),
    check("match", "Claim matches evidence", allExist && !!failing && !!passing, `Failure and pass are both for ${id}.`, "The evidence does not reach the full claim.", refs(failing, passing)),
  ];
  const outcome = flags.length > 0 ? "flagged" : checks.every((c) => c.passed) ? "supported" : "needs_context";
  return { outcome, checks, missingItem: outcome === "needs_context" ? (candidate.missing[0] ?? "An explanation of the order of events") : null };
}
