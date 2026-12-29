import "server-only";
import { isDemoMode } from "@/lib/env";
import { notFound, rows } from "@/lib/errors";
import { serviceClient } from "@/lib/supabase/server";
import { DEMO_ORG_A, DEMO_ORG_B } from "@/services/demo-accounts";
import { getAuthorisedIdentity } from "@/services/permissions/service";
import { verifyCard } from "@/services/verification/service";
import type { SharedIdentity, VerificationResult } from "@/types/domain";

export interface EmployerView {
  employer: string;
  cardResult: VerificationResult | null;
  title: string | null;
  identity: SharedIdentity | null;
}
/**
 * Runs the real permission checks as two synthetic employers on one synthetic
 * card. Demo mode only: it never touches a record that is not marked is_demo.
 */
export async function compareEmployerViews(): Promise<EmployerView[]> {
  if (!isDemoMode()) throw notFound("The demo data is not available here.");
  const db = serviceClient();
  const grant = await rows<{ card_id: string; skill_cards: { is_demo: boolean } } | null>(
    db.from("employer_access_grants").select("card_id, skill_cards!inner(is_demo)").eq("org_id", DEMO_ORG_B).eq("skill_cards.is_demo", true).order("created_at").limit(1).maybeSingle(),
  );
  if (!grant) throw notFound("The demo data has not been created yet. Run npm run seed:demo.");
  return Promise.all([DEMO_ORG_A, DEMO_ORG_B].map(async (orgId) => {
    const member = await rows<{ user_id: string; employer_organisations: { name: string } } | null>(
      db.from("employer_members").select("user_id, employer_organisations!inner(name)").eq("org_id", orgId).limit(1).maybeSingle(),
    );
    if (!member) throw notFound("The demo employers are missing. Run npm run seed:demo.");
    const [view, identity] = await Promise.all([verifyCard({ cardId: grant.card_id, token: null, viewerId: member.user_id }), getAuthorisedIdentity(member.user_id, grant.card_id)]);
    return { employer: member.employer_organisations.name, cardResult: view?.result ?? null, title: view?.card.title ?? null, identity };
  }));
}
