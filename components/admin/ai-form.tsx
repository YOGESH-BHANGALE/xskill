"use client";

import { useState } from "react";
import { PendingButton } from "@/components/shared/pending-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAction } from "@/hooks/use-action";

export function AiForm({ options, provider, model }: { options: { id: string; label: string; detail: string; configured: boolean }[]; provider: string; model: string }) {
  const [p, setP] = useState(provider);
  const [m, setM] = useState(model);
  const { run, pending } = useAction();
  return (
    <form method="post" className="max-w-2xl space-y-6" onSubmit={(e) => { e.preventDefault(); void run("/api/admin", { body: { action: "save_ai", provider: p, model: p === "template" ? "" : m } }, { success: "AI provider saved" }); }}>
      <fieldset>
        <legend className="sr-only">Provider</legend>
        <div className="divide-y rounded-lg border">
          {options.map((o) => (
            <label key={o.id} className="flex cursor-pointer items-start gap-3 px-5 py-4 has-disabled:cursor-not-allowed">
              <input type="radio" name="provider" value={o.id} checked={p === o.id} disabled={!o.configured} onChange={() => setP(o.id)} className="mt-1 accent-[var(--primary)]" />
              <span><span className="block font-medium text-ink">{o.label}{!o.configured && <span className="font-normal text-muted-foreground"> (not configured)</span>}</span><span className="block text-sm text-muted-foreground">{o.detail}</span></span>
            </label>
          ))}
        </div>
      </fieldset>
      {p !== "template" && <div className="space-y-1.5"><Label htmlFor="model">Model name</Label><Input id="model" value={m} onChange={(e) => setM(e.target.value)} className="font-mono" placeholder="Leave empty for the default" /></div>}
      <PendingButton type="submit" pending={pending}>Save</PendingButton>
    </form>
  );
}
