import { Ban, CircleCheck } from "lucide-react";
import type { Metadata } from "next";
import { AdminSearch } from "@/components/admin/admin-search";
import { UserActions } from "@/components/admin/user-actions";
import { PageHeader, Pager } from "@/components/shared/page";
import { DemoTag, Status } from "@/components/shared/status";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requirePageActor } from "@/lib/auth/session";
import { formatDate, humanise } from "@/lib/format";
import { pageNumber } from "@/lib/validation/schemas";
import { ADMIN_PAGE, listUsers } from "@/services/admin/service";

export const metadata: Metadata = { title: "Users and roles" };

export default async function UsersPage({ searchParams }: PageProps<"/admin/users">) {
  const s = await searchParams;
  const q = typeof s.q === "string" ? s.q.slice(0, 80) : "";
  const page = pageNumber.parse(s.page);
  const actor = await requirePageActor("admin");
  const users = await listUsers(actor, q, page);
  return (
    <>
      <PageHeader title="Users and roles" lead="Reviewer and administrator roles can only be given here. Nobody can choose them when registering." />
      <AdminSearch action="/admin/users" value={q} label="Email or reference" />
      <div className="rounded-lg border">
        <Table>
          <TableHeader><TableRow><TableHead>User</TableHead><TableHead>Roles</TableHead><TableHead>Organisation</TableHead><TableHead>Status</TableHead><TableHead>Joined</TableHead><TableHead><span className="sr-only">Action</span></TableHead></TableRow></TableHeader>
          <TableBody>
            {users.map((u) => (
              <TableRow key={u.id}>
                <TableCell><span className="flex items-center gap-2 font-medium text-ink">{u.email}{u.is_demo && <DemoTag />}</span><span className="font-mono text-xs text-muted-foreground">{u.handle}</span></TableCell>
                <TableCell>{u.roles.map(humanise).join(", ") || "None"}</TableCell><TableCell>{u.organisation ?? ""}</TableCell>
                <TableCell>{u.status === "active" ? <Status tone="good" icon={CircleCheck}>Active</Status> : <Status tone="bad" icon={Ban}>Suspended</Status>}</TableCell>
                <TableCell>{formatDate(u.created_at)}</TableCell>
                <TableCell className="text-right"><UserActions id={u.id} email={u.email} roles={u.roles} status={u.status} self={u.id === actor.id} /></TableCell>
              </TableRow>
            ))}
            {users.length === 0 && <TableRow><TableCell colSpan={6} className="py-8 text-center text-muted-foreground">No users match.</TableCell></TableRow>}
          </TableBody>
        </Table>
      </div>
      <Pager page={page} total={users[0]?.total ?? 0} size={ADMIN_PAGE} href={(p) => `/admin/users?${new URLSearchParams({ q, page: String(p) })}`} />
    </>
  );
}
