import { ChevronRight, Gavel } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { CASE_KIND, CASE_STATUS } from "@/components/evidence/case-history";
import { EmptyState, PageHeader } from "@/components/shared/page";
import { requirePageActor } from "@/lib/auth/session";
import { formatDate } from "@/lib/format";
import { translator } from "@/lib/i18n/dictionaries";
import { listCandidateCases } from "@/services/reviews/service";

export const metadata: Metadata = { title: "Reviews and appeals" };

export default async function ReviewsPage() {
  const actor = await requirePageActor("candidate");
  const t = translator(actor.locale);
  const cases = await listCandidateCases(actor);
  return (
    <>
      <PageHeader title={t("reviews.title")} lead={t("reviews.lead")} />
      {cases.length === 0 ? <EmptyState icon={Gavel} title="No reviews">A case opens when the checks notice something unusual, when you add context, or when you ask for a correction.</EmptyState> : (
        <ul className="divide-y rounded-lg border">
          {cases.map((c) => (
            <li key={c.id}><Link href={`/dashboard/reviews/${c.id}`} className="flex flex-wrap items-center gap-x-6 gap-y-2 px-5 py-4 transition-colors hover:bg-surface">
              <span className="min-w-0 flex-1 basis-64"><span className="block font-semibold text-ink">{c.skill_claims?.title}</span><span className="block text-sm text-muted-foreground">{CASE_KIND[c.kind]}, opened {formatDate(c.created_at, actor.locale)}</span></span>
              <span className="text-sm font-medium">{CASE_STATUS[c.status]}</span><ChevronRight className="hidden size-4 text-muted-foreground sm:block" aria-hidden />
            </Link></li>
          ))}
        </ul>
      )}
    </>
  );
}
