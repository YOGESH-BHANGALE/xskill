import { History } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, PageHeader, Pager } from "@/components/shared/page";
import { ResultStatus } from "@/components/shared/status";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requirePageActor } from "@/lib/auth/session";
import { formatDateTime } from "@/lib/format";
import { pageNumber } from "@/lib/validation/schemas";
import { listChecks, requirePageOrg } from "@/services/employer";
import { T } from "@/lib/i18n/text";

export const metadata: Metadata = { title: "Verification history" };

export default async function HistoryPage({ searchParams }: PageProps<"/employer/history">) {
  const page = pageNumber.parse((await searchParams).page);
  const actor = await requirePageActor("recruiter");
  const org = await requirePageOrg(actor);
  const { list, total } = await listChecks(actor, org.id, page, 25);
  return (
    <>
      <PageHeader title="Verification history" lead="Every check made by someone in your organisation." />
      {list.length === 0 ? <EmptyState icon={History} title="No checks yet" action={<Button asChild><Link href="/employer/discover"><T>Find people</T></Link></Button>}><T>Checks appear here as soon as you open a card.</T></EmptyState> : (
        <>
          <div className="overflow-hidden rounded-lg border bg-card">
            <Table>
              <TableHeader><TableRow><TableHead><T>Card</T></TableHead><TableHead><T>Version</T></TableHead><TableHead><T>Result</T></TableHead><TableHead><T>Checked</T></TableHead><TableHead><T>Time taken</T></TableHead></TableRow></TableHeader>
              <TableBody>{list.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="font-medium text-ink">{c.skill_cards ? <Link href={`/employer/cards/${c.card_id}`} className="underline-offset-4 hover:underline"><T>{c.skill_cards.title}</T></Link> : <T>No longer visible to you</T>}</TableCell>
                  <TableCell><T>{c.version ?? "Unsigned"}</T></TableCell><TableCell><ResultStatus result={c.result} /></TableCell><TableCell className="whitespace-nowrap"><T>{formatDateTime(c.created_at)}</T></TableCell><TableCell><T>{`${c.duration_ms} ms`}</T></TableCell>
                </TableRow>
              ))}</TableBody>
            </Table>
          </div>
          <Pager page={page} total={total} size={25} href={(p) => `/employer/history?page=${p}`} />
        </>
      )}
    </>
  );
}
