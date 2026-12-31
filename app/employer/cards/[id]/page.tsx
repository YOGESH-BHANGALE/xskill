import type { Metadata } from "next";
import { Columns2 } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { VerificationView } from "@/components/cards/verification-view";
import { IdentityPanel } from "@/components/employer/identity-panel";
import { Button } from "@/components/ui/button";
import { requirePageActor } from "@/lib/auth/session";
import { withinDays } from "@/lib/format";
import { isUuid } from "@/lib/ids";
import { skillNames } from "@/lib/skill-names";
import { requirePageOrg } from "@/services/employer";
import { listOutgoingRequests } from "@/services/permissions/service";
import { verifyCard } from "@/services/verification/service";
import { T } from "@/lib/i18n/text";

export const metadata: Metadata = { title: "Skill card" };

export default async function EmployerCardPage({ params }: PageProps<"/employer/cards/[id]">) {
  const { id } = await params;
  const actor = await requirePageActor("recruiter");
  const org = await requirePageOrg(actor);
  if (!isUuid(id)) notFound();
  const v = await verifyCard({ cardId: id, token: null, viewerId: actor.id });
  if (!v) notFound();
  const [requests, names] = await Promise.all([listOutgoingRequests(actor), skillNames(actor.db)]);
  // The same 30 days as in the database, so nobody writes a message that cannot be sent.
  const [declined] = requests.filter((r) => r.card_id === id && r.status === "declined" && withinDays(r.responded_at, 30));
  const shared = v.card.viewerHasGrant ? v.card.sharedFields : [];
  return (
    <>
      <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link href="/employer/discover" className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"><T>Find people</T></Link>
        <Button asChild variant="outline" size="sm"><Link href={`/employer/compare?a=${id}`}><Columns2 aria-hidden /><T>Compare</T></Link></Button>
      </div>
      <VerificationView v={v} identity={shared.length ? "Shared with your organisation" : "Hidden"} skillNames={names}>
        <IdentityPanel key={shared.join()} cardId={id} shared={shared} pending={requests.some((r) => r.card_id === id && r.status === "pending")} declined={!!declined} canAsk={org.status === "verified" && v.card.cardStatus === "signed" && shared.length < 5} />
      </VerificationView>
    </>
  );
}
