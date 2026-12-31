import "server-only";
import type { Actor } from "@/lib/auth/session";
import { notFound, rows } from "@/lib/errors";
import { rpc } from "@/lib/supabase/server";
import { daysFromNow } from "@/services/cards/service";
import type { EventType, IdentityField, SharedIdentity } from "@/types/domain";

export interface OrgRow {
  id: string;
  name: string;
  website: string | null;
  industry: string | null;
  description: string | null;
  status: "pending" | "verified" | "suspended";
  is_demo: boolean;
}
export interface GrantRow {
  id: string;
  org_id: string;
  card_id: string;
  identity_fields: IdentityField[];
  expires_at: string | null;
  revoked_at: string | null;
  created_at: string;
  employer_organisations: Pick<OrgRow, "name" | "status" | "is_demo"> | null;
  skill_cards: { title: string } | null;
}
export interface RequestRow {
  id: string;
  card_id: string;
  fields: IdentityField[];
  message: string;
  status: "pending" | "approved" | "declined";
  responded_at: string | null;
  created_at: string;
  employer_organisations: Pick<OrgRow, "name" | "status" | "is_demo"> | null;
  skill_cards: { title: string; status: "draft" | "signed" | "revoked" } | null;
}

export const isLive = (g: Pick<GrantRow, "revoked_at" | "expires_at">, now = Date.now()) => !g.revoked_at && (!g.expires_at || Date.parse(g.expires_at) > now);

// ---- candidate side
export const listGrants = (actor: Actor) =>
  rows<GrantRow[]>(actor.db.from("employer_access_grants").select("*, employer_organisations(name, status, is_demo), skill_cards(title)").eq("candidate_id", actor.id).order("created_at", { ascending: false }).limit(200));
export const listIncomingRequests = (actor: Actor) =>
  rows<RequestRow[]>(actor.db.from("access_requests").select("*, employer_organisations(name, status, is_demo), skill_cards(title, status)").eq("candidate_id", actor.id).order("created_at", { ascending: false }).limit(100));
export const listIdentityViews = (actor: Actor) =>
  rows<{ id: string; fields: IdentityField[]; created_at: string; org_name: string | null; employer_organisations: { name: string } | null }[]>(
    actor.db.from("identity_access_events").select("id, fields, created_at, org_name, employer_organisations(name)").eq("candidate_id", actor.id).order("created_at", { ascending: false }).limit(100),
  );
/** Demo employers are offered only to demo accounts and for demo cards, never mixed into real sharing. */
export const listEmployers = (actor: Actor, demo: boolean) =>
  rows<Pick<OrgRow, "id" | "name" | "industry" | "is_demo">[]>(actor.db.from("employer_organisations").select("id, name, industry, is_demo").eq("status", "verified").in("is_demo", demo ? [true, false] : [false]).order("name").limit(200));

export const grantAccess = (actor: Actor, g: { cardId: string; orgId: string; fields: IdentityField[]; expiresInDays: number | null }) =>
  rpc<string>("grant_access", { p_actor: actor.id, p_card: g.cardId, p_org: g.orgId, p_fields: g.fields, p_expires: daysFromNow(g.expiresInDays) });
export const revokeGrant = (actor: Actor, grantId: string) => rpc("revoke_grant", { p_actor: actor.id, p_grant: grantId });
export const respondToRequest = (actor: Actor, id: string, r: { approve: boolean; fields: IdentityField[]; expiresInDays: number | null }) =>
  rpc("respond_access_request", { p_actor: actor.id, p_request: id, p_approve: r.approve, p_fields: r.fields, p_expires: daysFromNow(r.expiresInDays) });

// ---- employer side
export async function getOrganisation(actor: Actor): Promise<(OrgRow & { isOwner: boolean }) | null> {
  const m = await rows<{ is_owner: boolean; employer_organisations: OrgRow } | null>(
    actor.db.from("employer_members").select("is_owner, employer_organisations(*)").eq("user_id", actor.id).maybeSingle(),
  );
  return m?.employer_organisations ? { ...m.employer_organisations, isOwner: m.is_owner } : null;
}
export interface SearchHit {
  card_id: string;
  handle: string;
  title: string;
  skill_slugs: string[];
  claim: string;
  evidence_count: number;
  version: number;
  signed_at: string;
  state: "signed" | "review_pending" | "expired";
  human_reviewed: boolean;
  is_demo: boolean;
  shared_with_me: boolean;
  total: number;
}
export const PAGE_SIZE = 12;
export async function searchCards(actor: Actor, f: { q: string; category?: string; state?: string; evidence?: EventType; page: number }) {
  const hits = await rpc<SearchHit[]>("search_cards", {
    p_actor: actor.id, p_query: f.q, p_category: f.category ?? null, p_state: f.state ?? null, p_evidence: f.evidence ?? null, p_limit: PAGE_SIZE, p_offset: (f.page - 1) * PAGE_SIZE,
  });
  return { hits, total: hits[0]?.total ?? 0 };
}
export interface SharedCard {
  grant_id: string;
  card_id: string | null;
  handle: string | null;
  title: string | null;
  version: number | null;
  identity_fields: IdentityField[];
  created_at: string;
  expires_at: string | null;
  ended_at: string | null;
  card_status: "draft" | "signed" | "revoked";
  is_demo: boolean;
}
/** The cards among these that this recruiter can open without a share link. */
export async function openableCards(actor: Actor, ids: string[]) {
  if (!ids.length) return new Map<string, { title: string; is_demo: boolean }>();
  const list = await rpc<{ id: string; title: string; is_demo: boolean }[]>("openable_cards", { p_actor: actor.id, p_cards: [...new Set(ids)] });
  return new Map(list.map(({ id, title, is_demo }) => [id, { title, is_demo }]));
}
export const listSharedCards = (actor: Actor) => rpc<SharedCard[]>("employer_shared_cards", { p_actor: actor.id });

export interface EmployerCandidate {
  handle: string;
  headline: string | null;
  isDemo: boolean;
  cards: {
    cardId: string; title: string; skillSlugs: string[]; version: number; status: "signed" | "revoked"; claim: string; evidenceCount: number;
    signedAt: string; isDemo: boolean; isListed: boolean; shared: boolean; identityFields: IdentityField[];
  }[];
}
export async function getCandidateForEmployer(actor: Actor, handle: string) {
  const c = await rpc<EmployerCandidate | null>("employer_candidate", { p_actor: actor.id, p_handle: handle });
  if (!c) throw notFound("Candidate not found.");
  return c;
}
/** Null when this employer has no live identity grant. Every successful read is recorded. */
export const getAuthorisedIdentity = (actorId: string, cardId: string) => rpc<SharedIdentity | null>("get_authorised_identity", { p_actor: actorId, p_card: cardId });

export const requestAccess = (actor: Actor, r: { cardId: string; fields: IdentityField[]; message: string }) =>
  rpc<string>("request_access", { p_actor: actor.id, p_card: r.cardId, p_fields: r.fields, p_message: r.message });
export async function listOutgoingRequests(actor: Actor) {
  const org = await getOrganisation(actor);
  if (!org) return [];
  const list = await rows<Omit<RequestRow, "employer_organisations" | "skill_cards">[]>(actor.db.from("access_requests").select("id, card_id, fields, message, status, responded_at, created_at").eq("org_id", org.id).order("created_at", { ascending: false }).limit(200));
  const cards = await openableCards(actor, list.map((r) => r.card_id));
  /** Null when the organisation can no longer open the card. */
  return list.map((r) => ({ ...r, title: cards.get(r.card_id)?.title ?? null }));
}
