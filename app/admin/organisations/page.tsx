import { Building2 } from "lucide-react";
import type { Metadata } from "next";
import { ActionButton } from "@/components/dashboard/action-button";
import { ConfirmAction } from "@/components/shared/confirm-action";
import { EmptyState, PageHeader } from "@/components/shared/page";
import { DemoTag } from "@/components/shared/status";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requirePageActor } from "@/lib/auth/session";
import { formatDate } from "@/lib/format";
import { listOrganisations } from "@/services/admin/service";
import { T } from "@/lib/i18n/text";

export const metadata: Metadata = { title: "Organisations" };
const LABEL = { pending: "Waiting", verified: "Confirmed", suspended: "Suspended" };

export default async function OrganisationsPage() {
  const list = await listOrganisations(await requirePageActor("admin"));
  const set = (orgId: string, status: string) => ({ action: "set_org_status", orgId, status });
  return (
    <>
      <PageHeader title="Organisations" lead="Confirm that an organisation is real before it can search and contact candidates." />
      {list.length === 0 ? <EmptyState icon={Building2} title="No organisations yet"><T>They appear when a recruiter registers one.</T></EmptyState> : (
        <div className="rounded-lg border bg-card">
          <Table>
            <TableHeader><TableRow><TableHead><T>Organisation</T></TableHead><TableHead><T>Website</T></TableHead><TableHead><T>Members</T></TableHead><TableHead><T>Status</T></TableHead><TableHead><T>Created</T></TableHead><TableHead><span className="sr-only"><T>Action</T></span></TableHead></TableRow></TableHeader>
            <TableBody>{list.map((o) => (
              <TableRow key={o.id}>
                <TableCell><span className="flex items-center gap-2 font-medium text-ink">{o.name}{o.is_demo && <DemoTag />}</span></TableCell>
                <TableCell>{o.website ? <a href={o.website} target="_blank" rel="noreferrer" className="text-primary underline-offset-4 hover:underline">{o.website}</a> : <T>None</T>}</TableCell>
                <TableCell>{o.employer_members.length}</TableCell><TableCell><T>{LABEL[o.status]}</T></TableCell><TableCell><T>{formatDate(o.created_at)}</T></TableCell>
                <TableCell className="space-x-2 text-right">
                  {o.status !== "verified" && <ActionButton size="sm" path="/api/admin" body={set(o.id, "verified")} success={`${o.name} confirmed`} aria-label={`Confirm ${o.name}`}><T>Confirm</T></ActionButton>}
                  {o.status !== "suspended" && <ConfirmAction trigger={<Button size="sm" variant="destructive" aria-label={`Suspend ${o.name}`}><T>Suspend</T></Button>} title={`Suspend ${o.name}?`} description="Its members lose access to every card at once. You can confirm the organisation again later." confirm="Suspend" path="/api/admin" body={set(o.id, "suspended")} success={`${o.name} suspended`} />}
                </TableCell>
              </TableRow>
            ))}</TableBody>
          </Table>
        </div>
      )}
    </>
  );
}
