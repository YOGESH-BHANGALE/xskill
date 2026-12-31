import type { AuthenticityFlag, SessionEvent } from "./types";

/** An earlier session that shares measurements with this one. It never says whose it was. */
export interface CopyMatch {
  matched: string[];
  samePerson: boolean;
}

/** Measured events only. A one-line edit or a run without a duration is too common to compare. */
export const distinctive = (events: SessionEvent[]) =>
  events.filter((e) => (e.type === "test_run" && e.data.durationMs !== undefined) || (e.type === "code_edit" && (e.data.linesAdded ?? 0) + (e.data.linesRemoved ?? 0) >= 3));

/**
 * The same test durations and edit sizes in two sessions are very unlikely by
 * chance. Xskill does not collect code, so pasted code in a session that was
 * really recorded cannot be seen here.
 */
export function copyFlag(events: SessionEvent[], match: CopyMatch | null): AuthenticityFlag | null {
  if (!match) return null;
  const measured = distinctive(events);
  const own = new Set(measured.map((e) => e.fingerprint));
  const shared = new Set(match.matched.filter((f) => own.has(f)));
  // Two checks on the same commits share every edit. Only equal run times point to the same recording.
  const sharedRuns = new Set(measured.filter((e) => e.type === "test_run" && shared.has(e.fingerprint)).map((e) => e.fingerprint));
  if (sharedRuns.size < 2 || shared.size < 3 || shared.size / own.size < 0.8) return null;
  return {
    code: "copied_session",
    reason: `${shared.size} of ${own.size} measured events are identical to ${match.samePerson ? "another of your sessions" : "an earlier session on Xskill"}, including exact test durations.`,
    eventRefs: measured.filter((e) => shared.has(e.fingerprint)).map((e) => e.eventId),
    confidence: "medium",
    uncertainty: "Shows that two records match, not which one is the original.",
    innocentExplanation: "Pair work on one computer, or the same recording added twice, looks like this.",
    nextStep: "A human reviewer looks at the listed events and any context you add.",
  };
}
