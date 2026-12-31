import { beforeAll, describe, expect, it } from "vitest";
import type { Actor } from "@/lib/auth/session";
import { rpc, serviceClient } from "@/lib/supabase/server";
import * as cards from "@/services/cards/service";
import { eventsForSession, getClaim, listCandidateSkills, submitContext } from "@/services/evidence/queries";
import * as access from "@/services/permissions/service";
import * as reviews from "@/services/reviews/service";
import * as sessions from "@/services/sessions/service";
import { verifyCard } from "@/services/verification/service";
import { signInActor } from "../../scripts/lib/actors";
import { asDatabaseOwner, employer, PASSWORD, person, processed, registerKey, signedCard } from "../helpers/world";

const tokenOf = (url: string) => new URL(url).searchParams.get("t");
beforeAll(registerKey);

describe("authentication", () => {
  it("signs in with the right password only", async () => {
    const a = await person("candidate");
    expect((await signInActor(a.email, PASSWORD)).roles).toEqual(["candidate"]);
    await expect(signInActor(a.email, "wrong-password")).rejects.toThrow(/invalid login/i);
  });
  it("ignores a privileged role requested at sign-up", async () => {
    const email = `sneaky-${Date.now()}@test.example`;
    const { error } = await serviceClient().auth.admin.createUser({ email, password: PASSWORD, email_confirm: true, user_metadata: { requested_role: "admin" } });
    expect(error).toBeNull();
    expect((await signInActor(email, PASSWORD)).roles).toEqual([]);
  });
  it("lets a person choose a role once, and never a privileged one", async () => {
    const email = `chooser-${Date.now()}@test.example`;
    const { data } = await serviceClient().auth.admin.createUser({ email, password: PASSWORD, email_confirm: true });
    const id = data.user!.id;
    await expect(rpc("choose_role", { p_actor: id, p_role: "reviewer" })).rejects.toMatchObject({ status: 403 });
    await rpc("choose_role", { p_actor: id, p_role: "candidate" });
    await expect(rpc("choose_role", { p_actor: id, p_role: "recruiter" })).rejects.toMatchObject({ status: 409 });
  });
});

describe("consent and processing", () => {
  it("collects nothing when consent is declined", async () => {
    const a = await person("candidate");
    await sessions.importSessions(a, "synthetic");
    const [s] = await sessions.listSessions(a);
    await sessions.declineConsent(a, s!.id);
    expect((await sessions.getSession(a, s!.id)).status).toBe("declined");
    expect(await eventsForSession(a, s!.id)).toEqual([]);
    const { count } = await serviceClient().from("session_events").select("id", { count: "exact", head: true }).eq("session_id", s!.id);
    expect(count).toBe(0);
  });
  it("stores only agreed event types, with no names or paths", async () => {
    const a = await person("candidate");
    await sessions.importSessions(a, "synthetic");
    const s = (await sessions.listSessions(a)).find((x) => x.external_ref === "demo-genuine")!;
    await sessions.processSession(a, s.id, "internship", ["test_run", "code_edit"]);
    const events = await eventsForSession(a, s.id);
    expect(new Set(events.map((e) => e.event_type))).toEqual(new Set(["test_run", "code_edit"]));
    expect(JSON.stringify(events)).not.toMatch(/Sample Person|\/home|\.ts"/);
  });
  it("database refuses events outside the stored consent", async () => {
    const a = await person("candidate");
    await sessions.importSessions(a, "synthetic");
    const [s] = await sessions.listSessions(a);
    await rpc("record_consent", { p_actor: a.id, p_session: s!.id, p_granted: true, p_purpose: "internship", p_types: ["test_run"], p_notice: "t" });
    const result = { run: { engine: "x", provider: "template", model: null, steps: [], startedAt: new Date(), finishedAt: new Date() }, stats: {}, claims: [],
      events: [{ eventId: "E", seq: 1, type: "idle", occurredAt: new Date(), data: {}, fingerprint: "f" }] };
    await expect(rpc("store_workflow_result", { p_actor: a.id, p_session: s!.id, p_result: result })).rejects.toMatchObject({ status: 403 });
  });
  it("cannot be repeated into duplicate claims or events", async () => {
    const a = await person("candidate");
    const first = await processed(a, "demo-genuine");
    const again = await processed(a, "demo-genuine");
    expect(again.claims).toHaveLength(first.claims.length);
    expect(await eventsForSession(a, again.sessionId)).toHaveLength(13);
  });
  it("lists only skills with evidence", async () => {
    const a = await person("candidate");
    expect(await listCandidateSkills(a)).toEqual([]);
    await processed(a, "demo-missing");
    expect((await listCandidateSkills(a)).map((s) => [s.slug, s.outcome])).toEqual([["api-debugging", "needs_context"], ["error-handling", "needs_context"]]);
  });
});

describe("approve, sign, verify", () => {
  it("signs an approved card that anyone with the link can verify", async () => {
    const a = await person("candidate");
    const { cardId } = await signedCard(a);
    const { url } = await cards.createShareLink(a, cardId, "CV", 30);
    const v = await verifyCard({ cardId, token: tokenOf(url), viewerId: null });
    expect(v).toMatchObject({ result: "valid", issuer: "Test Issuer", signature: { hashMatches: true, signatureMatches: true, keyTrusted: true } });
    const seen = JSON.stringify(v);
    for (const secret of ["Secret Name", a.email, a.id, a.handle]) expect(seen).not.toContain(secret);
  });
  it("cannot sign without approval, or approve what is not supported", async () => {
    const a = await person("candidate");
    const { claims } = await processed(a, "demo-genuine");
    const id = await cards.createCard(a, claims[0]!.id, null);
    await expect(cards.signVersion(a, id, 1)).rejects.toMatchObject({ status: 409 });
    for (const ref of ["demo-missing", "demo-suspicious"] as const) {
      const other = await processed(a, ref);
      const card = await cards.createCard(a, other.claims[0]!.id, null);
      await expect(cards.approveVersion(a, card, 1, true)).rejects.toThrow(/supported claim/);
    }
  });
  it("shows review pending and evidence incomplete, never valid, for unsigned cards", async () => {
    const a = await person("candidate");
    for (const [ref, expected] of [["demo-missing", "evidence_incomplete"], ["demo-suspicious", "review_pending"]] as const) {
      const card = await cards.createCard(a, (await processed(a, ref)).claims[0]!.id, null);
      expect((await verifyCard({ cardId: card, token: null, viewerId: a.id }))!.result).toBe(expected);
    }
  });
  it("answers the same for a private card and a card that does not exist", async () => {
    const a = await person("candidate");
    const { cardId } = await signedCard(a);
    expect(await verifyCard({ cardId, token: null, viewerId: null })).toBeNull();
    expect(await verifyCard({ cardId, token: "guess", viewerId: null })).toBeNull();
    expect(await verifyCard({ cardId: crypto.randomUUID(), token: null, viewerId: null })).toBeNull();
  });
  it("stops working through a revoked or expired link", async () => {
    const a = await person("candidate");
    const { cardId } = await signedCard(a);
    const [one, two] = [await cards.createShareLink(a, cardId, "one", null), await cards.createShareLink(a, cardId, "two", 1)];
    await cards.revokeShareLink(a, one.id);
    expect(await verifyCard({ cardId, token: tokenOf(one.url), viewerId: null })).toBeNull();
    expect((await verifyCard({ cardId, token: tokenOf(two.url), viewerId: null }))!.result).toBe("valid");
    await serviceClient().from("card_share_links").update({ expires_at: "2020-01-01" }).eq("id", two.id);
    expect(await verifyCard({ cardId, token: tokenOf(two.url), viewerId: null })).toBeNull();
  });
  it("keeps the record and reports revoked after revocation", async () => {
    const a = await person("candidate");
    const { cardId } = await signedCard(a);
    await cards.revokeCard(a, cardId, "Out of date");
    const v = await verifyCard({ cardId, token: null, viewerId: a.id });
    expect(v).toMatchObject({ result: "revoked", signature: { valid: true } });
    expect((await cards.getCard(a, cardId)).skill_card_versions[0]!.signature).toBeTruthy();
  });
});

describe("tampering", () => {
  it("signed versions cannot be changed or deleted, even with the service role", async () => {
    const a = await person("candidate");
    const { cardId } = await signedCard(a);
    const table = serviceClient().from("skill_card_versions");
    expect((await table.update({ content: {} }).eq("card_id", cardId)).error?.message).toMatch(/immutable/);
    expect((await serviceClient().from("skill_card_versions").delete().eq("card_id", cardId)).error?.message).toMatch(/cannot be deleted/);
  });
  it("a changed field is detected even when the database guard is switched off", async () => {
    const a = await person("candidate");
    const { cardId } = await signedCard(a);
    expect((await verifyCard({ cardId, token: null, viewerId: a.id }))!.result).toBe("valid");
    await asDatabaseOwner(async (db) => {
      await db.query("begin");
      await db.query("alter table public.skill_card_versions disable trigger guard_version");
      await db.query(`update public.skill_card_versions set payload = jsonb_set(payload, '{claim}', '"Is a principal engineer."') where card_id = $1`, [cardId]);
      await db.query("alter table public.skill_card_versions enable trigger guard_version");
      await db.query("commit");
    });
    expect(await verifyCard({ cardId, token: null, viewerId: a.id })).toMatchObject({ result: "invalid_signature", signature: { valid: false, hashMatches: false, signatureMatches: false } });
  });
  it("audit entries cannot be changed or deleted", async () => {
    expect((await serviceClient().from("audit_logs").delete().neq("action", "")).error?.message).toMatch(/append-only/);
  });
  it("registered public keys cannot be swapped", async () => {
    expect((await serviceClient().from("signing_public_keys").update({ public_key: "AAAA" }).neq("key_id", "")).error?.message).toMatch(/cannot be altered/);
  });
});

describe("employer access", () => {
  it("A sees granted fields, B sees none, and revoking A does not touch B", async () => {
    const a = await person("candidate");
    const { cardId } = await signedCard(a);
    const [A, B] = [await employer(), await employer()];
    const grantA = await access.grantAccess(a, { cardId, orgId: A.orgId, fields: ["full_name", "email"], expiresInDays: 30 });
    await access.grantAccess(a, { cardId, orgId: B.orgId, fields: [], expiresInDays: null });

    const seenByA = await access.getAuthorisedIdentity(A.actor.id, cardId);
    expect(Object.keys(seenByA!).sort()).toEqual(["email", "full_name"]);
    expect(seenByA!.email).toBe(a.email);
    expect(await access.getAuthorisedIdentity(B.actor.id, cardId)).toBeNull();
    for (const e of [A, B]) expect((await verifyCard({ cardId, token: null, viewerId: e.actor.id }))!.result).toBe("valid");
    expect((await access.listIdentityViews(a)).map((v) => v.fields)).toEqual([["full_name", "email"]]);

    await access.revokeGrant(a, grantA);
    expect(await access.getAuthorisedIdentity(A.actor.id, cardId)).toBeNull();
    expect(await verifyCard({ cardId, token: null, viewerId: A.actor.id })).toBeNull();
    expect((await verifyCard({ cardId, token: null, viewerId: B.actor.id }))!.result).toBe("valid");
    const shared = await access.listSharedCards(A.actor);
    expect(shared).toHaveLength(1);
    expect(shared[0]).toMatchObject({ card_id: null, handle: null, title: null });
  });
  it("ends at expiry", async () => {
    const a = await person("candidate");
    const { cardId } = await signedCard(a);
    const e = await employer();
    const id = await access.grantAccess(a, { cardId, orgId: e.orgId, fields: ["email"], expiresInDays: 1 });
    await serviceClient().from("employer_access_grants").update({ created_at: "2020-01-01", expires_at: "2020-01-02" }).eq("id", id);
    expect(await access.getAuthorisedIdentity(e.actor.id, cardId)).toBeNull();
  });
  it("search returns listed cards without identity, and requests need the candidate's yes", async () => {
    const a = await person("candidate");
    const { cardId } = await signedCard(a, true);
    const e = await employer();
    const hits = async (q: string, extra = {}) => (await access.searchCards(e.actor, { q, page: 1, ...extra })).hits.filter((h) => h.card_id === cardId);
    expect(await hits("retry")).toHaveLength(1);
    expect(await hits("", { category: "debugging", evidence: "test_run", state: "signed" })).toHaveLength(1);
    expect(await hits("", { category: "quality" })).toHaveLength(0);
    expect(await hits("100%")).toHaveLength(0);
    expect(JSON.stringify(await hits("retry"))).not.toContain(a.email);
    // The college name must not be searchable.
    await serviceClient().from("candidate_identities").update({ college: "Famous University" }).eq("user_id", a.id);
    expect(await hits("Famous")).toHaveLength(0);

    const req = await access.requestAccess(e.actor, { cardId, fields: ["full_name", "phone"], message: "We would like to talk." });
    expect(await access.getAuthorisedIdentity(e.actor.id, cardId)).toBeNull();
    await expect(access.respondToRequest(a, req, { approve: true, fields: ["college"], expiresInDays: 7 })).rejects.toMatchObject({ status: 422 });
    await access.respondToRequest(a, req, { approve: true, fields: ["full_name"], expiresInDays: 7 });
    expect(Object.keys((await access.getAuthorisedIdentity(e.actor.id, cardId))!)).toEqual(["full_name"]);
  });
  it("a listed card opens for confirmed employers only, and a revoked link stays closed", async () => {
    const a = await person("candidate");
    const { cardId } = await signedCard(a, true);
    const look = async (viewerId: string | null) => (await verifyCard({ cardId, token: null, viewerId }))?.result ?? null;
    expect(await look((await employer()).actor.id)).toBe("valid");
    expect(await look((await employer("pending")).actor.id)).toBeNull();
    expect(await look(null)).toBeNull();
    await cards.revokeCard(a, cardId, "No longer needed");
    await expect(rpc("create_share_link", { p_actor: a.id, p_card: cardId, p_link: crypto.randomUUID(), p_hash: "h".repeat(64), p_label: "Late", p_expires: null })).rejects.toMatchObject({ status: 409 });
  });
  it("the candidate still sees who opened an identity after the employer leaves", async () => {
    const a = await person("candidate");
    const { cardId } = await signedCard(a);
    const e = await employer();
    await access.grantAccess(a, { cardId, orgId: e.orgId, fields: ["email"], expiresInDays: 1 });
    await access.getAuthorisedIdentity(e.actor.id, cardId);
    await rpc("erase_account", { p_actor: e.actor.id });
    const [view] = await access.listIdentityViews(a);
    expect(view!.employer_organisations).toBeNull();
    expect(view!.org_name).toMatch(/^Org /);
  });
  it("unverified organisations cannot search or request", async () => {
    const e = await employer("pending");
    await expect(access.searchCards(e.actor, { q: "", page: 1 })).rejects.toMatchObject({ status: 403 });
  });
  it("candidate page shows only listed or shared cards", async () => {
    const a = await person("candidate");
    await signedCard(a);
    const e = await employer();
    await expect(access.getCandidateForEmployer(e.actor, a.handle)).rejects.toMatchObject({ status: 404 });
  });
});

describe("human review and appeals", () => {
  async function flagged() {
    const candidate = await person("candidate");
    const { claims } = await processed(candidate, "demo-suspicious");
    const cardId = await cards.createCard(candidate, claims[0]!.id, null);
    const [c] = await reviews.listCandidateCases(candidate);
    return { candidate, claimId: claims[0]!.id, cardId, caseId: c!.id };
  }
  const decide = (r: Actor, id: string, decision: reviews.DecisionRow["decision"], correctedText = "") =>
    reviews.recordDecision(r, id, { decision, reason: "Looked at every listed event.", correctedText, correctedTextMr: "" });

  it("reject, appeal to a different reviewer, correct, approve, sign", async () => {
    const { candidate, claimId, cardId, caseId } = await flagged();
    const [r1, r2] = [await person("reviewer"), await person("reviewer")];
    await expect(getClaim(r1, claimId)).rejects.toMatchObject({ status: 404 }); // not assigned yet
    await expect(decide(r1, caseId, "support")).rejects.toMatchObject({ status: 403 });
    await reviews.claimCase(r1, caseId);
    expect((await getClaim(r1, claimId)).authenticity_flags).toHaveLength(2);
    await expect(reviews.claimCase(r2, caseId)).rejects.toMatchObject({ status: 409 });
    await decide(r1, caseId, "reject");
    await expect(cards.approveVersion(candidate, cardId, 1, true)).rejects.toMatchObject({ status: 409 });

    await reviews.submitAppeal(candidate, caseId, "My test runner was in watch mode the whole time.");
    await expect(reviews.claimCase(r1, caseId)).rejects.toThrow(/did not decide the case before/);
    await reviews.claimCase(r2, caseId);
    await decide(r2, caseId, "correct", "Worked on a rounding error in a data import using a watch-mode test runner.");

    const final = await reviews.getCase(candidate, caseId);
    expect(final.reviewer_decisions.map((d) => d.decision)).toEqual(["reject", "correct"]); // both kept
    expect(final.appeals[0]!.status).toBe("overturned");
    await cards.approveVersion(candidate, cardId, 1, true);
    await cards.signVersion(candidate, cardId, 1);
    const v = await verifyCard({ cardId, token: null, viewerId: candidate.id });
    expect(v!.result).toBe("valid");
    expect(v!.card.signed!.payload).toMatchObject({ humanReviewed: true, claim: "Worked on a rounding error in a data import using a watch-mode test runner." });
  });
  it("a correction to a signed card becomes version 2 and leaves version 1 untouched", async () => {
    const a = await person("candidate");
    const { cardId } = await signedCard(a);
    const before = (await cards.getCard(a, cardId)).skill_card_versions[0]!;
    await cards.requestCorrection(a, cardId, "The wording is a little too broad.");
    expect((await verifyCard({ cardId, token: null, viewerId: a.id }))!.result).toBe("review_pending");
    const r = await person("reviewer");
    const c = (await reviews.listCandidateCases(a)).find((x) => x.kind === "correction")!;
    await reviews.claimCase(r, c.id);
    await decide(r, c.id, "correct", "Debugged a duplicate-order issue covered by test T17.");
    await cards.approveVersion(a, cardId, 2, true);
    await cards.signVersion(a, cardId, 2);
    const versions = (await cards.getCard(a, cardId)).skill_card_versions;
    expect(versions.map((v) => [v.version, v.status])).toEqual([[2, "signed"], [1, "signed"]]);
    expect(versions[1]).toEqual(before);
    const v = await verifyCard({ cardId, token: null, viewerId: a.id });
    expect(v!.card).toMatchObject({ signed: { version: 2 }, history: [{ version: 2 }, { version: 1 }] });
    expect(v!.result).toBe("valid");
  });
  it("missing evidence: context goes to a person, declining does not verify anything", async () => {
    const a = await person("candidate");
    const { claims } = await processed(a, "demo-missing");
    await submitContext(a, claims[0]!.id, null);
    expect(await getClaim(a, claims[0]!.id)).toMatchObject({ outcome: "needs_context", context_status: "declined" });
    await submitContext(a, claims[0]!.id, "The final run happened on the build server.");
    expect((await reviews.listCandidateCases(a))[0]).toMatchObject({ kind: "context", status: "open" });
  });
  it("a reviewer can ask for more and the case returns to the queue", async () => {
    const { candidate, claimId, caseId } = await flagged();
    const r = await person("reviewer");
    await reviews.claimCase(r, caseId);
    await decide(r, caseId, "request_context");
    await expect(decide(r, caseId, "support")).rejects.toMatchObject({ status: 409 });
    await submitContext(candidate, claimId, "Watch mode re-ran the tests on save.");
    await decide(r, caseId, "support");
    expect((await getClaim(candidate, claimId)).outcome).toBe("supported");
  });
});

describe("deletion", () => {
  it("erasing an account removes identity and evidence and revokes signed cards", async () => {
    const a = await person("candidate");
    const { cardId, sessionId } = await signedCard(a);
    const { url } = await cards.createShareLink(a, cardId, "CV", null);
    await rpc("erase_account", { p_actor: a.id });
    for (const [table, col, value] of [["candidate_identities", "user_id", a.id], ["profiles", "id", a.id], ["session_events", "session_id", sessionId]] as const) {
      const { count } = await serviceClient().from(table).select("*", { count: "exact", head: true }).eq(col, value);
      expect(count).toBe(0);
    }
    expect((await verifyCard({ cardId, token: tokenOf(url), viewerId: null }))!.result).toBe("revoked");
    await expect(signInActor(a.email, PASSWORD)).rejects.toThrow();
  });
  it("deleting a session keeps the signed card verifiable", async () => {
    const a = await person("candidate");
    const { cardId, sessionId } = await signedCard(a);
    await sessions.deleteSession(a, sessionId);
    expect((await verifyCard({ cardId, token: null, viewerId: a.id }))!.result).toBe("valid");
  });
});
