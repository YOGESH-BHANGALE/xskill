import type { ReactNode } from "react";
import { formatDateTime } from "@/lib/format";
import type { CaseDetail, DecisionRow } from "@/services/reviews/service";
import { CaseReason } from "@/components/evidence/human-text";
import { T } from "@/lib/i18n/text";

export const DECISIONS: Record<DecisionRow["decision"], string> = { support: "Claim supported", correct: "Claim corrected", reject: "Claim not supported", request_context: "More context requested" };
export const CASE_KIND = { authenticity: "Unusual pattern", context: "Added context", correction: "Correction request" } as const;
export const CASE_STATUS = { open: "Waiting for a reviewer", awaiting_context: "Waiting for context", decided: "Decided", appealed: "Appeal open", closed: "Closed" } as const;

/** Everything that happened, oldest first. Entries are never edited or removed. */
export function CaseHistory({ item, contexts, viewerId }: { item: CaseDetail; contexts: { id: string; declined: boolean; body: string | null; created_at: string }[]; viewerId?: string }) {
  const entries = [
    { at: item.created_at, id: item.id, title: "Case opened", body: <CaseReason item={item} /> as ReactNode, extra: null as string | null },
    ...contexts.map((c) => ({ at: c.created_at, id: c.id, title: c.declined ? "Candidate declined to add context" : "Candidate added context", body: c.body ?? "", extra: null })),
    ...item.reviewer_decisions.map((d) => ({ at: d.created_at, id: d.id, title: `${DECISIONS[d.decision]}${d.appeal_id ? " on appeal" : ""}${viewerId && d.reviewer_id === viewerId ? " by you" : ""}`, body: d.reason, extra: d.corrected_text })),
    ...item.appeals.map((a) => ({ at: a.created_at, id: a.id, title: "Candidate appealed", body: a.reason, extra: null })),
  ].sort((a, b) => a.at.localeCompare(b.at));
  return (
    <ol className="space-y-5">
      {entries.map((e) => (
        <li key={e.id} className="border-l-2 border-input pl-4">
          <p className="font-medium text-ink"><T>{e.title}</T></p><p className="text-sm text-muted-foreground"><T>{formatDateTime(e.at)}</T></p>
          {e.body && <p className="mt-1.5 max-w-prose break-words">{e.body}</p>}
          {e.extra && <p className="mt-1.5 max-w-prose rounded-md bg-surface px-3 py-2 text-sm break-words"><T>New wording: </T>{e.extra}</p>}
        </li>
      ))}
    </ol>
  );
}
