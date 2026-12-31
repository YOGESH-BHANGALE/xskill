"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { Field } from "@/components/forms/field";
import { PendingButton } from "@/components/shared/pending-button";
import { Input } from "@/components/ui/input";
import { useAction } from "@/hooks/use-action";
import { useTranslator } from "@/lib/i18n/client";
import { profileSchema } from "@/lib/validation/schemas";
import { T } from "@/lib/i18n/text";

type Values = z.input<typeof profileSchema>;
export function ProfileForm({ initial, email }: { initial: Values; email: string }) {
  const { t, locale } = useTranslator();
  const form = useForm({ resolver: zodResolver(profileSchema), defaultValues: initial });
  const { run, pending } = useAction();
  const e = form.formState.errors;
  return (
    <form method="post" noValidate className="max-w-2xl space-y-8" onSubmit={form.handleSubmit((v) => run("/api/profile", { body: { ...v, locale } }, { success: "Profile saved" }))}>
      <section className="space-y-5 rounded-lg border p-5">
        <div><h2 className="font-semibold"><T>Shown to employers</T></h2><p className="text-sm text-muted-foreground"><T>Appears next to your cards. Leave out anything that identifies you.</T></p></div>
        <Field id="headline" label="Headline" optional error={e.headline?.message}>{(p) => <Input {...p} placeholder="Backend work, APIs and testing" {...form.register("headline")} />}</Field>
      </section>
      <section className="space-y-5 rounded-lg border p-5">
        <div><h2 className="font-semibold"><T>Private identity</T></h2><p className="text-sm text-muted-foreground"><T>Stored separately. An employer sees a field only if you share that field with them.</T></p></div>
        <Field id="full_name" label={t("identity.full_name")} optional error={e.full_name?.message}>{(p) => <Input {...p} autoComplete="name" {...form.register("full_name")} />}</Field>
        <Field id="email" label={t("identity.email")} hint="Used to sign in.">{(p) => <Input {...p} value={email} readOnly className="bg-surface" />}</Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field id="phone" label={t("identity.phone")} optional error={e.phone?.message}>{(p) => <Input {...p} type="tel" autoComplete="tel" {...form.register("phone")} />}</Field>
          <Field id="location" label={t("identity.location")} optional error={e.location?.message}>{(p) => <Input {...p} {...form.register("location")} />}</Field>
        </div>
        <Field id="college" label={t("identity.college")} optional hint="Never used for search or ranking." error={e.college?.message}>{(p) => <Input {...p} {...form.register("college")} />}</Field>
      </section>
      <PendingButton type="submit" pending={pending}>{t("common.save")}</PendingButton>
    </form>
  );
}
