import { History } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { DECISIONS } from "@/components/evidence/case-history";
import { EmptyState, PageHeader, Pager } from "@/components/shared/page";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requirePageActor } from "@/lib/auth/session";
import { formatDateTime } from "@/lib/format";
import { pageNumber } from "@/lib/validation/schemas";
import { listOwnDecisions } from "@/services/reviews/service";

export const metadata: Metadata = { title: "Review history" };

export default async function ReviewHistoryPage({ searchParams }: PageProps<"/reviewer/history">) {
  const page = pageNumber.parse((await searchParams).page);
  const actor = await requirePageActor("reviewer");
  const { list, total } = await listOwnDecisions(actor, page, 25);
  return (
    <>
      <PageHeader title="Review history" lead="Decisions you made. They cannot be edited or deleted, by you or anyone else." />
      {list.length === 0 ? <EmptyState icon={History} title="No decisions yet">Your decisions appear here.</EmptyState> : (
        <>
          <div className="rounded-lg border">
            <Table>
              <TableHeader><TableRow><TableHead>Case</TableHead><TableHead>Decision</TableHead><TableHead>Reason</TableHead><TableHead>When</TableHead></TableRow></TableHeader>
              <TableBody>{list.map((d) => (
                <TableRow key={d.id}>
                  <TableCell className="font-mono text-xs">{d.review_cases ? <Link href={`/reviewer/cases/${d.case_id}`} className="text-ink underline-offset-4 hover:underline">{d.case_id.slice(0, 8)}</Link> : d.case_id.slice(0, 8)}</TableCell>
                  <TableCell className="font-medium text-ink">{DECISIONS[d.decision]}{d.appeal_id && ", on appeal"}</TableCell>
                  <TableCell className="min-w-64 whitespace-normal">{d.reason}</TableCell><TableCell>{formatDateTime(d.created_at)}</TableCell>
                </TableRow>
              ))}</TableBody>
            </Table>
          </div>
          <Pager page={page} total={total} size={25} href={(p) => `/reviewer/history?page=${p}`} />
        </>
      )}
    </>
  );
}
