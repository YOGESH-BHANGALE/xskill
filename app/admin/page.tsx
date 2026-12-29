import Link from "next/link";
import { CountBars } from "@/components/charts/count-bars";
import { VerificationChart } from "@/components/charts/verification-chart";
import { PageHeader, Panel, StatStrip } from "@/components/shared/page";
import { requirePageActor } from "@/lib/auth/session";
import { translator } from "@/lib/i18n/dictionaries";
import { adminOverview, verificationStats } from "@/services/admin/service";
import { T } from "@/lib/i18n/text";

export default async function AdminPage() {
  const actor = await requirePageActor("admin");
  const [o, v] = await Promise.all([adminOverview(actor), verificationStats(null)]);
  const t = translator("en");
  return (
    <>
      <PageHeader title="Overview" lead="Totals only. Administrators see sign-in emails in the user list, but no other identity details and no session evidence." />
      <div className="space-y-6">
        {o.pendingOrganisations > 0 && <p className="rounded-md border border-cyan/30 bg-cyan-soft px-4 py-3"><T>{`${o.pendingOrganisations} ${o.pendingOrganisations === 1 ? "organisation is" : "organisations are"} waiting for confirmation. `}</T><Link href="/admin/organisations" className="font-medium text-cyan underline underline-offset-4"><T>Review</T></Link></p>}
        <StatStrip items={[
          { label: "Users", value: o.users, href: "/admin/users" }, { label: "Organisations", value: o.organisations, href: "/admin/organisations" }, { label: "Sessions processed", value: o.sessionsProcessed },
          { label: "Signed cards", value: o.signedCards }, { label: "Revoked cards", value: o.revokedCards }, { label: "Verifications", value: v.total, href: "/admin/verifications" },
        ]} />
        <div className="grid gap-6 lg:grid-cols-2">
          <Panel title="Verifications" description="Last 14 days"><VerificationChart data={v.daily} /></Panel>
          <Panel title="Claims by outcome"><CountBars empty="No claims yet." items={(["supported", "needs_context", "flagged", "rejected"] as const).map((k) => ({ label: t(`outcome.${k}`), value: o.outcomes[k] ?? 0 }))} /></Panel>
        </div>
      </div>
    </>
  );
}
