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
import { T } from "@/lib/i18n/text";

export const metadata: Metadata = { title: "Review history" };

export default async function ReviewHistoryPage({ searchParams }: PageProps<"/reviewer/history">) {
  const page = pageNumber.parse((await searchParams).page);
  const actor = await requirePageActor("reviewer");
  const { list, total } = await listOwnDecisions(actor, page, 25);
  return (
    <>
      <PageHeader title="Review history" lead="Decisions you made. They cannot be edited or deleted, by you or anyone else." />
      {list.length === 0 ? <EmptyState icon={History} title="No decisions yet"><T>Your decisions appear here.</T></EmptyState> : (
        <>
          <div className="rounded-lg border bg-card">
            <Table>
              <TableHeader><TableRow><TableHead><T>Case</T></TableHead><TableHead><T>Decision</T></TableHead><TableHead><T>Reason</T></TableHead><TableHead><T>When</T></TableHead></TableRow></TableHeader>
              <TableBody>{list.map((d) => (
                <TableRow key={d.id}>
                  <TableCell className="font-mono text-xs">{d.review_cases ? <Link href={`/reviewer/cases/${d.case_id}`} className="text-ink underline-offset-4 hover:underline">{d.case_id.slice(0, 8)}</Link> : d.case_id.slice(0, 8)}</TableCell>
                  <TableCell className="font-medium text-ink"><T>{DECISIONS[d.decision]}</T><T>{d.appeal_id && ", on appeal"}</T></TableCell>
                  <TableCell className="min-w-64 whitespace-normal">{d.reason}</TableCell><TableCell className="whitespace-nowrap"><T>{formatDateTime(d.created_at)}</T></TableCell>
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
