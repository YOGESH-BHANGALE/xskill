"use client";

import { Switch } from "@/components/ui/switch";
import { useAction } from "@/hooks/use-action";

export function ListingSwitch({ cardId, listed }: { cardId: string; listed: boolean }) {
  const { run, pending } = useAction();
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4">
      <span><span className="block font-medium text-ink">Let employers find this card</span><span className="block text-sm text-muted-foreground">Confirmed employers can see it in search, without your identity.</span></span>
      <Switch checked={listed} disabled={pending} aria-label="Let employers find this card" onCheckedChange={(on) => run(`/api/cards/${cardId}/listing`, { body: { listed: on } }, { success: on ? "Card is now in search" : "Card removed from search" })} />
    </label>
  );
}
