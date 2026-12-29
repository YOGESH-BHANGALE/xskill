import { Building2 } from "lucide-react";
import type { Metadata } from "next";
import { ActionButton } from "@/components/dashboard/action-button";
import { EmptyState, PageHeader } from "@/components/shared/page";
import { DemoTag } from "@/components/shared/status";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requirePageActor } from "@/lib/auth/session";
import { formatDate } from "@/lib/format";
import { listOrganisations } from "@/services/admin/service";

export const metadata: Metadata = { title: "Organisations" };
const LABEL = { pending: "Waiting", verified: "Confirmed", suspended: "Suspended" };

export default async function OrganisationsPage() {
  const list = await listOrganisations(await requirePageActor("admin"));
  const set = (orgId: string, status: string) => ({ action: "set_org_status", orgId, status });
  return (
    <>
      <PageHeader title="Organisations" lead="Confirm that an organisation is real before it can search and contact candidates." />
      {list.length === 0 ? <EmptyState icon={Building2} title="No organisations yet">They appear when a recruiter registers one.</EmptyState> : (
        <div className="rounded-lg border">
          <Table>
            <TableHeader><TableRow><TableHead>Organisation</TableHead><TableHead>Website</TableHead><TableHead>Members</TableHead><TableHead>Status</TableHead><TableHead>Created</TableHead><TableHead><span className="sr-only">Action</span></TableHead></TableRow></TableHeader>
            <TableBody>{list.map((o) => (
              <TableRow key={o.id}>
                <TableCell><span className="flex items-center gap-2 font-medium text-ink">{o.name}{o.is_demo && <DemoTag />}</span></TableCell>
                <TableCell>{o.website ? <a href={o.website} target="_blank" rel="noreferrer" className="text-primary underline-offset-4 hover:underline">{o.website}</a> : "None"}</TableCell>
                <TableCell>{o.employer_members.length}</TableCell><TableCell>{LABEL[o.status]}</TableCell><TableCell>{formatDate(o.created_at)}</TableCell>
                <TableCell className="space-x-2 text-right">
                  {o.status !== "verified" && <ActionButton size="sm" path="/api/admin" body={set(o.id, "verified")} success={`${o.name} confirmed`} aria-label={`Confirm ${o.name}`}>Confirm</ActionButton>}
                  {o.status !== "suspended" && <ActionButton size="sm" variant="destructive" path="/api/admin" body={set(o.id, "suspended")} success={`${o.name} suspended`} aria-label={`Suspend ${o.name}`}>Suspend</ActionButton>}
                </TableCell>
              </TableRow>
            ))}</TableBody>
          </Table>
        </div>
      )}
    </>
  );
}
