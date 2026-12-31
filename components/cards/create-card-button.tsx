"use client";

import { ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ExpirySelect } from "@/components/forms/expiry-select";
import { PendingButton } from "@/components/shared/pending-button";
import { useAction } from "@/hooks/use-action";
import { T } from "@/lib/i18n/text";

/** One click makes the draft. Nothing is signed until the person has read it. */
export function CreateCardButton({ claimId, defaultExpiry, supported, label }: { claimId: string; defaultExpiry: number; supported: boolean; label: string }) {
  const router = useRouter();
  const { run, pending } = useAction<{ id: string }>();
  const [days, setDays] = useState<number | null>(defaultExpiry);
  return (
    <div className="flex w-full flex-wrap items-end gap-x-4 gap-y-3">
      <PendingButton size="lg" variant={supported ? "default" : "outline"} pending={pending} onClick={() => run("/api/cards", { body: { claimId, expiresInDays: days } }, { refresh: false, onSuccess: (d) => router.push(`/dashboard/cards/${d.id}`) })}><T>{supported ? label : "Create draft card"}</T><ArrowRight aria-hidden /></PendingButton>
      <div className="w-40"><ExpirySelect id={`expiry-${claimId}`} label="Card is valid for" value={days} onChange={setDays} /></div>
      <p className="basis-full text-sm text-muted-foreground"><T>{supported ? "You read the card first. Nothing is signed yet." : "You can prepare a draft now. It cannot be approved or signed until the claim is supported."}</T></p>
    </div>
  );
}
