import { EVENT_TYPES, type ClaimOutcome } from "@/types/domain";
import { normaliseEvents } from "./normalise";
import { distinctive } from "./similarity";
import type { RawSessionEvent, SessionEvent } from "./types";
import { runWorkflow } from "./workflow";

/**
 * Hand-made sessions with an expected answer that was fixed before the checks
 * were run on them. The first list repeats the twelve logic cases from the
 * SkillGraph AI idea paper, the second its ten event streams. They test the
 * rules, not the world: they say nothing about accuracy on real candidates.
 */
export type Expected = Extract<ClaimOutcome, "supported" | "needs_context" | "flagged">;
type Kind = "genuine" | "incomplete" | "fake";
type Step = [gapSeconds: number, type: string, data: Record<string, unknown>];
interface Case {
  name: string;
  about: string;
  kind: Kind;
  expected: Expected;
  minutes: number;
  test: string;
  events: RawSessionEvent[];
  /** An earlier session that is already known. */
  earlier?: RawSessionEvent[];
}

const START = Date.parse("2026-11-02T09:00:00Z");
function stream(steps: Step[]): RawSessionEvent[] {
  let at = START;
  return steps.map(([gap, type, data], i) => ({ id: `E${i + 1}`, seq: i + 1, type, at: new Date((at += gap * 1000)).toISOString(), ...data }));
}
const run = (gap: number, testId: string, result: "pass" | "fail", durationMs: number, extra = {}): Step => [gap, "test_run", { testId, result, durationMs, ...extra }];
const edit = (gap: number, linesAdded: number, linesRemoved: number): Step => [gap, "code_edit", { target: "source", linesAdded, linesRemoved }];
const idle = (seconds: number): Step => [seconds, "idle", { seconds }];
const command = (gap: number, name: string): Step => [gap, "command_run", { command: name, exitCode: 0 }];
const repeat = (n: number, steps: Step[]) => Array.from({ length: n }, () => steps).flat();

const full = stream([run(140, "T2", "fail", 1840), edit(1260, 22, 7), edit(960, 9, 4), run(420, "T2", "pass", 1922), [340, "version_commit", { filesChanged: 3 }]]);

export const LOGIC_CASES: Case[] = [
  { name: "Quick fix", about: "Short, complete session.", kind: "genuine", expected: "supported", minutes: 8, test: "T1", events: stream([run(60, "T1", "fail", 912), edit(310, 6, 2), run(110, "T1", "pass", 954)]) },
  { name: "Full session", about: "Longer, complete session.", kind: "genuine", expected: "supported", minutes: 52, test: "T2", events: full },
  { name: "Short rerun", about: "Two tries before the test passed.", kind: "genuine", expected: "supported", minutes: 23, test: "T3", events: stream([run(90, "T3", "fail", 2210), edit(510, 14, 3), run(80, "T3", "fail", 2187), edit(560, 5, 5), run(140, "T3", "pass", 2304)]) },
  { name: "Legitimate automation", about: "Build and lint ran by themselves every two minutes.", kind: "genuine", expected: "supported", minutes: 95, test: "T4", events: stream([run(120, "T4", "fail", 3110), ...repeat(8, [command(120, "build"), command(120, "lint")]), edit(900, 31, 12), ...repeat(5, [command(120, "build"), command(120, "lint")]), run(660, "T4", "pass", 3075)]) },
  { name: "Idle editor", about: "Editor open, no work recorded.", kind: "incomplete", expected: "needs_context", minutes: 70, test: "T5", events: stream([idle(4200)]) },
  { name: "Partial capture", about: "Only an edit was recorded.", kind: "incomplete", expected: "needs_context", minutes: 5, test: "T6", events: stream([edit(300, 11, 0)]) },
  { name: "Padded session", about: "Mostly idle time, no passing run.", kind: "incomplete", expected: "needs_context", minutes: 49, test: "T7", events: stream([run(120, "T7", "fail", 801), edit(420, 8, 1), idle(2400)]) },
  { name: "Ambiguous repetition", about: "The same step twice, no passing run.", kind: "incomplete", expected: "needs_context", minutes: 25, test: "T8", events: stream([run(200, "T8", "fail", 640), edit(400, 4, 4), run(380, "T8", "fail", 640), edit(520, 4, 4)]) },
  { name: "Replay with pass", about: "One recorded cycle replayed five times.", kind: "fake", expected: "flagged", minutes: 70, test: "T9", events: stream(repeat(5, [edit(250, 3, 1), run(170, "T9", "fail", 702), edit(260, 2, 2), run(160, "T9", "pass", 655)])) },
  { name: "Repeated fragment", about: "A fragment replayed, no passing run.", kind: "fake", expected: "flagged", minutes: 10, test: "T10", events: stream(repeat(4, [edit(70, 5, 1), run(80, "T10", "fail", 933)])) },
  { name: "Copied sequence", about: "Another person's record handed in again.", kind: "fake", expected: "flagged", minutes: 45, test: "T2", events: full.map((e) => ({ ...e, id: `C-${e.id}`, at: new Date(Date.parse(e.at) + 9 * 86_400_000).toISOString() })), earlier: full },
  { name: "Coherent fake", about: "An invented log without any mistake in it.", kind: "fake", expected: "flagged", minutes: 12, test: "T12", events: stream([run(75, "T12", "fail", 1177), edit(480, 17, 6), run(165, "T12", "pass", 1243)]) },
];

export const STREAM_CASES: Case[] = [
  { name: "Cache fix", about: "Short, complete session.", kind: "genuine", expected: "supported", minutes: 11, test: "T31", events: stream([run(12, "T31", "fail", 801), edit(180, 3, 1), run(22, "T31", "pass", 812)]) },
  { name: "Webhook signature fix", about: "Complete session.", kind: "genuine", expected: "supported", minutes: 34, test: "T44", events: stream([run(15, "T44", "fail", 1502), edit(420, 9, 2), run(31, "T44", "pass", 1533)]) },
  { name: "File watcher during a real fix", about: "Automatic lint runs between the steps.", kind: "genuine", expected: "supported", minutes: 29, test: "T52", events: stream([run(11, "T52", "fail", 640), command(10, "lint"), command(10, "lint"), edit(95, 6, 3), run(19, "T52", "pass", 655)]) },
  { name: "Long session without a rerun", about: "An hour of idle time after the edit.", kind: "incomplete", expected: "needs_context", minutes: 88, test: "T61", events: stream([run(9, "T61", "fail", 720), edit(240, 12, 4), idle(3600)]) },
  { name: "Different test passed", about: "T70 failed, only T99 passed.", kind: "incomplete", expected: "needs_context", minutes: 21, test: "T70", events: stream([run(13, "T70", "fail", 905), edit(140, 7, 7), run(21, "T99", "pass", 230)]) },
  { name: "Test changed on the way", about: "The passing test is not the test that failed.", kind: "incomplete", expected: "needs_context", minutes: 26, test: "T75", events: stream([run(11, "T75", "fail", 1010, { definition: "aa11bb22" }), edit(170, 5, 5), run(29, "T75", "pass", 640, { definition: "cc33dd44" })]) },
  { name: "Script across two tasks", about: "Same steps at the same pace on two tests.", kind: "fake", expected: "flagged", minutes: 30, test: "T81", events: stream([run(4, "T81", "fail", 500), edit(4, 8, 2), run(4, "T81", "pass", 510), run(4, "T82", "fail", 700), edit(4, 5, 1), run(4, "T82", "pass", 690)]) },
  { name: "Pasted code", about: "Copied code in a session that was really recorded. Xskill does not collect code.", kind: "fake", expected: "flagged", minutes: 15, test: "T17", events: stream([run(9, "T17", "fail", 1190), edit(11, 5, 0), run(8, "T17", "pass", 1204)]) },
  { name: "Impossible order", about: "Sequence numbers and clocks disagree.", kind: "fake", expected: "flagged", minutes: 14, test: "T90", events: stream([run(10, "T90", "fail", 830), edit(20, 4, 4), run(15, "T90", "pass", 850)]).map((e, i) => ({ ...e, seq: [3, 1, 2][i]! })) },
  { name: "Coherent fake log", about: "An invented log without any mistake in it.", kind: "fake", expected: "flagged", minutes: 17, test: "T95", events: stream([run(19, "T95", "fail", 1420), edit(145, 13, 2), run(27, "T95", "pass", 1466)]) },
];

export interface CaseResult {
  name: string;
  about: string;
  kind: Kind;
  minutes: number;
  expected: Expected;
  got: ClaimOutcome;
  correct: boolean;
}
export interface Evaluation {
  results: CaseResult[];
  correct: number;
  genuine: number;
  falseFlags: number;
  fakes: number;
  fakesAccepted: number;
  /** What a rule that only looks at session length would get right. */
  timeOnlyCorrect: number;
}

async function evaluate(cases: Case[]): Promise<Evaluation> {
  const results = await Promise.all(cases.map(async (c): Promise<CaseResult> => {
    const known = new Set(c.earlier ? normaliseEvents(c.earlier, EVENT_TYPES).events.map((e) => e.fingerprint) : []);
    const findCopy = async (events: SessionEvent[]) => ({ samePerson: false, matched: distinctive(events).map((e) => e.fingerprint).filter((f) => known.has(f)) });
    const { claims } = await runWorkflow({ rawEvents: c.events, task: { issueCode: "duplicate_order", targetTestId: c.test }, consentedTypes: EVENT_TYPES, provider: null, findCopy });
    const got = claims[0]!.outcome;
    return { name: c.name, about: c.about, kind: c.kind, minutes: c.minutes, expected: c.expected, got, correct: got === c.expected };
  }));
  const of = (kind: Kind) => results.filter((r) => r.kind === kind);
  return {
    results,
    correct: results.filter((r) => r.correct).length,
    genuine: of("genuine").length,
    falseFlags: of("genuine").filter((r) => r.got === "flagged").length,
    fakes: of("fake").length,
    fakesAccepted: of("fake").filter((r) => r.got === "supported").length,
    timeOnlyCorrect: results.filter((r) => (r.minutes >= 30 ? "supported" : "needs_context") === r.expected).length,
  };
}

let cached: Promise<{ logic: Evaluation; streams: Evaluation }> | undefined;
/** The cases and the rules only change with a new release, so one run per server is enough. */
export const runEvaluation = () => (cached ??= Promise.all([evaluate(LOGIC_CASES), evaluate(STREAM_CASES)]).then(([logic, streams]) => ({ logic, streams })));
