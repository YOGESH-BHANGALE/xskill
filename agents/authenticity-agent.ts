import type { AuthenticityFlag, SessionEvent } from "./types";

/** Builds and linters often run by themselves. They support no claim, so their rhythm says nothing. */
const byHand = (events: SessionEvent[]) => events.filter((e) => e.type !== "idle" && e.type !== "session_marker" && e.type !== "command_run");

type Check = (events: SessionEvent[]) => AuthenticityFlag | null;
const NEXT_STEP = "A human reviewer looks at the listed events and any context you add.";

/** The same block of actions, with identical measurements, three or more times in a row. */
const replayedBlock: Check = (events) => {
  const active = byHand(events);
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
  const active = byHand(events);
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

/** The same steps at the same pace on different tests, one straight after the other. */
const repeatedAcrossTasks: Check = (events) => {
  const blocks: SessionEvent[][] = [];
  let block: SessionEvent[] = [];
  for (const e of byHand(events)) {
    block.push(e);
    if (e.type === "test_run" && e.data.result === "pass") {
      blocks.push(block);
      block = [];
    }
  }
  const shape = (b: SessionEvent[]) => b.map((e, i) => [e.type, e.data.result ?? e.data.target ?? "", i === 0 ? 0 : Math.round((Date.parse(e.occurredAt) - Date.parse(b[i - 1]!.occurredAt)) / 1000)].join(":")).join(" ");
  const test = (b: SessionEvent[]) => b.at(-1)!.data.testId;
  const run = blocks.filter((b, i) => b.length >= 3 && blocks.some((o, j) => j !== i && test(o) !== test(b) && shape(o) === shape(b)));
  if (run.length < 2) return null;
  return {
    code: "repeated_across_tasks",
    reason: `The same steps, with the same seconds between them, appear for ${new Set(run.map(test)).size} different tests.`,
    eventRefs: run.flat().map((e) => e.eventId),
    confidence: "medium",
    uncertainty: "Shows an identical pace, not what caused it.",
    innocentExplanation: "A script that runs several checks in turn can record this.",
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

const CHECKS: Check[] = [replayedBlock, uniformTiming, repeatedAcrossTasks, inconsistentOrder, paddedActivity];

/**
 * Authenticity Agent. Raises questions, never verdicts. A flag routes the claim
 * to a person and cannot reject it. Rules are deterministic so that every flag
 * can be explained and reproduced during an appeal.
 */
export function runAuthenticityAgent(events: SessionEvent[]): AuthenticityFlag[] {
  return CHECKS.map((check) => check(events)).filter((f) => f !== null);
}
