import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { CountBars } from "@/components/charts/count-bars";
import { VerificationChart } from "@/components/charts/verification-chart";
import { OrgNotice } from "@/components/employer/org-notice";
import { PageHeader, Panel, StatStrip } from "@/components/shared/page";
import { Button } from "@/components/ui/button";
import { requirePageActor } from "@/lib/auth/session";
import { verificationStats } from "@/services/admin/service";
import { requirePageOrg } from "@/services/employer";
import { listOutgoingRequests, listSharedCards } from "@/services/permissions/service";
import { T } from "@/lib/i18n/text";

export default async function EmployerPage() {
  const actor = await requirePageActor("recruiter");
  const org = await requirePageOrg(actor);
  if (org.status === "suspended") return <><PageHeader title={org.name} /><OrgNotice status="suspended" /></>;
  const [stats, shared, requests] = await Promise.all([verificationStats(org.id), listSharedCards(actor), listOutgoingRequests(actor)]);
  const live = shared.filter((s) => !s.ended_at);
  return (
    <>
      <PageHeader title={org.name} lead="Search by skill, check the evidence, then ask for a name." actions={org.status === "verified" && <Button asChild><Link href="/employer/discover"><T>Discover candidates</T><ArrowRight aria-hidden /></Link></Button>} />
      <div className="space-y-6">
        {org.status === "pending" && <OrgNotice status="pending" />}
        <StatStrip items={[
          { label: "Cards shared with you", value: live.length, href: "/employer/shared" },
          { label: "With identity details", value: live.filter((s) => s.identity_fields.length).length, href: "/employer/shared" },
          { label: "Requests waiting", value: requests.filter((r) => r.status === "pending").length, href: "/employer/requests" },
          { label: "Checks made", value: stats.total, href: "/employer/history" },
          { label: "Average check", value: stats.total ? `${stats.averageMs} ms` : "None yet" },
        ]} />
        <div className="grid gap-6 lg:grid-cols-2">
          <Panel title="Your checks" description="Last 14 days"><VerificationChart data={stats.daily} /></Panel>
          <Panel title="Results of all checks"><CountBars empty="Open a card to make your first check." items={[
            { label: "Valid", value: stats.valid }, { label: "Invalid signature", value: stats.invalid }, { label: "Revoked", value: stats.revoked },
            { label: "Review pending", value: stats.reviewPending }, { label: "Expired", value: stats.expired }, { label: "Incomplete or unsigned", value: stats.incomplete },
          ]} /></Panel>
        </div>
      </div>
    </>
  );
}
