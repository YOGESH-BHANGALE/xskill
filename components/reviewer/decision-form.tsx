"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import type { z } from "zod";
import { Field } from "@/components/forms/field";
import { PendingButton } from "@/components/shared/pending-button";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/hooks/use-action";
import { decisionSchema } from "@/lib/validation/schemas";
import { T } from "@/lib/i18n/text";

type Values = z.input<typeof decisionSchema>;
const CHOICES: { value: Values["decision"]; label: string; help: string }[] = [
  { value: "support", label: "Support the claim", help: "The evidence is enough for the claim as written." },
  { value: "correct", label: "Correct the claim", help: "The evidence supports a narrower or different statement." },
  { value: "request_context", label: "Ask for context", help: "One specific item from the candidate would settle it." },
  { value: "reject", label: "Do not support", help: "The evidence does not support the claim." },
];

export function DecisionForm({ caseId, claim, appeal }: { caseId: string; claim: string; appeal: boolean }) {
  const form = useForm<Values>({ resolver: zodResolver(decisionSchema) as never, defaultValues: { reason: "", correctedText: claim, correctedTextMr: "" } });
  const { run, pending } = useAction();
  const e = form.formState.errors;
  const decision = useWatch({ control: form.control, name: "decision" });
  return (
    <form method="post" noValidate className="space-y-5" onSubmit={form.handleSubmit((v) => v.decision === "correct" && v.correctedText?.trim() === claim.trim() ? form.setError("correctedText", { message: "Change the wording, or choose to support the claim as it is." }, { shouldFocus: true }) : run(`/api/reviews/${caseId}/decision`, { body: v.decision === "correct" ? v : { ...v, correctedText: "", correctedTextMr: "" } }, { success: "Decision recorded" }))}>
      <fieldset>
        <legend className="sr-only"><T>Decision</T></legend>
        <div className="space-y-2">
          {CHOICES.filter((c) => !appeal || c.value !== "request_context").map((c) => (
            <label key={c.value} className="flex cursor-pointer gap-3 rounded-md border border-input px-3.5 py-3 has-checked:border-ink has-checked:bg-surface has-focus-visible:ring-3 has-focus-visible:ring-ring/50">
              <input type="radio" value={c.value} className="mt-1 accent-[var(--primary)]" {...form.register("decision")} />
              <span><span className="block text-sm font-medium text-ink"><T>{c.label}</T></span><span className="block text-sm text-muted-foreground"><T>{c.help}</T></span></span>
            </label>
          ))}
        </div>
        {e.decision && <p role="alert" className="mt-2 text-sm text-destructive"><T>Choose a decision.</T></p>}
      </fieldset>
      {decision === "correct" && (
        <>
          <Field id="correctedText" label="Corrected claim" error={e.correctedText?.message}>{(p) => <Textarea {...p} {...form.register("correctedText")} />}</Field>
          <Field id="correctedTextMr" label="Corrected claim in Marathi" optional hint="Without it, Marathi readers see the English text." error={e.correctedTextMr?.message}>{(p) => <Textarea {...p} lang="mr" {...form.register("correctedTextMr")} />}</Field>
        </>
      )}
      <Field id="reason" label={decision === "request_context" ? "What is missing" : "Reason"} hint="The candidate reads this. It is stored permanently." error={e.reason?.message}>{(p) => <Textarea {...p} {...form.register("reason")} />}</Field>
      <PendingButton type="submit" className="w-full" pending={pending}><T>Record decision</T></PendingButton>
    </form>
  );
}
