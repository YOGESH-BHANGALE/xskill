"use client";

import { Check, LoaderCircle } from "lucide-react";
import { useState } from "react";
import { PendingButton } from "@/components/shared/pending-button";
import { EvidenceTimelineSkeleton } from "@/components/shared/skeletons";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useAction } from "@/hooks/use-action";
import { cn } from "@/lib/utils";
import { useTranslator } from "@/lib/i18n/client";
import { EVENT_TYPES, PURPOSES, type EventType, type Purpose } from "@/types/domain";
import { T } from "@/lib/i18n/text";

export function ConsentForm({ sessionId, aiService, initialPurpose, initialTypes, canDecline = true }: { sessionId: string; aiService: string | null; initialPurpose?: Purpose; initialTypes?: EventType[]; canDecline?: boolean }) {
  const { t } = useTranslator();
  const { run, pending } = useAction<{ claims: { title: string }[] }>();
  const [purpose, setPurpose] = useState<Purpose | "">(initialPurpose ?? "");
  // Idle time adds nothing to a claim, so it is not preselected.
  const [types, setTypes] = useState<EventType[]>(initialTypes?.length ? initialTypes : EVENT_TYPES.filter((x) => x !== "idle"));
  const [agreed, setAgreed] = useState(false);
  const [processing, setProcessing] = useState(false);
  const path = `/api/sessions/${sessionId}/process`;

  if (pending && processing) {
    return (
      <div role="status">
        <p className="mb-5 flex items-center gap-2.5 font-medium text-ink"><LoaderCircle className="size-4 animate-spin text-primary" aria-hidden /><T>Looking for skills in your work. This takes a few seconds.</T></p>
        <EvidenceTimelineSkeleton />
      </div>
    );
  }
  return (
    <form method="post" className="space-y-7" onSubmit={(e) => {
      e.preventDefault();
      setProcessing(true);
      window.scrollTo({ top: 0 }); // the result appears at the top of the page
      void run(path, { body: { granted: true, purpose, eventTypes: types } }, { success: "Finished. Your result is ready.", onError: () => setProcessing(false) });
    }}>
      <fieldset>
        <legend className="font-semibold text-ink">{t("consent.purpose")}</legend>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {PURPOSES.map((p) => (
            <label key={p} className="flex cursor-pointer items-center gap-3 rounded-md border border-input bg-background px-4 py-3 text-sm font-medium transition-colors hover:border-primary has-checked:border-primary has-checked:bg-primary-soft has-focus-visible:ring-3 has-focus-visible:ring-ring/50">
              <input type="radio" name={`purpose-${sessionId}`} className="size-4 accent-primary outline-none" checked={purpose === p} onChange={() => setPurpose(p)} />{t(`purpose.${p}`)}
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <h3 className="font-semibold text-ink">{t("consent.types")}</h3>
        <ul className="mt-3 flex flex-wrap gap-2">{EVENT_TYPES.filter((x) => types.includes(x)).map((x) => <li key={x} className="flex items-center gap-1.5 rounded-sm bg-primary-soft px-3 py-1 text-sm text-primary"><Check className="size-3.5" aria-hidden />{t(`event.${x}`)}</li>)}</ul>
        <p className="mt-3 text-sm text-muted-foreground"><T>Never your code, file names, messages or commands.</T></p>
        {aiService && <p className="mt-1 text-sm text-muted-foreground"><T>{`An AI service (${aiService}) also receives these items, to help with questions and wording. It does not decide the result.`}</T></p>}
        <details className="mt-3">
          <summary className="w-fit cursor-pointer rounded-sm text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-primary"><T>Change what is read</T></summary>
          <fieldset className="mt-3 grid gap-x-8 md:grid-cols-2">
            <legend className="sr-only">{t("consent.types")}</legend>
            {EVENT_TYPES.map((type) => (
              <label key={type} className="flex cursor-pointer gap-3 border-t py-3">
                <Checkbox className="mt-1" checked={types.includes(type)} onCheckedChange={(on) => setTypes((cur) => (on === true ? [...cur, type] : cur.filter((x) => x !== type)))} aria-label={t(`event.${type}`)} />
                <span><span className="block text-sm font-medium text-ink">{t(`event.${type}`)}</span><span className="block text-sm text-muted-foreground">{t(`eventHelp.${type}`)}</span></span>
              </label>
            ))}
          </fieldset>
        </details>
      </div>
      <label className="flex cursor-pointer gap-3 rounded-md border border-input bg-surface p-4">
        <Checkbox className="mt-1 bg-background" checked={agreed} onCheckedChange={(v) => setAgreed(v === true)} aria-label={t("consent.agree")} />
        <span>{t("consent.agree")}</span>
      </label>
      <div className="flex flex-wrap gap-3">
        <PendingButton type="submit" size="lg" pending={pending} disabled={!agreed || !purpose || types.length === 0}>{t("consent.start")}</PendingButton>
        {canDecline && <Button type="button" size="lg" variant="outline" disabled={pending} onClick={() => run(path, { body: { granted: false } }, { success: t("consent.declined") })}>{t("consent.decline")}</Button>}
      </div>
      {/* Keeps its space when it is not needed, so that the buttons do not move under the pointer. */}
      <p className={cn("-mt-4 text-sm text-muted-foreground", agreed && purpose && types.length > 0 && "invisible")}><T>{types.length === 0 ? "Choose at least one thing Xskill may read." : "Choose a purpose and tick the box to continue."}</T></p>
    </form>
  );
}
