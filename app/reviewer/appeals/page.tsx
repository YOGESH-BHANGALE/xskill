import { Gavel } from "lucide-react";
import type { Metadata } from "next";
import { CaseList } from "@/components/reviewer/case-list";
import { EmptyState, PageHeader } from "@/components/shared/page";
import { requirePageActor } from "@/lib/auth/session";
import { listReviewerCases } from "@/services/reviews/service";
import { T } from "@/lib/i18n/text";

export const metadata: Metadata = { title: "Appeal queue" };

export default async function AppealsPage() {
  const actor = await requirePageActor("reviewer");
  const cases = (await listReviewerCases(actor)).filter((c) => c.status === "appealed");
  return (
    <>
      <PageHeader title="Appeal queue" lead="An appeal goes to a reviewer who did not make the first decision." />
      {cases.length ? <CaseList cases={cases} me={actor.id} /> : <EmptyState icon={Gavel} title="No open appeals"><T>Candidates can appeal a decision once.</T></EmptyState>}
    </>
  );
}
