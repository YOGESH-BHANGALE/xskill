import { ClipboardList } from "lucide-react";
import { CaseList } from "@/components/reviewer/case-list";
import { EmptyState, PageHeader } from "@/components/shared/page";
import { requirePageActor } from "@/lib/auth/session";
import { listReviewerCases } from "@/services/reviews/service";
import { T } from "@/lib/i18n/text";

export default async function PendingCasesPage() {
  const actor = await requirePageActor("reviewer");
  const cases = await listReviewerCases(actor);
  const mine = cases.filter((c) => c.assigned_to === actor.id && ["open", "awaiting_context"].includes(c.status));
  const free = cases.filter((c) => !c.assigned_to && c.status === "open");
  return (
    <>
      <PageHeader title="Pending cases" lead="Take a case to see its evidence. Only the assigned reviewer can open it, and only the events linked to the claim are shown." />
      <div className="space-y-8">
        {mine.length > 0 && <section><h2 className="mb-3 font-semibold"><T>Your cases</T></h2><CaseList cases={mine} me={actor.id} /></section>}
        <section><h2 className="mb-3 font-semibold"><T>Waiting for a reviewer</T></h2>{free.length ? <CaseList cases={free} me={actor.id} /> : <EmptyState icon={ClipboardList} title="The queue is empty"><T>New cases appear when the checks flag something, or when a candidate adds context or asks for a correction.</T></EmptyState>}</section>
      </div>
    </>
  );
}
