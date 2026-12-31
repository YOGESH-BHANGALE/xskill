"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { Field } from "@/components/forms/field";
import { PendingButton } from "@/components/shared/pending-button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/hooks/use-action";
import { organisationSchema } from "@/lib/validation/schemas";
import { T } from "@/lib/i18n/text";

type Values = z.input<typeof organisationSchema>;
export function OrganisationForm({ initial, submit, confirmed = false }: { initial?: Values; submit: string; confirmed?: boolean }) {
  const form = useForm({ resolver: zodResolver(organisationSchema), defaultValues: initial ?? { name: "", website: "", industry: "", description: "" } });
  const { run, pending } = useAction();
  const e = form.formState.errors;
  return (
    <form method="post" noValidate className="max-w-xl space-y-5" onSubmit={form.handleSubmit((v) => run("/api/organisation", { body: v }, { success: "Organisation saved" }))}>
      <Field id="name" label="Organisation name" hint={confirmed ? "Changing the name needs a new confirmation. Search closes until then." : undefined} error={e.name?.message}>{(p) => <Input {...p} autoComplete="organization" {...form.register("name")} />}</Field>
      <Field id="website" label="Website" optional error={e.website?.message}>{(p) => <Input {...p} type="url" placeholder="https://example.com" {...form.register("website")} />}</Field>
      <Field id="industry" label="Industry" optional error={e.industry?.message}>{(p) => <Input {...p} {...form.register("industry")} />}</Field>
      <Field id="description" label="What you do" optional hint="Candidates see this when you ask for access." error={e.description?.message}>{(p) => <Textarea {...p} {...form.register("description")} />}</Field>
      <PendingButton type="submit" pending={pending}><T>{submit}</T></PendingButton>
    </form>
  );
}
