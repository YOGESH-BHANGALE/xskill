import type { Metadata } from "next";
import { AdminSearch } from "@/components/admin/admin-search";
import { PageHeader, Pager } from "@/components/shared/page";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requirePageActor } from "@/lib/auth/session";
import { formatDateTime } from "@/lib/format";
import { pageNumber } from "@/lib/validation/schemas";
import { ADMIN_PAGE, listAudit } from "@/services/admin/service";
import { T } from "@/lib/i18n/text";

export const metadata: Metadata = { title: "Audit log" };

export default async function AuditPage({ searchParams }: PageProps<"/admin/audit">) {
  const s = await searchParams;
  const q = typeof s.q === "string" ? s.q.slice(0, 80) : "";
  const page = pageNumber.parse(s.page);
  const { list, total } = await listAudit(await requirePageActor("admin"), q, page);
  return (
    <>
      <PageHeader title="Audit log" lead="Entries can be added but never changed or removed. They hold references, not personal details." />
      <AdminSearch action="/admin/audit" value={q} label="Action, such as card.signed" />
      <div className="rounded-lg border bg-card">
        <Table>
          <TableHeader><TableRow><TableHead><T>When</T></TableHead><TableHead><T>Action</T></TableHead><TableHead><T>By</T></TableHead><TableHead><T>Subject</T></TableHead><TableHead><T>Details</T></TableHead></TableRow></TableHeader>
          <TableBody>
            {list.map((a) => (
              <TableRow key={a.id}>
                <TableCell className="whitespace-nowrap"><T>{formatDateTime(a.created_at)}</T></TableCell><TableCell className="font-mono text-xs text-ink">{a.action}</TableCell><TableCell className="font-mono text-xs">{a.actor_id ? a.actor_id.slice(0, 8) : "system"}</TableCell>
                <TableCell className="text-xs"><T>{a.entity_type.replaceAll("_", " ")}</T> <span className="font-mono">{a.entity_id?.slice(0, 20)}</span></TableCell>
                <TableCell className="max-w-md min-w-56 font-mono text-xs break-all whitespace-normal text-muted-foreground">{Object.keys(a.metadata).length ? JSON.stringify(a.metadata) : ""}</TableCell>
              </TableRow>
            ))}
            {list.length === 0 && <TableRow><TableCell colSpan={5} className="py-8 text-center text-muted-foreground"><T>No entries match.</T></TableCell></TableRow>}
          </TableBody>
        </Table>
      </div>
      <Pager page={page} total={total} size={ADMIN_PAGE} href={(p) => `/admin/audit?${new URLSearchParams({ q, page: String(p) })}`} />
    </>
  );
}
