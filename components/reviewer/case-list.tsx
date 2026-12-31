import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { CASE_KIND, CASE_STATUS } from "@/components/evidence/case-history";
import { DemoTag } from "@/components/shared/status";
import { formatDateTime } from "@/lib/format";
import type { CaseDetail } from "@/services/reviews/service";
import { CaseReason } from "@/components/evidence/human-text";
import { T } from "@/lib/i18n/text";

export function CaseList({ cases, me }: { cases: CaseDetail[]; me: string }) {
  return (
    <ul className="divide-y overflow-hidden rounded-lg border bg-card">
      {cases.map((c) => (
        <li key={c.id}>
          <Link href={`/reviewer/cases/${c.id}`} className="flex flex-wrap items-center gap-x-6 gap-y-2 px-5 py-4 transition-colors hover:bg-surface">
            <span className="min-w-0 flex-1 basis-72">
              <span className="block font-semibold text-ink"><T>{c.skill_claims?.title ?? CASE_KIND[c.kind]}</T></span>
              <span className="block text-sm text-foreground"><CaseReason item={c} /></span>
              <span className="mt-0.5 block text-sm text-muted-foreground"><T>Case </T><span className="font-mono">{c.id.slice(0, 8)}</span><T>{`, opened ${formatDateTime(c.created_at)}`}</T></span>
            </span>
            {c.is_demo && <DemoTag />}
            <span className="text-sm font-medium"><T>{c.assigned_to === me ? (c.status === "awaiting_context" ? CASE_STATUS.awaiting_context : "Assigned to you") : c.status === "appealed" && c.reviewer_decisions.some((d) => d.reviewer_id === me) ? "Another reviewer must take it" : "Unassigned"}</T></span>
            <ChevronRight className="hidden size-4 text-muted-foreground sm:block" aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  );
}
