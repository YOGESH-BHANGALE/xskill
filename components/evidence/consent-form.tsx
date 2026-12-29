"use client";

import { LoaderCircle } from "lucide-react";
import { useState } from "react";
import { PendingButton } from "@/components/shared/pending-button";
import { EvidenceTimelineSkeleton } from "@/components/shared/skeletons";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAction } from "@/hooks/use-action";
import { useTranslator } from "@/lib/i18n/client";
import { EVENT_TYPES, PURPOSES, type EventType, type Purpose } from "@/types/domain";
import { T } from "@/lib/i18n/text";

export function ConsentForm({ sessionId, initialPurpose, initialTypes, canDecline = true }: { sessionId: string; initialPurpose?: Purpose; initialTypes?: EventType[]; canDecline?: boolean }) {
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
        <p className="mb-5 flex items-center gap-2.5 font-medium text-ink"><LoaderCircle className="size-4 animate-spin text-primary" aria-hidden /><T>Reading the agreed events, drafting claims and running checks</T></p>
        <EvidenceTimelineSkeleton />
      </div>
    );
  }
  return (
    <form method="post" className="space-y-7" onSubmit={(e) => {
      e.preventDefault();
      setProcessing(true);
      void run(path, { body: { granted: true, purpose, eventTypes: types } }, { success: "Session processed", onError: () => setProcessing(false) });
    }}>
      <div className="max-w-xs space-y-1.5">
        <Label htmlFor="purpose">{t("consent.purpose")}</Label>
        <Select value={purpose} onValueChange={(v) => setPurpose(v as Purpose)}>
          <SelectTrigger id="purpose" className="w-full"><SelectValue placeholder={<T>Choose a purpose</T>} /></SelectTrigger>
          <SelectContent>{PURPOSES.map((p) => <SelectItem key={p} value={p}>{t(`purpose.${p}`)}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <fieldset>
        <legend className="text-sm font-medium">{t("consent.types")}</legend>
        <div className="mt-2 grid gap-x-8 md:grid-cols-2">
          {EVENT_TYPES.map((type) => (
            <label key={type} className="flex cursor-pointer gap-3 border-t py-3">
              <Checkbox className="mt-1" checked={types.includes(type)} onCheckedChange={(on) => setTypes((cur) => (on === true ? [...cur, type] : cur.filter((x) => x !== type)))} aria-label={t(`event.${type}`)} />
              <span><span className="block text-sm font-medium text-ink">{t(`event.${type}`)}</span><span className="block text-sm text-muted-foreground">{t(`eventHelp.${type}`)}</span></span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="flex cursor-pointer gap-3 rounded-md border border-input bg-surface p-4">
        <Checkbox className="mt-1 bg-background" checked={agreed} onCheckedChange={(v) => setAgreed(v === true)} aria-label={t("consent.agree")} />
        <span>{t("consent.agree")}</span>
      </label>
      <div className="flex flex-wrap gap-3">
        <PendingButton type="submit" pending={pending} disabled={!agreed || !purpose || types.length === 0}>{t("consent.start")}</PendingButton>
        {canDecline && <Button type="button" variant="outline" disabled={pending} onClick={() => run(path, { body: { granted: false } }, { success: t("consent.declined") })}>{t("consent.decline")}</Button>}
      </div>
    </form>
  );
}
