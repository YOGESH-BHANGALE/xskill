"use client";

import { useState } from "react";
import { ExpirySelect } from "@/components/forms/expiry-select";
import { PendingButton } from "@/components/shared/pending-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAction } from "@/hooks/use-action";
import { T } from "@/lib/i18n/text";

export function ShareLinkForm({ cardId }: { cardId: string }) {
  const { run, pending } = useAction();
  const [label, setLabel] = useState("");
  const [days, setDays] = useState<number | null>(30);
  return (
    <form method="post" className="space-y-4" onSubmit={(e) => { e.preventDefault(); void run(`/api/cards/${cardId}/share`, { body: { label, expiresInDays: days } }, { success: "Link created", onSuccess: () => setLabel("") }); }}>
      <div className="space-y-1.5"><Label htmlFor="link-label"><T>Name this link</T></Label><Input id="link-label" required maxLength={80} value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Application, December" /></div>
      <ExpirySelect id="link-expiry" label="Works for" value={days} onChange={setDays} />
      <PendingButton type="submit" className="w-full" pending={pending} disabled={!label.trim()}><T>Create link</T></PendingButton>
    </form>
  );
}
