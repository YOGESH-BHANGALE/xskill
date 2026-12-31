"use client";

import { useState } from "react";
import { ConfirmAction } from "@/components/shared/confirm-action";
import { PendingButton } from "@/components/shared/pending-button";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useAction } from "@/hooks/use-action";
import type { Role } from "@/types/domain";
import { T } from "@/lib/i18n/text";

const ROLES: { role: Role; label: string; help: string }[] = [
  { role: "candidate", label: "Candidate", help: "Own sessions and cards" },
  { role: "recruiter", label: "Recruiter", help: "Employer workspace" },
  { role: "reviewer", label: "Reviewer", help: "Can take and decide cases" },
  { role: "admin", label: "Administrator", help: "Full access to this area" },
];
export function UserActions({ id, email, roles, status, self }: { id: string; email: string; roles: Role[]; status: "active" | "suspended"; self: boolean }) {
  const { run, pending } = useAction();
  const [open, setOpen] = useState(false);
  const suspend = status === "active";
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size="sm" variant="outline" aria-label={`Manage ${email}`}><T>Manage</T></Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle className="break-all">{email}</DialogTitle><DialogDescription><T>Changes apply at once and are written to the audit log.</T></DialogDescription></DialogHeader>
        <fieldset disabled={pending} className="divide-y border-y">
          <legend className="sr-only"><T>Roles</T></legend>
          {ROLES.map((r) => (
            <label key={r.role} className="flex cursor-pointer items-center gap-3 py-3">
              <Checkbox checked={roles.includes(r.role)} disabled={pending || (self && r.role === "admin")} aria-label={r.label} onCheckedChange={(on) => run("/api/admin", { body: { action: "set_role", userId: id, role: r.role, grant: on === true } }, { success: on === true ? `${r.label} role given` : `${r.label} role removed` })} />
              <span><span className="block text-sm font-medium text-ink"><T>{r.label}</T></span><span className="block text-sm text-muted-foreground"><T>{r.help}</T></span></span>
            </label>
          ))}
        </fieldset>
        {!self && (suspend ? (
          <ConfirmAction trigger={<Button variant="destructive" disabled={pending}><T>Suspend account</T></Button>} title="Suspend this account?" description="The person is signed out of everything at once and cannot sign in. You can reactivate the account later." confirm="Suspend account" path="/api/admin" body={{ action: "set_user_status", userId: id, status: "suspended" }} success="Account suspended" />
        ) : (
          <PendingButton variant="outline" pending={pending} onClick={() => run("/api/admin", { body: { action: "set_user_status", userId: id, status: "active" } }, { success: "Account active again", onSuccess: () => setOpen(false) })}><T>Reactivate account</T></PendingButton>
        ))}
      </DialogContent>
    </Dialog>
  );
}
