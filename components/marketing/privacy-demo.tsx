"use client";

import { EyeOff, UserRound } from "lucide-react";
import { useState } from "react";
import { PendingButton } from "@/components/shared/pending-button";
import { ResultStatus } from "@/components/shared/status";
import { useAction } from "@/hooks/use-action";
import { translator } from "@/lib/i18n/dictionaries";
import type { EmployerView } from "@/services/demo";
import type { IdentityField } from "@/types/domain";

const t = translator("en");
export function PrivacyDemo() {
  const { run, pending } = useAction<EmployerView[]>();
  const [views, setViews] = useState<EmployerView[]>();
  return (
    <div className="space-y-6">
      <PendingButton pending={pending} onClick={() => run("/api/demo/privacy", { method: "POST" }, { refresh: false, onSuccess: setViews })}>Ask the server as both employers</PendingButton>
      {views && (
        <div className="grid gap-6 md:grid-cols-2" aria-live="polite">
          {views.map((v) => {
            const fields = Object.entries(v.identity ?? {}) as [IdentityField, string | null][];
            return (
              <section key={v.employer} aria-label={v.employer} className="rounded-lg border bg-card">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3.5"><h3 className="font-semibold">{v.employer}</h3>{v.cardResult && <ResultStatus result={v.cardResult} />}</div>
                <div className="space-y-4 p-5">
                  <p>{v.title ?? "No access to this card."}</p>
                  {fields.length ? <dl className="space-y-2 text-sm">{fields.map(([k, value]) => <div key={k} className="flex gap-3"><UserRound className="mt-0.5 size-4 text-muted-foreground" aria-hidden /><dt className="w-24 text-muted-foreground">{t(`identity.${k}`)}</dt><dd className="min-w-0 font-medium break-all text-ink">{value ?? "Not provided"}</dd></div>)}</dl>
                    : <p className="flex items-center gap-3 text-sm"><EyeOff className="size-4 text-muted-foreground" aria-hidden />Identity hidden. The server returned no identity fields.</p>}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
