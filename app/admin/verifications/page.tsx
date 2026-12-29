import type { Metadata } from "next";
import { CountBars } from "@/components/charts/count-bars";
import { VerificationChart } from "@/components/charts/verification-chart";
import { PageHeader, Panel, StatStrip } from "@/components/shared/page";
import { requirePageActor } from "@/lib/auth/session";
import { verificationStats } from "@/services/admin/service";

export const metadata: Metadata = { title: "Verification statistics" };

export default async function VerificationsPage() {
  await requirePageActor("admin");
  const s = await verificationStats(null);
  return (
    <>
      <PageHeader title="Verification statistics" lead="Every time a card is opened for verification, by anyone." />
      <div className="space-y-6">
        <StatStrip items={[{ label: "Total", value: s.total }, { label: "Valid", value: s.valid }, { label: "Invalid", value: s.invalid }, { label: "Revoked", value: s.revoked }, { label: "Review pending", value: s.reviewPending }, { label: "Average time", value: s.total ? `${s.averageMs} ms` : "None yet" }]} />
        <Panel title="Verifications per day" description="Last 14 days"><VerificationChart data={s.daily} /></Panel>
        <Panel title="All results"><CountBars empty="No verifications yet." items={[{ label: "Valid", value: s.valid }, { label: "Invalid signature", value: s.invalid }, { label: "Revoked", value: s.revoked }, { label: "Review pending", value: s.reviewPending }, { label: "Expired", value: s.expired }, { label: "Incomplete or unsigned", value: s.incomplete }]} /></Panel>
      </div>
    </>
  );
}
