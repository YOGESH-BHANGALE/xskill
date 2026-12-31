import { describe, expect, it, vi } from "vitest";
import { runAuthenticityAgent } from "@/agents/authenticity-agent";
import { runEvidenceAgent } from "@/agents/evidence-agent";
import { normaliseEvents } from "@/agents/normalise";
import { rejectReason, runSkillAgent } from "@/agents/skill-agent";
import type { RawSessionEvent } from "@/agents/types";
import { templateFor } from "@/agents/vocabulary";
import { runWorkflow } from "@/agents/workflow";
import type { TextProvider } from "@/services/ai/provider";
import { buildContent, buildPayload } from "@/services/cards/content";
import { ringsAdapter } from "@/services/sessions/adapters/rings";
import { SCENARIOS, syntheticAdapter } from "@/services/sessions/adapters/synthetic";
import { EVENT_TYPES } from "@/types/domain";

const raw = (over: Partial<RawSessionEvent>): RawSessionEvent => ({ id: "E1", seq: 1, type: "test_run", at: "2026-01-01T00:00:00Z", testId: "T1", result: "pass", ...over });
const run = (ref: string, types: readonly (typeof EVENT_TYPES)[number][] = EVENT_TYPES, provider: TextProvider | null = null) =>
  runWorkflow({ rawEvents: SCENARIOS[ref]!.events, task: SCENARIOS[ref]!.task, consentedTypes: types, provider });
const A = () => normaliseEvents(SCENARIOS["demo-genuine"]!.events, EVENT_TYPES).events;
const taskA = SCENARIOS["demo-genuine"]!.task;

describe("normalisation", () => {
  it("strips names, paths, messages and unknown fields", () => {
    const { events, stats } = normaliseEvents([raw({ author: "Real Name", path: "/home/real/x.ts", message: "secret", sourceCode: "let a" })], EVENT_TYPES);
    expect(events[0]!.data).toEqual({ testId: "T1", result: "pass" });
    expect(JSON.stringify(events)).not.toMatch(/Real Name|home|secret|let a/);
    expect(stats.fieldsRemoved).toEqual(["author", "message", "path", "sourceCode"]);
  });
  it("does not let free text through an allowed field", () => {
    expect(normaliseEvents([raw({ testId: "see /home/name" })], EVENT_TYPES).stats).toMatchObject({ kept: 0, unrecognised: 1 });
  });
  it("removes repeated deliveries and keeps the first", () => {
    const { events, stats } = normaliseEvents([raw({}), raw({ result: "fail" }), raw({ id: "E2", seq: 2 })], EVENT_TYPES);
    expect(events.map((e) => [e.eventId, e.data.result])).toEqual([["E1", "pass"], ["E2", "pass"]]);
    expect(stats.duplicatesRemoved).toBe(1);
  });
  it("restores sequence order and keeps source IDs", () => {
    expect(normaliseEvents([raw({ id: "E9", seq: 9 }), raw({ id: "E3", seq: 3 })], EVENT_TYPES).events.map((e) => e.eventId)).toEqual(["E3", "E9"]);
  });
  it("drops everything outside consent, and everything when nothing is agreed", () => {
    expect(normaliseEvents([raw({}), raw({ id: "E2", type: "idle", seconds: 5 })], ["test_run"]).stats).toMatchObject({ kept: 1, outsideConsent: 1 });
    expect(normaliseEvents(SCENARIOS["demo-genuine"]!.events, []).events).toEqual([]);
  });
  it("counts unknown event types instead of guessing", () => {
    expect(normaliseEvents([raw({ type: "keystroke" })], EVENT_TYPES).stats.unrecognised).toBe(1);
  });
});

describe("evidence to claim mapping", () => {
  it("links the failure, the edits and the pass, in order", () => {
    const [primary] = runEvidenceAgent(A(), taskA).candidates;
    expect(primary!.evidence).toEqual([
      { eventId: "EVT-A-002", role: "supporting" },
      { eventId: "EVT-A-006", role: "failing_test" },
      { eventId: "EVT-A-007", role: "edit" },
      { eventId: "EVT-A-009", role: "edit" },
      { eventId: "EVT-A-010", role: "passing_test" },
    ]);
  });
  it("only ever refers to events it was given", () => {
    for (const s of Object.values(SCENARIOS)) {
      const { events } = normaliseEvents(s.events, EVENT_TYPES);
      const ids = new Set(events.map((e) => e.eventId));
      for (const c of runEvidenceAgent(events, s.task).candidates) for (const e of c.evidence) expect(ids.has(e.eventId)).toBe(true);
    }
  });
  it("never uses idle time as evidence", () => {
    const idle = new Set(A().filter((e) => e.type === "idle").map((e) => e.eventId));
    expect(idle.size).toBe(1);
    for (const c of runEvidenceAgent(A(), taskA).candidates) expect(c.evidence.some((e) => idle.has(e.eventId))).toBe(false);
  });
  it("does not count a pass that was followed by a failure", () => {
    const { events } = normaliseEvents([
      raw({ id: "1", seq: 1, result: "fail" }), raw({ id: "2", seq: 2, type: "code_edit", target: "source" }), raw({ id: "3", seq: 3 }), raw({ id: "4", seq: 4, result: "fail" }),
    ], EVENT_TYPES);
    expect(runEvidenceAgent(events, { issueCode: "duplicate_order", targetTestId: "T1" }).candidates[0]!.missing.join()).toMatch(/result of test T1/);
  });
});

describe("the three outcomes", () => {
  it("Case A, genuine work: supported", async () => {
    const r = await run("demo-genuine");
    expect(r.claims.map((c) => [c.title, c.outcome])).toEqual([
      ["API Debugging and Retry Handling", "supported"], ["Regression Testing", "supported"], ["Problem Solving", "supported"],
    ]);
    expect(r.claims[0]).toMatchObject({ claimText: "Demonstrated the ability to debug a duplicate-order issue and validate retry handling.", missingItem: null, flags: [] });
    expect(r.claims[0]!.checks.every((c) => c.passed)).toBe(true);
    expect(r.stats).toMatchObject({ received: 14, kept: 13, duplicatesRemoved: 1 });
  });
  it("Case B, missing result: needs context, claim narrowed, smallest item requested", async () => {
    const [claim, ...rest] = (await run("demo-missing")).claims;
    expect(rest).toEqual([]);
    expect(claim).toMatchObject({ outcome: "needs_context", missingItem: "The result of test T21 after edit EVT-B-006" });
    expect(claim!.claimText).toMatch(/does not show whether the issue was resolved/);
    expect(claim!.claimText).not.toBe(claim!.draftedText);
    expect(claim!.checks.filter((c) => !c.passed).map((c) => c.id)).toEqual(["passing_run", "match"]);
  });
  it("Case A becomes needs context when only its passing run is removed", async () => {
    const s = SCENARIOS["demo-genuine"]!;
    const r = await runWorkflow({ rawEvents: s.events.filter((e) => e.result !== "pass"), task: s.task, consentedTypes: EVENT_TYPES, provider: null });
    expect(r.claims.map((c) => c.outcome)).toEqual(["needs_context"]);
  });
  it("Case C, repeated pattern: flagged for a person, never rejected", async () => {
    const r = await run("demo-suspicious");
    expect(r.claims).toHaveLength(1);
    expect(r.claims[0]!.outcome).toBe("flagged");
    expect(r.claims[0]!.flags.map((f) => f.code)).toEqual(["replayed_block", "uniform_timing"]);
    for (const f of r.claims[0]!.flags) {
      expect(f.eventRefs.length).toBeGreaterThan(0);
      for (const text of [f.reason, f.uncertainty, f.innocentExplanation, f.nextStep]) expect(text.length).toBeGreaterThan(20);
    }
  });
  it("needs context when the candidate withholds test results", async () => {
    const r = await run("demo-genuine", ["code_edit"]);
    expect(r.events.every((e) => e.type === "code_edit")).toBe(true);
    expect(r.claims[0]!.outcome).toBe("needs_context");
  });
  it("is deterministic without an AI provider", async () => {
    const strip = (r: Awaited<ReturnType<typeof run>>) => ({ claims: r.claims, events: r.events });
    expect(strip(await run("demo-genuine"))).toEqual(strip(await run("demo-genuine")));
  });
});

describe("authenticity checks", () => {
  it("does not flag ordinary work", () => expect(runAuthenticityAgent(A())).toEqual([]));
  it("flags clocks that contradict the sequence", () => {
    const events = A();
    events[8] = { ...events[8]!, occurredAt: "2026-11-18T08:00:00.000Z" };
    expect(runAuthenticityAgent(events).map((f) => f.code)).toContain("inconsistent_order");
  });
  it("flags sessions padded with empty edits", () => {
    const { events } = normaliseEvents(Array.from({ length: 6 }, (_, i) => raw({ id: `E${i}`, seq: i, type: "code_edit", target: "source", at: new Date(Date.UTC(2026, 0, 1, 0, i * i)).toISOString() })), EVENT_TYPES);
    expect(runAuthenticityAgent(events).map((f) => f.code)).toEqual(["padded_activity"]);
  });
});

describe("AI wording is constrained", () => {
  const good = {
    claim: "Debugged duplicate order creation and validated the retry handling.",
    summaryEn: "Fixed an API that created an order twice. Test T17 failed first and passed after the edit.",
  };
  const provider = (out: unknown): TextProvider => ({ id: "ollama", model: "m", generateJson: vi.fn(async () => out) });
  const candidate = runEvidenceAgent(A(), taskA).candidates[0]!;
  const template = templateFor(taskA, candidate);

  it("accepts wording that stays within the evidence", async () => {
    expect(rejectReason(good, A(), template)).toBeNull();
    expect(await runSkillAgent(taskA, candidate, A(), provider(good))).toMatchObject({ source: "ai", text: { claim: good.claim, summaryMr: template.summaryMr } });
    // Two answers that the live model gave on 31 December 2026.
    const live = templateFor(taskA, { ...candidate, key: "investigation" });
    expect(rejectReason({ claim: "Inspected the running system before changing code, then resolved the issue covered by test T17.", summaryEn: "The runtime state was inspected several times before the first code edit. Test T17 failed before the edit and passed after the changes." }, A(), live)).toBeNull();
  });
  it.each([
    ["an invented test", { summaryEn: "Test T17 failed and test T99 passed after the edit." }, "unknown_reference"],
    ["an invented number", { summaryEn: "Reduced duplicate orders by 40 percent after test T17 passed." }, "unknown_reference"],
    ["another script", { summaryEn: "चाचणी ९९ यशस्वी झाली आणि API दुरुस्त झाली." }, "wrong_language"],
    ["exaggeration", { claim: "Is an expert in debugging duplicate order issues." }, "overclaim"],
    ["an invented achievement", { claim: "Fixed a critical security hole in a banking payment system and led the team." }, "unknown_word"],
    ["markup", { summaryEn: "Fixed the API. <img src=x> Test T17 passed." }, "unexpected_markup"],
  ])("refuses %s", (_, change, reason) => expect(rejectReason({ ...good, ...change }, A(), template)).toBe(reason));
  it("falls back when the provider fails or returns the wrong shape", async () => {
    const failing: TextProvider = { id: "ollama", model: "m", generateJson: async () => { throw new Error("down"); } };
    expect(await runSkillAgent(taskA, candidate, A(), failing)).toMatchObject({ source: "template", text: template });
    expect((await runSkillAgent(taskA, candidate, A(), provider({ claim: 1 }))).source).toBe("template");
  });
  it("cannot change the outcome, checks or evidence", async () => {
    const [plain, worded] = [await run("demo-missing"), await run("demo-missing", EVENT_TYPES, provider({ ...good, outcome: "supported" }))];
    expect(worded.claims).toEqual(plain.claims);
    const a = await run("demo-genuine", EVENT_TYPES, provider(good));
    expect(a.claims.map((c) => [c.outcome, c.evidence])).toEqual((await run("demo-genuine")).claims.map((c) => [c.outcome, c.evidence]));
    expect(a.run.provider).toBe("ollama");
  });
});

describe("session sources", () => {
  it("the synthetic adapter hands over consented types only", async () => {
    expect(new Set((await syntheticAdapter.fetchEvents("demo-genuine", ["test_run"], "candidate")).map((e) => e.type))).toEqual(new Set(["test_run"]));
    expect(await syntheticAdapter.fetchEvents("demo-genuine", [], "candidate")).toEqual([]);
  });
  it("the Rings adapter says it is not connected and never returns data", async () => {
    expect(ringsAdapter.connection().state).toBe("not_connected");
    await expect(ringsAdapter.listSessions("x")).rejects.toMatchObject({ code: "source_not_connected" });
    await expect(ringsAdapter.fetchEvents("x", ["test_run"], "candidate")).rejects.toMatchObject({ code: "source_not_connected" });
  });
});

describe("card content", () => {
  const claim = {
    title: "T", skill_slugs: ["testing"], claim_text: "c", summary_en: "e", summary_mr: "म", outcome: "supported" as const, human_reviewed: false, checks: [], limitations: ["l"],
    claim_evidence_links: [{ role: "edit" as const, session_events: { external_event_id: "E1", seq: 1, event_type: "code_edit" as const, occurred_at: "2026-01-01T00:00:00+00:00", data: { target: "source", linesAdded: 4 } as object } }],
  };
  const base = { cardId: "c", version: 1, subjectRef: "sub_1", issuer: "I", synthetic: true, issuedAt: new Date(0), expiresAt: null, keyId: "k" };
  it("contains references and results, not event details", () => {
    expect(buildContent(claim).evidence).toEqual([{ eventId: "E1", seq: 1, type: "code_edit", role: "edit", occurredAt: "2026-01-01T00:00:00.000Z" }]);
  });
  it("refuses to build a payload for anything but a supported claim", () => {
    expect(buildPayload({ ...base, content: buildContent(claim) }).outcome).toBe("supported");
    for (const outcome of ["needs_context", "flagged", "rejected"] as const) expect(() => buildPayload({ ...base, content: { ...buildContent(claim), outcome } })).toThrow();
  });
});
