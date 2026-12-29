import { History } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, PageHeader, Pager } from "@/components/shared/page";
import { ResultStatus } from "@/components/shared/status";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requirePageActor } from "@/lib/auth/session";
import { formatDateTime } from "@/lib/format";
import { pageNumber } from "@/lib/validation/schemas";
import { listChecks, requirePageOrg } from "@/services/employer";

export const metadata: Metadata = { title: "Verification history" };

export default async function HistoryPage({ searchParams }: PageProps<"/employer/history">) {
  const page = pageNumber.parse((await searchParams).page);
  const actor = await requirePageActor("recruiter");
  const org = await requirePageOrg(actor);
  const { list, total } = await listChecks(actor, org.id, page, 25);
  return (
    <>
      <PageHeader title="Verification history" lead="Every check made by someone in your organisation." />
      {list.length === 0 ? <EmptyState icon={History} title="No checks yet">Checks appear here as soon as you open a card.</EmptyState> : (
        <>
          <div className="rounded-lg border">
            <Table>
              <TableHeader><TableRow><TableHead>Card</TableHead><TableHead>Version</TableHead><TableHead>Result</TableHead><TableHead>Checked</TableHead><TableHead>Time taken</TableHead></TableRow></TableHeader>
              <TableBody>{list.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="font-medium text-ink">{c.skill_cards ? <Link href={`/employer/cards/${c.card_id}`} className="underline-offset-4 hover:underline">{c.skill_cards.title}</Link> : "No longer visible to you"}</TableCell>
                  <TableCell>{c.version ?? "Unsigned"}</TableCell><TableCell><ResultStatus result={c.result} /></TableCell><TableCell>{formatDateTime(c.created_at)}</TableCell><TableCell>{c.duration_ms} ms</TableCell>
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
