import { UserSearch } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, PageHeader } from "@/components/shared/page";
import { DemoTag } from "@/components/shared/status";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requirePageActor } from "@/lib/auth/session";
import { formatDateTime, humanise } from "@/lib/format";
import { listReviewers } from "@/services/admin/service";
import { T } from "@/lib/i18n/text";

export const metadata: Metadata = { title: "Reviewers" };

export default async function ReviewersPage() {
  const list = await listReviewers(await requirePageActor("admin"));
  return (
    <>
      <PageHeader title="Reviewers" lead="Appeals need a second reviewer, so keep at least two active." actions={<Button asChild variant="outline"><Link href="/admin/users"><T>Assign reviewers</T></Link></Button>} />
      {list.length === 0 ? <EmptyState icon={UserSearch} title="No reviewers"><T>Give someone the reviewer role under Users and roles.</T></EmptyState> : (
        <div className="rounded-lg border bg-card">
          <Table>
            <TableHeader><TableRow><TableHead><T>Reviewer</T></TableHead><TableHead><T>Status</T></TableHead><TableHead><T>Open cases</T></TableHead><TableHead><T>Decisions</T></TableHead><TableHead><T>Last decision</T></TableHead><TableHead><span className="sr-only"><T>Action</T></span></TableHead></TableRow></TableHeader>
            <TableBody>{list.map((r) => <TableRow key={r.id}><TableCell><span className="flex items-center gap-2 font-mono text-xs text-ink">{r.handle}{r.is_demo && <DemoTag />}</span></TableCell><TableCell><T>{humanise(r.status)}</T></TableCell><TableCell>{r.active}</TableCell><TableCell>{r.decisions}</TableCell><TableCell><T>{r.last ? formatDateTime(r.last) : "None yet"}</T></TableCell><TableCell className="text-right"><Button asChild size="sm" variant="outline"><Link href={`/admin/users?q=${r.handle}`} aria-label={`Manage ${r.handle}`}><T>Manage</T></Link></Button></TableCell></TableRow>)}</TableBody>
          </Table>
        </div>
      )}
    </>
  );
}
