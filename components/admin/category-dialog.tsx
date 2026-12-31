"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { Field } from "@/components/forms/field";
import { PendingButton } from "@/components/shared/pending-button";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/hooks/use-action";
import { categorySchema } from "@/lib/validation/schemas";
import { T } from "@/lib/i18n/text";

type Values = z.input<typeof categorySchema>;
export function CategoryDialog({ initial }: { initial?: Omit<Values, "action"> }) {
  const [open, setOpen] = useState(false);
  const form = useForm({ resolver: zodResolver(categorySchema), values: { action: "save_category" as const, ...(initial ?? { id: null, slug: "", name: "", nameMr: "", description: "", active: true }) } });
  const { run, pending } = useAction();
  const e = form.formState.errors;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size={initial ? "sm" : "default"} variant={initial ? "outline" : "default"} aria-label={initial ? `Edit ${initial.name}` : undefined}><T>{initial ? "Edit" : "Add category"}</T></Button></DialogTrigger>
      <DialogContent>
        <form method="post" noValidate className="space-y-5" onSubmit={form.handleSubmit((v) => run("/api/admin", { body: v }, { success: "Category saved", onSuccess: () => { setOpen(false); if (!initial) form.reset(); } }))}>
          <DialogHeader><DialogTitle><T>{initial ? "Edit category" : "Add category"}</T></DialogTitle><DialogDescription><T>Categories group skills in employer search.</T></DialogDescription></DialogHeader>
          <Field id="cat-name" label="Name" error={e.name?.message}>{(p) => <Input {...p} {...form.register("name")} />}</Field>
          <Field id="cat-mr" label="Name in Marathi" error={e.nameMr?.message}>{(p) => <Input {...p} lang="mr" {...form.register("nameMr")} />}</Field>
          <Field id="cat-slug" label="Short code" hint={initial ? "The code cannot be changed later." : undefined} error={e.slug?.message}>{(p) => <Input {...p} readOnly={!!initial} className="font-mono read-only:opacity-60" {...form.register("slug")} />}</Field>
          <Field id="cat-desc" label="Description" optional error={e.description?.message}>{(p) => <Textarea {...p} {...form.register("description")} />}</Field>
          <label className="flex items-center gap-2.5 text-sm"><input type="checkbox" className="size-4 accent-[var(--primary)]" {...form.register("active")} /><T>Active</T></label>
          <DialogFooter><PendingButton type="submit" pending={pending}><T>Save category</T></PendingButton></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
