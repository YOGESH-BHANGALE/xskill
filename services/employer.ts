import "server-only";
import { redirect } from "next/navigation";
import type { Actor } from "@/lib/auth/session";
import { rows } from "@/lib/errors";
import { rpc } from "@/lib/supabase/server";
import { getOrganisation } from "@/services/permissions/service";
import type { VerificationResult } from "@/types/domain";

/** Employer pages need an organisation. Without one, send the person to create it. */
export async function requirePageOrg(actor: Actor) {
  return (await getOrganisation(actor)) ?? redirect("/employer/organisation");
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
  const r = await actor.db.from("verification_events").select("id, card_id, version, result, duration_ms, created_at, skill_cards(title, is_demo)", { count: "exact" })
    .eq("org_id", orgId).order("created_at", { ascending: false }).range((page - 1) * size, page * size - 1);
  return { list: await rows<CheckRow[]>(Promise.resolve(r)), total: r.count ?? 0 };
}
