"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { FormMessage } from "@/components/forms/auth-forms";
import { Field } from "@/components/forms/field";
import { ConfirmAction } from "@/components/shared/confirm-action";
import { Panel } from "@/components/shared/page";
import { PendingButton } from "@/components/shared/pending-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { changePassword, signOut } from "@/lib/auth/actions";
import { changePasswordSchema, type ChangePassword } from "@/lib/validation/schemas";
import { T, useTr } from "@/lib/i18n/text";

export function AccountSettings({ deletes, hasPassword }: { deletes: string; hasPassword: boolean }) {
  const router = useRouter();
  const tr = useTr();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const [typed, setTyped] = useState("");
  const form = useForm<ChangePassword>({ resolver: zodResolver(changePasswordSchema), defaultValues: { current: "", password: "", confirm: "" } });
  const e = form.formState.errors;
  return (
    <>
      <Panel title="Password">
        {!hasPassword ? <p className="max-w-prose text-muted-foreground"><T>You sign in with Google. To use a password as well, choose Forgot password on the sign-in page.</T></p> : <form method="post" noValidate className="max-w-sm space-y-5" onSubmit={form.handleSubmit((v) => start(async () => {
          const r = await changePassword(v);
          setError(r.error);
          if (!r.error) { form.reset(); toast.success(tr("Password changed. Other devices were signed out.")); }
        }))}>
          <FormMessage result={{ error }} />
          <Field id="current" label="Current password" error={e.current?.message}>{(p) => <Input {...p} type="password" autoComplete="current-password" {...form.register("current")} />}</Field>
          <Field id="password" label="New password" hint="At least 10 characters." error={e.password?.message}>{(p) => <Input {...p} type="password" autoComplete="new-password" {...form.register("password")} />}</Field>
          <Field id="confirm" label="Repeat new password" error={e.confirm?.message}>{(p) => <Input {...p} type="password" autoComplete="new-password" {...form.register("confirm")} />}</Field>
          <PendingButton type="submit" pending={pending}><T>Change password</T></PendingButton>
        </form>}
      </Panel>
      <Panel title="Devices"><p className="mb-4 text-muted-foreground"><T>Sign out here and everywhere else you are signed in.</T></p><Button variant="outline" onClick={() => void signOut("global")}><T>Sign out of all devices</T></Button></Panel>
      <Panel title="Delete account">
        <p className="mb-4 max-w-prose text-muted-foreground"><T>{deletes}</T></p>
        <div className="max-w-sm space-y-4">
          <div className="space-y-1.5"><Label htmlFor="confirm-delete"><T>Type DELETE to continue</T></Label><Input id="confirm-delete" autoComplete="off" value={typed} onChange={(ev) => setTyped(ev.target.value)} /></div>
          <ConfirmAction trigger={<Button variant="destructive" disabled={typed !== "DELETE"}><T>Delete my account</T></Button>} title="Delete your account for good?" description="This cannot be undone." confirm="Delete account" path="/api/profile" method="DELETE" success="Account deleted" onDone={() => router.replace("/")} />
        </div>
      </Panel>
    </>
  );
}
