import "server-only";
import type { Actor } from "@/lib/auth/session";
import { getSigner } from "@/lib/crypto/issuer";
import { env } from "@/lib/env";
import { conflict, paged, rows } from "@/lib/errors";
import { rpc } from "@/lib/supabase/server";
import type { AdminAction } from "@/lib/validation/schemas";
import { getAdapter } from "@/services/sessions/adapters";
import type { OrgRow } from "@/services/permissions/service";
import type { Role } from "@/types/domain";

export interface VerificationStats {
  total: number; valid: number; invalid: number; revoked: number; reviewPending: number; expired: number; incomplete: number; averageMs: number;
  daily: { day: string; valid: number; other: number }[];
}
export const verificationStats = (orgId: string | null) => rpc<VerificationStats>("verification_stats", { p_org: orgId });

export interface AdminOverview {
  users: number; organisations: number; pendingOrganisations: number; sessionsProcessed: number; signedCards: number; revokedCards: number;
  outcomes: Record<string, number>; cases: Record<string, number>; decisions: Record<string, number>; appeals: Record<string, number>; medianHoursToDecision: number | null;
}
export const adminOverview = (actor: Actor) => rpc<AdminOverview>("admin_overview", { p_actor: actor.id });

export interface AdminUser {
  id: string; email: string; handle: string; status: "active" | "suspended"; roles: Role[]; organisation: string | null; is_demo: boolean; created_at: string; total: number;
}
export const ADMIN_PAGE = 25;
export const listUsers = (actor: Actor, q: string, page: number) =>
  rpc<AdminUser[]>("admin_list_users", { p_actor: actor.id, p_query: q, p_limit: ADMIN_PAGE, p_offset: (page - 1) * ADMIN_PAGE });
export const listOrganisations = (actor: Actor) =>
  rows<(OrgRow & { created_at: string; employer_members: { id: string }[] })[]>(actor.db.from("employer_organisations").select("*, employer_members(id)").order("created_at", { ascending: false }).limit(200));
export interface AuditRow { id: string; actor_id: string | null; action: string; entity_type: string; entity_id: string | null; metadata: Record<string, unknown>; created_at: string }
export async function listAudit(actor: Actor, q: string, page: number) {
  let query = actor.db.from("audit_logs").select("*", { count: "exact" }).order("created_at", { ascending: false }).range((page - 1) * ADMIN_PAGE, page * ADMIN_PAGE - 1);
  const term = q.trim().replace(/\s+/g, ".");
  if (/[^a-z._]/i.test(term)) return { list: [], total: 0 }; // no action has such a name
  if (term) query = query.ilike("action", `%${term}%`);
  return paged<AuditRow>(await query);
}
export interface CategoryRow { id: string; slug: string; name: string; name_mr: string; description: string; is_active: boolean; skills: { slug: string; name: string }[] }
export const listCategories = (actor: Actor) => rows<CategoryRow[]>(actor.db.from("skill_categories").select("*, skills(slug, name)").order("name"));

/** Each database function checks the administrator role again. */
export async function runAdminAction(actor: Actor, a: AdminAction): Promise<void> {
  const p_actor = actor.id;
  switch (a.action) {
    case "set_role":
      return void (await rpc("admin_set_role", { p_actor, p_user: a.userId, p_role: a.role, p_grant: a.grant }));
    case "set_user_status":
      return void (await rpc("admin_set_user_status", { p_actor, p_user: a.userId, p_status: a.status }));
    case "set_org_status":
      return void (await rpc("admin_set_org_status", { p_actor, p_org: a.orgId, p_status: a.status }));
    case "save_category":
      return void (await rpc("admin_save_category", { p_actor, p_id: a.id, p_slug: a.slug, p_name: a.name, p_name_mr: a.nameMr, p_description: a.description, p_active: a.active }));
    case "set_source":
      if (a.enabled && getAdapter(a.sourceId).connection().state === "not_connected") throw conflict("This source has no working connection, so it cannot be turned on.");
      return void (await rpc("admin_set_source", { p_actor, p_source: a.sourceId, p_enabled: a.enabled }));
    case "save_ai":
      return void (await rpc("admin_save_setting", { p_actor, p_key: "ai", p_value: { provider: a.provider, model: a.model || null } }));
    case "save_platform":
      return void (await rpc("admin_save_setting", { p_actor, p_key: "platform", p_value: { defaultCardExpiryDays: a.defaultCardExpiryDays, registrationOpen: a.registrationOpen } }));
    case "register_key": {
      const s = getSigner();
      return void (await rpc("register_key", { p_actor, p_key: s.keyId, p_public: s.publicKey, p_issuer: env().ISSUER_NAME }));
    }
    case "set_key_status":
      return void (await rpc("admin_set_key_status", { p_actor, p_key: a.keyId, p_status: a.status }));
  }
}
export interface ReviewerRow { id: string; handle: string; status: "active" | "suspended"; is_demo: boolean; active: number; decisions: number; last: string | null }
export async function listReviewers(actor: Actor): Promise<ReviewerRow[]> {
  const [people, cases, decisions] = await Promise.all([
    rows<{ user_id: string; profiles: { handle: string; status: "active" | "suspended"; is_demo: boolean } }[]>(actor.db.from("user_roles").select("user_id, profiles!user_roles_user_id_fkey(handle, status, is_demo)").eq("role", "reviewer")),
    rows<{ assigned_to: string }[]>(actor.db.from("review_cases").select("assigned_to").in("status", ["open", "awaiting_context", "appealed"]).not("assigned_to", "is", null).limit(1000)),
    rows<{ reviewer_id: string | null; created_at: string }[]>(actor.db.from("reviewer_decisions").select("reviewer_id, created_at").order("created_at", { ascending: false }).limit(1000)),
  ]);
  return people.map(({ user_id: id, profiles }) => {
    const own = decisions.filter((d) => d.reviewer_id === id);
    return { id, ...profiles, active: cases.filter((c) => c.assigned_to === id).length, decisions: own.length, last: own[0]?.created_at ?? null };
  });
}
