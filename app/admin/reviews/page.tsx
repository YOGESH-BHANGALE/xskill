import type { Metadata } from "next";
import { CountBars } from "@/components/charts/count-bars";
import { CASE_STATUS, DECISIONS } from "@/components/evidence/case-history";
import { PageHeader, Panel, StatStrip } from "@/components/shared/page";
import { requirePageActor } from "@/lib/auth/session";
import { adminOverview } from "@/services/admin/service";

export const metadata: Metadata = { title: "Review analytics" };
const entries = <K extends string>(labels: Record<K, string>, counts: Record<string, number>) => (Object.keys(labels) as K[]).map((k) => ({ label: labels[k], value: counts[k] ?? 0 }));

export default async function ReviewAnalyticsPage() {
  const o = await adminOverview(await requirePageActor("admin"));
  const sum = (r: Record<string, number>) => Object.values(r).reduce((a, b) => a + b, 0);
  const decidedAppeals = (o.appeals.upheld ?? 0) + (o.appeals.overturned ?? 0);
  return (
    <>
      <PageHeader title="Review analytics" lead="How flagged and disputed claims are handled. A high share of overturned decisions means reviewers need better guidance." />
      <div className="space-y-6">
        <StatStrip items={[
          { label: "Cases", value: sum(o.cases) }, { label: "Waiting for a reviewer", value: (o.cases.open ?? 0) + (o.cases.appealed ?? 0) }, { label: "Decisions", value: sum(o.decisions) },
          { label: "Appeals overturned", value: decidedAppeals ? `${o.appeals.overturned ?? 0} of ${decidedAppeals}` : "None yet" }, { label: "Median time to decide", value: o.medianHoursToDecision === null ? "None yet" : `${o.medianHoursToDecision} h` },
        ]} />
        <div className="grid gap-6 lg:grid-cols-2">
          <Panel title="Cases by status"><CountBars empty="No cases yet." items={entries(CASE_STATUS, o.cases)} /></Panel>
          <Panel title="Decisions"><CountBars empty="No decisions yet." items={entries(DECISIONS, o.decisions)} /></Panel>
          <Panel title="Appeals"><CountBars empty="No appeals yet." items={entries({ open: "Open", upheld: "First decision kept", overturned: "Overturned" }, o.appeals)} /></Panel>
        </div>
      </div>
    </>
  );
}
