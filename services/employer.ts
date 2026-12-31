import "server-only";
import { redirect } from "next/navigation";
import type { Actor } from "@/lib/auth/session";
import { paged } from "@/lib/errors";
import { rpc } from "@/lib/supabase/server";
import { getOrganisation, openableCards } from "@/services/permissions/service";
import type { VerificationResult } from "@/types/domain";

/** Employer pages need an organisation. Without one, send the person to create it. A suspended one only sees the notice on the first page. */
export async function requirePageOrg(actor: Actor, allowSuspended = false) {
  const org = (await getOrganisation(actor)) ?? redirect("/employer/organisation");
  if (org.status === "suspended" && !allowSuspended) redirect("/employer");
  return org;
}
export const listedSkillCounts = (actor: Actor) => rpc<{ slug: string; cards: number; reviewed: number }[]>("listed_skill_counts", { p_actor: actor.id });

export interface CheckRow {
  id: string;
  card_id: string;
  version: number | null;
  result: VerificationResult;
  duration_ms: number;
  created_at: string;
  /** Null once this organisation can no longer see the card. */
  skill_cards: { title: string; is_demo: boolean } | null;
}
export async function listChecks(actor: Actor, orgId: string, page: number, size: number) {
  const r = await actor.db.from("verification_events").select("id, card_id, version, result, duration_ms, created_at", { count: "exact" })
    .eq("org_id", orgId).order("created_at", { ascending: false }).range((page - 1) * size, page * size - 1);
  const { list, total } = paged<Omit<CheckRow, "skill_cards">>(r);
  const cards = await openableCards(actor, list.map((c) => c.card_id));
  return { list: list.map((c): CheckRow => ({ ...c, skill_cards: cards.get(c.card_id) ?? null })), total };
}
