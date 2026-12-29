"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Field } from "@/components/forms/field";
import { PendingButton } from "@/components/shared/pending-button";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/hooks/use-action";
import { useTranslator } from "@/lib/i18n/client";
import { T } from "@/lib/i18n/text";

const schema = z.object({ body: z.string().trim().min(10, "Write at least 10 characters.").max(2000) });

export function ContextForm({ claimId, canDecline = true }: { claimId: string; canDecline?: boolean }) {
  const { t } = useTranslator();
  const form = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema), defaultValues: { body: "" } });
  const { run, pending } = useAction();
  const path = `/api/claims/${claimId}/context`;
  return (
    <form method="post" noValidate className="space-y-3" onSubmit={form.handleSubmit((v) => run(path, { body: { declined: false, body: v.body } }, { success: "Context sent to a reviewer", onSuccess: () => form.reset() }))}>
      <Field id={`context-${claimId}`} label={t("claim.provide")} hint="A reviewer reads this. Leave out names, passwords and code." error={form.formState.errors.body?.message}>
        {(p) => <Textarea {...p} {...form.register("body")} />}
      </Field>
      <div className="flex flex-wrap gap-2">
        <PendingButton type="submit" pending={pending}><T>Send to a reviewer</T></PendingButton>
        {canDecline && <Button type="button" variant="ghost" disabled={pending} onClick={() => run(path, { body: { declined: true } }, { success: "Declined. The claim stays unverified." })}>{t("claim.declineContext")}</Button>}
      </div>
    </form>
  );
}
