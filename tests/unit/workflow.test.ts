import { MemorySaver } from "@langchain/langgraph";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runEvaluation } from "@/agents/evaluation";
import { runInvestigator } from "@/agents/investigator";
import { normaliseEvents } from "@/agents/normalise";
import { copyFlag, distinctive } from "@/agents/similarity";
import { resumeWorkflow, runWorkflow, startWorkflow, type Answer } from "@/agents/workflow";
import { createProvider, GroqProvider, withDeadline, type JsonRequest, type TextProvider } from "@/services/ai/provider";
import { SCENARIOS, syntheticAdapter } from "@/services/sessions/adapters/synthetic";
import { EVENT_TYPES } from "@/types/domain";

const begin = async (ref: string) => {
  const saver = new MemorySaver();
  const s = SCENARIOS[ref]!;
  const first = await startWorkflow({ rawEvents: s.events, task: s.task, consentedTypes: EVENT_TYPES, provider: null }, saver, "t");
  return { s, first, answer: (a: Answer) => resumeWorkflow(a, { provider: null }, saver, "t") };
};
const scripted = (...answers: unknown[]) => {
  const requests: JsonRequest[] = [];
  const provider: TextProvider = { id: "groq", model: "test", generateJson: async (r) => { requests.push(r); return answers[Math.min(requests.length, answers.length) - 1]; } };
  return { provider, requests };
};

describe("the workflow pauses for people", () => {
  it("waits for the candidate's approval, then ends", async () => {
    const { first, answer } = await begin("demo-genuine");
    expect(first.waiting).toEqual({ kind: "candidate_approval" });
    expect((await answer({ kind: "approved" })).waiting).toBeNull();
  });
  it("asks for one item, and checks again by itself when it arrives", async () => {
    const { s, first, answer } = await begin("demo-missing");
    expect(first.waiting).toMatchObject({ kind: "missing_item", wanted: { type: "test_run", testId: "T21" } });
    const next = await answer({ kind: "evidence", ...normaliseEvents([...s.events, ...s.later!], EVENT_TYPES) });
    expect(next.result.claims[0]).toMatchObject({ outcome: "supported", missingItem: null });
    expect(next.waiting).toEqual({ kind: "candidate_approval" });
  });
  it("stays unsupported when the source has nothing new, or the candidate declines", async () => {
    const { s, answer } = await begin("demo-missing");
    const same = await answer({ kind: "evidence", ...normaliseEvents(s.events, EVENT_TYPES) });
    expect(same.waiting?.kind).toBe("missing_item");
    const declined = await answer({ kind: "declined" });
    expect(declined.waiting).toBeNull();
    expect(declined.result.claims[0]!.outcome).toBe("needs_context");
  });
  it("sends an explanation to a reviewer, never straight to approval", async () => {
    const { answer } = await begin("demo-missing");
    expect((await answer({ kind: "explained" })).waiting).toEqual({ kind: "human_review" });
  });
  it("waits for a reviewer on an unusual pattern, and can go back to the candidate", async () => {
    const { first, answer } = await begin("demo-suspicious");
    expect(first.waiting).toEqual({ kind: "human_review" });
    expect((await answer({ kind: "decision", decision: "request_context" })).waiting).toMatchObject({ kind: "missing_item", wanted: null });
    expect((await answer({ kind: "explained" })).waiting).toEqual({ kind: "human_review" });
    expect((await answer({ kind: "decision", decision: "support" })).waiting).toEqual({ kind: "candidate_approval" });
  });
  it("ends when a reviewer rejects", async () => {
    const { answer } = await begin("demo-suspicious");
    expect((await answer({ kind: "decision", decision: "reject" })).waiting).toBeNull();
  });
});

describe("copied sessions", () => {
  const events = (ref: string) => normaliseEvents(SCENARIOS[ref]!.events, EVENT_TYPES).events;
  it("flags the later copy and leaves the original alone", async () => {
    const outcome = async (ref: string) => {
      const s = SCENARIOS[ref]!;
      const { claims } = await runWorkflow({ rawEvents: s.events, task: s.task, consentedTypes: EVENT_TYPES, provider: null, findCopy: async (e) => syntheticAdapter.findCopy!(ref, e) });
      return [claims[0]!.outcome, claims[0]!.flags.map((f) => f.code)];
    };
    expect(await outcome("demo-genuine")).toEqual(["supported", []]);
    expect(await outcome("demo-copied")).toEqual(["flagged", ["copied_session"]]);
  });
  it("needs three matching measurements and most of the session", () => {
    const e = events("demo-genuine");
    const marks = distinctive(e).map((x) => x.fingerprint);
    expect(copyFlag(e, null)).toBeNull();
    expect(copyFlag(e, { matched: marks.slice(0, 2), samePerson: false })).toBeNull();
    expect(copyFlag(e, { matched: marks.slice(0, 3), samePerson: false })).toBeNull(); // 3 of 5
    const edits = distinctive(e).filter((x) => x.type === "code_edit").map((x) => x.fingerprint);
    const many = Array.from({ length: 8 }, (_, i) => ({ ...e.find((x) => x.type === "code_edit")!, eventId: `N${i}`, fingerprint: `n${i}` }));
    // Two checks on the same commits: every edit equal, no run time equal.
    expect(copyFlag([...e.filter((x) => x.type === "test_run"), ...many], { matched: [...edits, ...many.map((x) => x.fingerprint)], samePerson: true })).toBeNull();
    expect(copyFlag(e, { matched: marks, samePerson: true })?.reason).toMatch(/another of your sessions/);
  });
});

describe("the investigator", () => {
  const input = async (ref: string) => {
    const s = SCENARIOS[ref]!;
    const { events } = normaliseEvents(s.events, EVENT_TYPES);
    const { runEvidenceAgent } = await import("@/agents/evidence-agent");
    return { task: s.task, events, candidate: runEvidenceAgent(events, s.task).candidates[0]!, flags: [] };
  };
  const look = (action: string) => ({ action, finding: "", questionEn: "", questionMr: "" });
  const finish = { action: "finish", finding: "Test T21 failed in EVT-B-004 and two edits followed.", questionEn: "Did you run test T21 again after your last edit?", questionMr: "शेवटच्या बदलानंतर तुम्ही T21 ही चाचणी पुन्हा चालवली का?" };

  it("lets the model choose what to look at, and feeds back real results", async () => {
    const { provider, requests } = scripted(look("test_history"), look("edits"), finish);
    const r = await runInvestigator({ ...(await input("demo-missing")), provider });
    expect(r).toMatchObject({ source: "ai", looked: ["test_history", "edits"], finding: finish.finding, question: { en: finish.questionEn } });
    expect(requests[1]!.user).toContain("EVT-B-004");
    expect(requests).toHaveLength(3);
  });
  it("sends no names, paths or messages", async () => {
    const { provider, requests } = scripted(look("observations"), look("timing"), finish);
    await runInvestigator({ ...(await input("demo-genuine")), provider });
    expect(JSON.stringify(requests)).not.toMatch(/Sample Person|\/home|src\/|same customer/);
  });
  it.each([
    ["an invented event", { finding: "The pass is in EVT-B-099." }, "finding"],
    ["an accusation", { finding: "This record looks fake to me overall." }, "finding"],
    ["praise", { finding: "The candidate is an expert at this work." }, "finding"],
    ["an invented test in the question", { questionEn: "Can you share the result of T77?" }, "question"],
    ["a link in the question", { questionEn: "Please upload it at https://example.com now." }, "question"],
  ])("refuses %s", async (_, change, field) => {
    const { provider } = scripted({ ...finish, ...change });
    expect((await runInvestigator({ ...(await input("demo-missing")), provider }))[field as "finding" | "question"]).toBeNull();
  });
  it("stops when the model repeats itself, fails or answers nonsense", async () => {
    const i = await input("demo-missing");
    const loop = scripted(look("edits"));
    expect(await runInvestigator({ ...i, provider: loop.provider })).toMatchObject({ source: "rules", question: null });
    expect(loop.requests).toHaveLength(2);
    expect((await runInvestigator({ ...i, provider: scripted("no").provider })).source).toBe("rules");
    expect((await runInvestigator({ ...i, provider: { id: "groq", model: "x", generateJson: () => Promise.reject(new Error("down")) } })).note).toBe("AI provider unavailable");
  });
  it("cannot turn a missing result into a supported claim", async () => {
    const s = SCENARIOS["demo-missing"]!;
    const { provider } = scripted({ ...finish, outcome: "supported" });
    const { claims } = await runWorkflow({ rawEvents: s.events, task: s.task, consentedTypes: EVENT_TYPES, provider });
    expect(claims[0]!.outcome).toBe("needs_context");
  });
});

describe("Groq", () => {
  let server: Server, url: string;
  const seen: { auth?: string; body: { model: string; response_format: { json_schema: { strict: boolean } } } }[] = [];
  let busy = 0;
  let refuse: string | null = null;
  beforeAll(async () => {
    server = createServer((req, res) => {
      let text = "";
      req.on("data", (d) => (text += d)).on("end", () => {
        seen.push({ auth: req.headers.authorization, body: JSON.parse(text) });
        if (busy-- > 0) return void res.writeHead(429, { "retry-after": "1" }).end("{}");
        if (refuse) {
          const code = refuse;
          if (code === "json_validate_failed") refuse = null;
          return void res.writeHead(400).end(JSON.stringify({ error: { code, message: "private text", failed_generation: "private text" } }));
        }
        res.setHeader("content-type", "application/json");
        res.end(JSON.stringify({ choices: [{ message: { content: '{"ok":true}' } }] }));
      });
    });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterAll(() => void server.close());
  it("sends a strict schema and waits once when the free limit is reached", async () => {
    busy = 1;
    const p = new GroqProvider("openai/gpt-oss-120b", "test-key", url);
    expect(await p.generateJson({ system: "s", user: "u", schema: {} })).toEqual({ ok: true });
    expect(seen).toHaveLength(2);
    expect(seen[0]).toMatchObject({ auth: "Bearer test-key", body: { model: "openai/gpt-oss-120b", response_format: { json_schema: { strict: true } } } });
  });
  it("asks once more when Groq rejects its own answer, and reports other errors without their text", async () => {
    seen.length = 0;
    const p = new GroqProvider("openai/gpt-oss-120b", "test-key", url);
    refuse = "json_validate_failed";
    expect(await p.generateJson({ system: "s", user: "u", schema: { title: "shape" } })).toEqual({ ok: true });
    expect(seen.map((r) => (r.body.response_format as { type?: string }).type)).toEqual(["json_schema", "json_object"]);
    refuse = "invalid_api_key";
    await expect(p.generateJson({ system: "s", user: "u", schema: {} })).rejects.toThrow(/^AI provider returned 400 \(invalid_api_key\)$/);
    expect(seen).toHaveLength(3);
    refuse = null;
  });
  it("gives up when the time for a run is used", async () => {
    const slow = withDeadline({ id: "groq", model: "x", generateJson: () => new Promise(() => {}) }, 30);
    await expect(slow.generateJson({ system: "", user: "", schema: {} })).rejects.toThrow(/too long/);
    await expect(slow.generateJson({ system: "", user: "", schema: {} })).rejects.toThrow(/used up/);
  });
  it("is picked automatically once a key exists", () => {
    expect(createProvider("auto", null, {})).toBeNull();
    expect(createProvider("auto", null, { groqKey: "k" })).toMatchObject({ id: "groq", model: "openai/gpt-oss-120b" });
  });
});

describe("accuracy test", () => {
  it("publishes these numbers, including the misses", async () => {
    const { logic, streams } = await runEvaluation();
    const wrong = (e: typeof logic) => e.results.filter((r) => !r.correct).map((r) => `${r.name}: ${r.got}`);
    expect(wrong(logic)).toEqual(["Coherent fake: supported"]);
    expect(wrong(streams)).toEqual(["Pasted code: supported", "Coherent fake log: supported"]);
    expect([logic.falseFlags, streams.falseFlags, logic.timeOnlyCorrect]).toEqual([0, 0, 4]);
  });
});
