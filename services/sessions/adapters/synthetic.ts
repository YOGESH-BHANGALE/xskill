import { normaliseEvents } from "@/agents/normalise";
import { distinctive } from "@/agents/similarity";
import type { RawSessionEvent, SessionTask } from "@/agents/types";
import { notFound } from "@/lib/errors";
import { EVENT_TYPES } from "@/types/domain";
import type { SessionDescriptor, SessionSourceAdapter } from "./types";

type Step = [secondsAfterPrevious: number, type: string, data: Record<string, unknown>];

/**
 * Raw events deliberately carry things a careless source would send (a name, a
 * file path, a message), all invented, so that the normaliser has real work to do.
 */
function build(prefix: string, startedAt: string, steps: Step[]): RawSessionEvent[] {
  let at = Date.parse(startedAt);
  return steps.map(([gap, type, data], i) => {
    at += gap * 1000;
    return {
      id: `EVT-${prefix}-${String(i + 1).padStart(3, "0")}`,
      seq: i + 1,
      type,
      at: new Date(at).toISOString(),
      author: "Sample Person",
      workspacePath: "/home/sample/project",
      ...data,
    };
  });
}

interface Scenario extends SessionDescriptor {
  task: SessionTask;
  events: RawSessionEvent[];
  /** Exists at the source, but was recorded after the session ended. */
  later?: RawSessionEvent[];
}

const genuine = build("A", "2026-11-18T09:02:11Z", [
  [0, "session_marker", { marker: "start" }],
  [94, "error_observed", { errorCode: "DUPLICATE_ORDER", message: "order created twice for the same customer" }],
  [141, "debug_inspection", { inspection: "log" }],
  [203, "debug_inspection", { inspection: "query", message: "looked up orders by customer" }],
  [318, "code_edit", { target: "test", linesAdded: 24, linesRemoved: 0, file: "tests/orders.spec.ts" }],
  [37, "test_run", { testId: "T17", result: "fail", durationMs: 1284 }],
  [412, "code_edit", { target: "source", linesAdded: 19, linesRemoved: 6, file: "src/orders/create.ts" }],
  [660, "idle", { seconds: 540 }],
  [178, "code_edit", { target: "source", linesAdded: 4, linesRemoved: 3, file: "src/orders/create.ts" }],
  [29, "test_run", { testId: "T17", result: "pass", durationMs: 1337 }],
  [22, "command_run", { command: "lint", exitCode: 0 }],
  [71, "version_commit", { filesChanged: 2, message: "make order creation idempotent" }],
  [12, "session_marker", { marker: "end" }],
]);
// The source delivers one event twice. Harmless, and removed during normalisation.
genuine.splice(10, 0, { ...genuine[9]! });

const missing = build("B", "2026-11-20T13:40:05Z", [
  [0, "session_marker", { marker: "start" }],
  [120, "error_observed", { errorCode: "WEBHOOK_TIMEOUT" }],
  [188, "debug_inspection", { inspection: "trace" }],
  [54, "test_run", { testId: "T21", result: "fail", durationMs: 5021 }],
  [497, "code_edit", { target: "source", linesAdded: 31, linesRemoved: 8, file: "src/webhooks/handler.ts" }],
  [240, "code_edit", { target: "config", linesAdded: 2, linesRemoved: 1, file: "config/timeouts.json" }],
  [65, "version_commit", { filesChanged: 2 }],
  [9, "session_marker", { marker: "end" }],
]);

const missingLater: RawSessionEvent[] = [{ id: "EVT-B-009", seq: 9, type: "test_run", at: "2026-11-20T14:21:40.000Z", testId: "T21", result: "pass", durationMs: 1916, author: "Sample Person" }];

const cycle: Step[] = [
  [20, "code_edit", { target: "source", linesAdded: 2, linesRemoved: 2, file: "src/import/round.ts" }],
  [20, "test_run", { testId: "T33", result: "fail", durationMs: 812 }],
  [20, "code_edit", { target: "source", linesAdded: 3, linesRemoved: 1, file: "src/import/round.ts" }],
  [20, "test_run", { testId: "T33", result: "pass", durationMs: 640 }],
];
const suspicious = build("C", "2026-11-23T18:10:00Z", [
  [0, "session_marker", { marker: "start" }],
  ...cycle, ...cycle, ...cycle, ...cycle,
  [20, "session_marker", { marker: "end" }],
]);

// The record of case A handed in again a week later under new IDs.
const copied = genuine.map((e) => ({ ...e, id: e.id.replace("-A-", "-D-"), at: new Date(Date.parse(e.at) + 7 * 86_400_000 + 5_400_000).toISOString() }));

const scenario = (ref: string, title: string, taskSummary: string, task: SessionTask, events: RawSessionEvent[], later?: RawSessionEvent[]): Scenario => ({
  ref, title, taskSummary, task, events, later, startedAt: events[0]!.at, endedAt: events.at(-1)!.at,
});

export const SCENARIOS: Record<string, Scenario> = Object.fromEntries(
  [
    scenario("demo-genuine", "Duplicate orders on retry", "An order API created the same order twice when a request was retried.", { issueCode: "duplicate_order", targetTestId: "T17" }, genuine),
    scenario("demo-missing", "Webhook timeout", "A webhook endpoint timed out when a downstream service was slow.", { issueCode: "webhook_timeout", targetTestId: "T21" }, missing, missingLater),
    scenario("demo-suspicious", "Rounding error in import", "A data import rounded currency amounts incorrectly.", { issueCode: "import_rounding", targetTestId: "T33" }, suspicious),
    scenario("demo-copied", "Checkout order fix", "A checkout service stored an order twice after a retry.", { issueCode: "duplicate_order", targetTestId: "T17" }, copied),
  ].map((s) => [s.ref, s]),
);

function find(ref: string): Scenario {
  const s = SCENARIOS[ref];
  if (!s) throw notFound("Session not found at the source.");
  return s;
}

export const syntheticAdapter: SessionSourceAdapter = {
  id: "synthetic",
  connection: () => ({ state: "synthetic", detail: "Invented sessions for demonstrations. They do not show real work by a real person." }),
  listSessions: async () =>
    Object.values(SCENARIOS).map(({ ref, title, taskSummary, startedAt, endedAt }) => ({ ref, title, taskSummary, startedAt, endedAt })),
  getTask: async (ref) => find(ref).task,
  fetchEvents: async (ref, types) => {
    const wanted = new Set<string>(types);
    return find(ref).events.filter((e) => wanted.has(e.type)).map((e) => ({ ...e }));
  },
  fetchLater: async (ref, wanted) => (find(ref).later ?? []).filter((e) => e.type === wanted.type && e.testId === wanted.testId).map((e) => ({ ...e })),
  /** Every demo account gets the same sessions, so they are compared with each other and not across accounts. */
  findCopy: (ref, events) => {
    const own = new Set(distinctive(events).map((e) => e.fingerprint));
    const { startedAt } = find(ref);
    const earlier = Object.values(SCENARIOS).filter((s) => s.startedAt < startedAt);
    return earlier.map((s) => ({ samePerson: false, matched: normaliseEvents(s.events, EVENT_TYPES).events.map((e) => e.fingerprint).filter((f) => own.has(f)) }))
      .sort((a, b) => b.matched.length - a.matched.length)[0] ?? null;
  },
};
