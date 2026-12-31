import { createClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";
import type { Actor } from "@/lib/auth/session";
import { env } from "@/lib/env";
import { rpc, serviceClient } from "@/lib/supabase/server";
import { listAudit, runAdminAction } from "@/services/admin/service";
import * as cards from "@/services/cards/service";
import { getOrganisation, grantAccess, listIncomingRequests, openableCards } from "@/services/permissions/service";
import { deleteSession, getSession } from "@/services/sessions/service";
import { employer, person, registerKey, signedCard } from "../helpers/world";

/**
 * Talks to the REST API directly with real user tokens, skipping the app. This
 * is what an attacker with the public anon key and their own account can do.
 */
let owner: Actor;
let stranger: Actor;
let card: Awaited<ReturnType<typeof signedCard>>;
beforeAll(async () => {
  await registerKey();
  [owner, stranger] = await Promise.all([person("candidate"), person("candidate")]);
  card = await signedCard(owner);
});

const TABLES = [
  "profiles", "candidate_identities", "user_roles", "employer_members", "candidate_sessions", "session_consents", "session_events", "workflow_runs", "skill_claims",
  "claim_evidence_links", "authenticity_flags", "claim_contexts", "skill_cards", "skill_card_versions", "card_share_links", "access_requests", "employer_access_grants",
  "identity_access_events", "review_cases", "reviewer_decisions", "appeals", "notifications", "audit_logs", "verification_events", "system_settings", "connected_accounts", "rejected_work",
];

describe("row level security", () => {
  it("is enabled on every table", async () => {
    const { asDatabaseOwner } = await import("../helpers/world");
    const open = await asDatabaseOwner((db) => db.query("select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity"));
    expect(open.rows).toEqual([]);
  });
  it.each(TABLES)("anonymous visitors cannot read %s", async (table) => {
    const anon = createClient(env().NEXT_PUBLIC_SUPABASE_URL, env().NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } });
    const { data, error } = await anon.from(table).select("*").limit(5);
    expect(error?.code).toBe("42501");
    expect(data).toBeNull();
  });
  it.each(["candidate_sessions", "session_consents", "skill_claims", "skill_cards", "skill_card_versions", "session_events", "claim_evidence_links", "workflow_runs", "notifications"])(
    "another candidate sees nothing of the owner's %s", async (table) => {
      expect((await owner.db.from(table).select("*")).data!.length).toBeGreaterThan(0);
      expect((await stranger.db.from(table).select("*")).data).toEqual([]);
    });
  it("people see only their own identity record, and administrators see none but their own", async () => {
    const [admin, e, r] = await Promise.all([person("admin"), employer(), person("reviewer")]);
    for (const who of [stranger, admin, e.actor, r]) {
      const { data } = await who.db.from("candidate_identities").select("user_id");
      expect(data).toEqual([{ user_id: who.id }]);
    }
  });
  it("an employer with a grant sees the card and its signed version, not sessions, claims or identity", async () => {
    const e = await employer();
    expect((await e.actor.db.from("skill_cards").select("id").eq("id", card.cardId)).data).toEqual([]);
    await grantAccess(owner, { cardId: card.cardId, orgId: e.orgId, fields: ["full_name"], expiresInDays: null });
    expect((await e.actor.db.from("skill_cards").select("id").eq("id", card.cardId)).data).toHaveLength(1);
    expect((await e.actor.db.from("skill_card_versions").select("status").eq("card_id", card.cardId)).data).toEqual([{ status: "signed" }]);
    for (const t of ["candidate_sessions", "session_events", "skill_claims", "card_share_links"]) expect((await e.actor.db.from(t).select("*")).data).toEqual([]);
    expect((await e.actor.db.from("candidate_identities").select("*").eq("user_id", owner.id)).data).toEqual([]);
  });
});

describe("direct writes", () => {
  it.each([
    ["user_roles", () => ({ user_id: stranger.id, role: "admin" })],
    ["skill_claims", () => ({ candidate_id: stranger.id, title: "x", outcome: "supported" })],
    ["skill_card_versions", () => ({ card_id: card.cardId, version: 9, content: {} })],
    ["signing_public_keys", () => ({ key_id: "evil", public_key: "x", issuer_name: "x" })],
    ["employer_access_grants", () => ({ candidate_id: owner.id, card_id: card.cardId })],
    ["audit_logs", () => ({ action: "x", entity_type: "x" })],
  ])("cannot insert into %s", async (table, row) => {
    expect((await stranger.db.from(table).insert(row() as Record<string, unknown>)).error?.code).toBe("42501");
  });
  it("cannot update or delete even one's own rows", async () => {
    expect((await owner.db.from("skill_claims").update({ outcome: "supported" }).eq("candidate_id", owner.id)).error?.code).toBe("42501");
    expect((await owner.db.from("skill_cards").delete().eq("id", card.cardId)).error?.code).toBe("42501");
  });
  it.each([
    ["get_authorised_identity", { p_actor: "", p_card: "" }],
    ["admin_set_role", { p_actor: "", p_user: "", p_role: "admin", p_grant: true }],
    ["store_signature", {}],
    ["erase_account", { p_actor: "" }],
  ])("cannot call %s", async (fn, args) => {
    const filled = Object.fromEntries(Object.entries(args).map(([k, v]) => [k, v === "" ? stranger.id : v]));
    const { error } = await stranger.db.rpc(fn, filled);
    expect(["42501", "PGRST202"]).toContain(error?.code);
  });
});

describe("another person's IDs (IDOR)", () => {
  it("are treated as not found by every candidate operation", async () => {
    const attempts = [
      getSession(stranger, card.sessionId), deleteSession(stranger, card.sessionId), cards.getCard(stranger, card.cardId), cards.revokeCard(stranger, card.cardId, ""),
      cards.approveVersion(stranger, card.cardId, 1, true), cards.createShareLink(stranger, card.cardId, "x", null), cards.requestCorrection(stranger, card.cardId, "let me change this"),
      grantAccess(stranger, { cardId: card.cardId, orgId: crypto.randomUUID(), fields: [], expiresInDays: null }), cards.createCard(stranger, card.claimId, null),
    ];
    for (const r of await Promise.allSettled(attempts)) expect(r).toMatchObject({ status: "rejected", reason: { status: 404 } });
    await expect(cards.setListing(stranger, card.cardId, true)).rejects.toMatchObject({ status: 409 });
    expect((await cards.getCard(owner, card.cardId)).status).toBe("signed");
  });
});

describe("administration", () => {
  it("needs the role in the database, whatever the caller claims", async () => {
    const fake = { ...stranger, roles: ["admin" as const] };
    await expect(runAdminAction(fake, { action: "set_role", userId: stranger.id, role: "admin", grant: true })).rejects.toMatchObject({ status: 403 });
  });
  it("suspending a person removes their role-based access", async () => {
    const [admin, r] = await Promise.all([person("admin"), person("reviewer")]);
    await runAdminAction(admin, { action: "set_user_status", userId: r.id, status: "suspended" });
    expect((await r.db.from("review_cases").select("id")).data).toEqual([]);
    await expect(runAdminAction(admin, { action: "set_user_status", userId: admin.id, status: "suspended" })).rejects.toMatchObject({ status: 409 });
  });
  it("a suspended organisation can see that it is suspended, and nothing else", async () => {
    const [admin, e] = await Promise.all([person("admin"), employer()]);
    await cards.setListing(owner, card.cardId, true);
    expect((await openableCards(e.actor, [card.cardId])).get(card.cardId)?.title).toBeTruthy();
    await runAdminAction(admin, { action: "set_org_status", orgId: e.orgId, status: "suspended" });
    expect(await getOrganisation(e.actor)).toMatchObject({ id: e.orgId, status: "suspended" });
    expect((await openableCards(e.actor, [card.cardId])).size).toBe(0);
    expect((await e.actor.db.from("employer_access_grants").select("id")).data).toEqual([]);
    await expect(rpc("save_organisation", { p_actor: e.actor.id, p_name: "New name", p_website: "", p_industry: "", p_description: "" })).rejects.toMatchObject({ status: 403 });
    await cards.setListing(owner, card.cardId, false);
  });
  it("a recruiter can open a card in the workspace only when it is listed or shared", async () => {
    const e = await employer();
    expect((await openableCards(e.actor, [card.cardId])).size).toBe(0);
    await grantAccess(owner, { cardId: card.cardId, orgId: e.orgId, fields: [], expiresInDays: null });
    expect((await openableCards(e.actor, [card.cardId])).size).toBe(1);
    expect((await openableCards(stranger, [card.cardId])).size).toBe(0);
  });
  it("the audit log answers an unusable search or a far page with nothing", async () => {
    const admin = await person("admin");
    expect(await listAudit(admin, "12345", 1)).toEqual({ list: [], total: 0 });
    expect(await listAudit(admin, "", 500)).toEqual({ list: [], total: 0 });
    expect((await listAudit(admin, "card signed", 1)).list[0]?.action).toBe("card.signed");
  });
  it("cannot enable a source that has no connection", async () => {
    await expect(runAdminAction(await person("admin"), { action: "set_source", sourceId: "rings", enabled: true })).rejects.toMatchObject({ status: 409 });
  });
  it("writes an audit entry for each change", async () => {
    const admin = await person("admin");
    await runAdminAction(admin, { action: "set_role", userId: stranger.id, role: "reviewer", grant: true });
    await runAdminAction(admin, { action: "set_role", userId: stranger.id, role: "reviewer", grant: false });
    const { data } = await admin.db.from("audit_logs").select("action").eq("actor_id", admin.id).order("created_at");
    expect(data!.map((d) => d.action)).toEqual(["role.granted", "role.removed"]);
  });
});

describe("rate limit", () => {
  it("allows the limit and then refuses", async () => {
    const hit = () => rpc<boolean>("consume_rate_limit", { p_bucket: `t:${owner.id}`, p_limit: 3, p_window_seconds: 3600 });
    expect([await hit(), await hit(), await hit(), await hit()]).toEqual([true, true, true, false]);
  });
});

it("candidates can read requests made to them only", async () => {
  expect(await listIncomingRequests(stranger)).toEqual([]);
  expect((await serviceClient().from("access_requests").select("id").eq("candidate_id", stranger.id)).data).toEqual([]);
});
