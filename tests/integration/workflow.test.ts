import { beforeAll, describe, expect, it } from "vitest";
import { serviceClient } from "@/lib/supabase/server";
import * as cards from "@/services/cards/service";
import { claimsForSession, eventsForSession, pausedOn, submitContext } from "@/services/evidence/queries";
import * as reviews from "@/services/reviews/service";
import { deleteSession, fetchMissingItem, getSession } from "@/services/sessions/service";
import { rpc } from "@/lib/supabase/server";
import { EVENT_TYPES } from "@/types/domain";
import { asDatabaseOwner, person, processed, registerKey } from "../helpers/world";

beforeAll(registerKey);

describe("a paused agent run in the database", () => {
  it("fetches the one missing result, checks again and leads to a signed card", async () => {
    const a = await person("candidate");
    const { sessionId, claims } = await processed(a, "demo-missing");
    expect(await pausedOn(a, sessionId)).toEqual({ waiting_for: "missing_item", wanted: { type: "test_run", testId: "T21" } });
    expect(await fetchMissingItem(a, claims[0]!.id)).toEqual({ outcome: "supported" });
    const now = await claimsForSession(a, sessionId);
    const main = now.find((c) => c.title === "API Debugging and Error Handling")!;
    expect(main.outcome).toBe("supported");
    expect(await eventsForSession(a, sessionId)).toHaveLength(9);
    expect((await pausedOn(a, sessionId))!.waiting_for).toBe("candidate_approval");
    const cardId = await cards.createCard(a, main.id, null);
    await cards.approveVersion(a, cardId, 1, true);
    await cards.signVersion(a, cardId, 1);
    expect((await pausedOn(a, sessionId))!.waiting_for).toBeNull();
    await expect(fetchMissingItem(a, main.id)).rejects.toMatchObject({ status: 409 });
  });
  it("adds only the wanted item when the candidate had held back its type", async () => {
    const a = await person("candidate");
    const { importSessions, listSessions, processSession } = await import("@/services/sessions/service");
    await importSessions(a, "synthetic");
    const s = (await listSessions(a)).find((x) => x.external_ref === "demo-genuine")!;
    await processSession(a, s.id, "internship", ["code_edit"]);
    const [claim] = await claimsForSession(a, s.id);
    await fetchMissingItem(a, claim!.id);
    expect(new Set((await eventsForSession(a, s.id)).map((e) => e.event_type))).toEqual(new Set(["code_edit", "test_run"]));
    expect((await getSession(a, s.id)).consented_event_types.sort()).toEqual(["code_edit", "test_run"]);
  });
  it("cannot be used by someone else, or after the candidate explained instead", async () => {
    const [a, b] = [await person("candidate"), await person("candidate")];
    const { sessionId, claims } = await processed(a, "demo-missing");
    await expect(fetchMissingItem(b, claims[0]!.id)).rejects.toMatchObject({ status: 404 });
    expect(await pausedOn(b, sessionId)).toBeNull();
    await submitContext(a, claims[0]!.id, "The test ran on another computer.");
    expect((await pausedOn(a, sessionId))!.waiting_for).toBe("human_review");
    await expect(fetchMissingItem(a, claims[0]!.id)).rejects.toMatchObject({ status: 409 });
  });
  it("follows the reviewer's decisions", async () => {
    const [a, r] = [await person("candidate"), await person("reviewer")];
    const { sessionId, claims } = await processed(a, "demo-suspicious");
    const [c] = await reviews.listCandidateCases(a);
    await reviews.claimCase(r, c!.id);
    const decide = (decision: "support" | "request_context") => reviews.recordDecision(r, c!.id, { decision, reason: "Looked at every listed event.", correctedText: "", correctedTextMr: "" });
    expect((await pausedOn(a, sessionId))!.waiting_for).toBe("human_review");
    await decide("request_context");
    expect(await pausedOn(a, sessionId)).toEqual({ waiting_for: "missing_item", wanted: null });
    await submitContext(a, claims[0]!.id, "My test runner was in watch mode.");
    expect((await pausedOn(a, sessionId))!.waiting_for).toBe("human_review");
    await decide("support");
    expect((await pausedOn(a, sessionId))!.waiting_for).toBe("candidate_approval");
  });
  it("keeps the saved state away from browsers, free of private values, and deletes it with the session", async () => {
    const a = await person("candidate");
    const { sessionId } = await processed(a, "demo-genuine");
    expect((await a.db.from("workflow_threads").select("state").eq("session_id", sessionId)).error).toBeTruthy();
    expect((await a.db.rpc("find_similar_session", { p_session: sessionId, p_fingerprints: [] })).error).toBeTruthy();
    const read = () => serviceClient().from("workflow_threads").select("state, revision").eq("session_id", sessionId);
    const { state, revision } = (await read()).data![0]!;
    const plain = Buffer.from((state as { checkpoint: string[] }).checkpoint[1]!, "base64").toString();
    expect(plain).toContain("EVT-A-010");
    expect(plain).not.toMatch(/Sample Person|\/home\/|src\/orders|same customer/);
    await expect(rpc("save_workflow_thread", { p_session: sessionId, p_waiting: null, p_wanted: null, p_state: {}, p_revision: revision + 1 })).rejects.toMatchObject({ status: 409 });
    await deleteSession(a, sessionId);
    expect((await read()).data).toEqual([]);
  });
});

describe("a second run", () => {
  const event = (id: string, seq: number, result: string) => ({ eventId: id, seq, type: "test_run", occurredAt: "2026-01-01T00:00:00Z", data: { testId: "T1", result }, fingerprint: `${id}-${result}` });
  const claim = (id: string) => ({ title: "One claim", skillSlugs: ["api-debugging"], draftedText: "d", claimText: "c", summaryEn: "e", summaryMr: "m", outcome: "supported", checks: [], limitations: [], missingItem: null, flags: [], evidence: [{ eventId: id, role: "passing_test", result: "accepted" }] });
  const store = async (a: Awaited<ReturnType<typeof person>>, session: string, events: unknown[], claims: unknown[]) => {
    await rpc("record_consent", { p_actor: a.id, p_session: session, p_granted: true, p_purpose: "internship", p_types: ["test_run"], p_notice: "t" });
    const now = new Date().toISOString();
    await rpc("store_workflow_result", { p_actor: a.id, p_session: session, p_result: { run: { engine: "x", provider: "template", model: null, steps: [], startedAt: now, finishedAt: now }, stats: {}, events, claims } });
  };
  it("replaces events the source reports differently, but never under a card", async () => {
    const a = await person("candidate");
    const { importSessions, listSessions } = await import("@/services/sessions/service");
    await importSessions(a, "synthetic");
    const session = (await listSessions(a))[0]!.id;
    await store(a, session, [event("X1", 1, "fail"), event("X2", 2, "fail")], [claim("X1")]);
    await store(a, session, [event("X1", 1, "pass")], [claim("X1")]);
    expect((await eventsForSession(a, session)).map((e) => [e.external_event_id, e.data.result])).toEqual([["X1", "pass"]]);
    const [current] = await claimsForSession(a, session);
    await cards.createCard(a, current!.id, null);
    await expect(store(a, session, [event("X1", 1, "fail")], [])).rejects.toMatchObject({ status: 409 });
    expect((await eventsForSession(a, session))[0]!.data.result).toBe("pass");
    await rpc("fail_session", { p_actor: a.id, p_session: session });
    expect((await getSession(a, session)).status).toBe("processed"); // the earlier result is still there
  });
  it("keeps the evidence a decided review was based on", async () => {
    const [a, r] = [await person("candidate"), await person("reviewer")];
    const { sessionId, claims } = await processed(a, "demo-suspicious");
    const [c] = await reviews.listCandidateCases(a);
    await reviews.claimCase(r, c!.id);
    await reviews.recordDecision(r, c!.id, { decision: "reject", reason: "Looked at every listed event.", correctedText: "", correctedTextMr: "" });
    // A new run cannot replace the rejection, not even after deleting and adding the work again.
    const { importSessions, listSessions, processSession } = await import("@/services/sessions/service");
    const again = (id: string) => processSession(a, id, "internship", ["code_edit"]);
    await expect(again(sessionId)).rejects.toMatchObject({ status: 409 });
    const other = await person("candidate");
    await processed(other, "demo-suspicious"); // someone else's session is not affected
    const { data } = await serviceClient().from("claim_evidence_links").select("event_id").eq("claim_id", claims[0]!.id);
    expect(data).toHaveLength(claims[0]!.claim_evidence_links.length);
    await deleteSession(a, sessionId);
    await importSessions(a, "synthetic");
    await expect(again((await listSessions(a)).find((s) => s.external_ref === "demo-suspicious")!.id)).rejects.toMatchObject({ status: 409 });
  });
  it("is possible again once an appeal overturns the rejection, but not while a reviewer has the case", async () => {
    const [a, r, second] = [await person("candidate"), await person("reviewer"), await person("reviewer")];
    const { sessionId } = await processed(a, "demo-suspicious");
    const [c] = await reviews.listCandidateCases(a);
    const { processSession } = await import("@/services/sessions/service");
    const again = () => processSession(a, sessionId, "internship", [...EVENT_TYPES]);
    const decide = (who: typeof r, decision: "reject" | "support") => reviews.recordDecision(who, c!.id, { decision, reason: "Looked at every listed event.", correctedText: "", correctedTextMr: "" });
    await reviews.claimCase(r, c!.id);
    await expect(again()).rejects.toMatchObject({ status: 409 });
    await decide(r, "reject");
    await rpc("submit_appeal", { p_actor: a.id, p_case: c!.id, p_reason: "Please look at the order of events again." });
    await reviews.claimCase(second, c!.id);
    await decide(second, "support");
    await again();
    expect((await getSession(a, sessionId)).status).toBe("processed");
  });
  it("can be started again when a run was cut off", async () => {
    const a = await person("candidate");
    const { sessionId } = await processed(a, "demo-genuine");
    const consent = (granted: boolean) => rpc("record_consent", { p_actor: a.id, p_session: sessionId, p_granted: granted, p_purpose: granted ? "internship" : null, p_types: granted ? ["test_run"] : [], p_notice: "t" });
    await consent(true);
    await expect(consent(true)).rejects.toMatchObject({ status: 409 });
    await asDatabaseOwner(async (db) => {
      await db.query("alter table public.candidate_sessions disable trigger touch");
      await db.query("update public.candidate_sessions set updated_at = now() - interval '2 minutes' where id = $1", [sessionId]);
      await db.query("alter table public.candidate_sessions enable trigger touch");
    });
    await consent(false);
    expect((await getSession(a, sessionId)).status).toBe("processed");
  });
});

describe("people who leave", () => {
  it("frees the cases of a reviewer who loses the role or is suspended", async () => {
    const admin = await person("admin");
    for (const leave of [
      (id: string) => rpc("admin_set_role", { p_actor: admin.id, p_user: id, p_role: "reviewer", p_grant: false }),
      (id: string) => rpc("admin_set_user_status", { p_actor: admin.id, p_user: id, p_status: "suspended" }),
    ]) {
      const [a, r, next] = [await person("candidate"), await person("reviewer"), await person("reviewer")];
      await processed(a, "demo-suspicious");
      const [c] = await reviews.listCandidateCases(a);
      await reviews.claimCase(r, c!.id);
      await expect(reviews.claimCase(next, c!.id)).rejects.toMatchObject({ status: 409 });
      await leave(r.id);
      await reviews.claimCase(next, c!.id);
    }
  });
});

describe("copied sessions", () => {
  it("finds an earlier real session by its measurements, in one direction only", async () => {
    const [a, b] = [await person("candidate"), await person("candidate")];
    const marks = ["one", "two", "three"].map((m) => `${a.id}-${m}`);
    const add = async (who: string, demo = false) => {
      const s = await serviceClient().from("candidate_sessions").insert({ candidate_id: who, source_id: "github", external_ref: crypto.randomUUID(), title: "t", task_summary: "t", started_at: "2026-01-01", ended_at: "2026-01-02", is_demo: demo }).select("id").single();
      const e = await serviceClient().from("session_events").insert(marks.map((fingerprint, i) => ({ session_id: s.data!.id, external_event_id: `E${i}`, seq: i, event_type: "test_run", occurred_at: "2026-01-01", fingerprint })));
      expect(e.error).toBeNull();
      expect((await serviceClient().from("session_consents").insert({ session_id: s.data!.id, candidate_id: who, granted: true, purpose: "internship", event_types: ["test_run"], notice_version: "t" })).error).toBeNull();
      return s.data!.id as string;
    };
    const find = (id: string) => rpc<{ same_person: boolean; matched: string[] }[]>("find_similar_session", { p_session: id, p_fingerprints: marks });
    const first = await add(a.id);
    const second = await add(b.id);
    expect(await find(first)).toEqual([]);
    // Reading the first session again must not turn it into the copy.
    await serviceClient().from("session_events").update({ created_at: new Date(Date.now() + 60_000).toISOString() }).eq("session_id", first);
    const [hit] = await find(second);
    expect(hit!.same_person).toBe(false);
    expect([...hit!.matched].sort()).toEqual([...marks].sort());
    expect(await find(await add(b.id, true))).toEqual([]);
  });
});
