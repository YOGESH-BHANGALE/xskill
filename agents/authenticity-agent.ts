import type { AuthenticityFlag, SessionEvent } from "./types";

type Check = (events: SessionEvent[]) => AuthenticityFlag | null;
const NEXT_STEP = "A human reviewer looks at the listed events and any context you add.";

/** The same block of actions, with identical measurements, three or more times in a row. */
const replayedBlock: Check = (events) => {
  const active = events.filter((e) => e.type !== "idle" && e.type !== "session_marker");
  for (let size = 2; size <= Math.floor(active.length / 3); size++) {
    for (let start = 0; start + size * 3 <= active.length; start++) {
      const same = (n: number) =>
        Array.from({ length: size }, (_, i) => active[start + i]!.fingerprint === active[start + n * size + i]?.fingerprint).every(Boolean);
      let repeats = 1;
      while (same(repeats)) repeats++;
      const distinct = new Set(active.slice(start, start + size).map((e) => e.fingerprint)).size;
      if (repeats >= 3 && distinct > 1) {
        return {
          code: "replayed_block",
          reason: `The same ${size} actions repeat ${repeats} times with identical measurements, including test durations.`,
          eventRefs: active.slice(start, start + size * repeats).map((e) => e.eventId),
          confidence: repeats >= 4 ? "high" : "medium",
          uncertainty: "Shows that the records are identical, not why they are.",
          innocentExplanation: "A watch mode, a retry script or a logging fault can record the same activity more than once.",
          nextStep: NEXT_STEP,
        };
      }
    }
  }
  return null;
};

/** People do not work to a metronome. Seven or more gaps that hardly vary are unusual. */
const uniformTiming: Check = (events) => {
  const active = events.filter((e) => e.type !== "idle" && e.type !== "session_marker");
  const gaps = active.slice(1).map((e, i) => Date.parse(e.occurredAt) - Date.parse(active[i]!.occurredAt));
  if (gaps.length < 7) return null;
  const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
  if (mean <= 0) return null;
  const deviation = Math.sqrt(gaps.reduce((a, g) => a + (g - mean) ** 2, 0) / gaps.length) / mean;
  if (deviation > 0.05) return null;
  return {
    code: "uniform_timing",
    reason: `Actions are spaced almost exactly ${Math.round(mean / 1000)} seconds apart for the whole session.`,
    eventRefs: active.map((e) => e.eventId),
    confidence: "medium",
    uncertainty: "Regular spacing is unusual for manual work but does not rule it out.",
    innocentExplanation: "The recording tool may batch events and stamp them at a fixed interval.",
    nextStep: NEXT_STEP,
  };
};

/** Sequence numbers say one order, clocks say another. */
const inconsistentOrder: Check = (events) => {
  const wrong = events.filter((e, i) => i > 0 && Date.parse(e.occurredAt) < Date.parse(events[i - 1]!.occurredAt));
  if (wrong.length === 0) return null;
  return {
    code: "inconsistent_order",
    reason: "Some events have a later sequence number but an earlier time.",
    eventRefs: wrong.map((e) => e.eventId),
    confidence: wrong.length > 2 ? "medium" : "low",
    uncertainty: "The true order of these events cannot be determined from the record.",
    innocentExplanation: "A clock correction or work across two machines can cause this.",
    nextStep: NEXT_STEP,
  };
};

/** Many edits that change nothing. */
const paddedActivity: Check = (events) => {
  const edits = events.filter((e) => e.type === "code_edit");
  const empty = edits.filter((e) => (e.data.linesAdded ?? 0) + (e.data.linesRemoved ?? 0) === 0);
  if (empty.length < 5 || empty.length / edits.length < 0.5) return null;
  return {
    code: "padded_activity",
    reason: `${empty.length} of ${edits.length} edits did not change any line.`,
    eventRefs: empty.map((e) => e.eventId),
    confidence: "low",
    uncertainty: "Empty edits add volume but do not contradict the rest of the session.",
    innocentExplanation: "Autosave and format-on-save produce edits with no changed lines.",
    nextStep: NEXT_STEP,
  };
};

const CHECKS: Check[] = [replayedBlock, uniformTiming, inconsistentOrder, paddedActivity];

/**
 * Authenticity Agent. Raises questions, never verdicts. A flag routes the claim
 * to a person and cannot reject it. Rules are deterministic so that every flag
 * can be explained and reproduced during an appeal.
 */
export function runAuthenticityAgent(events: SessionEvent[]): AuthenticityFlag[] {
  return CHECKS.map((check) => check(events)).filter((f) => f !== null);
}
