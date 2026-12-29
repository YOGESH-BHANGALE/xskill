"use client";

import { useState } from "react";
import { ExpirySelect } from "@/components/forms/expiry-select";
import { IdentityFieldPicker } from "@/components/forms/identity-fields";
import { PendingButton } from "@/components/shared/pending-button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAction } from "@/hooks/use-action";
import type { IdentityField } from "@/types/domain";

export function GrantForm({ cards, employers, initialCard }: { cards: { id: string; title: string }[]; employers: { id: string; name: string }[]; initialCard?: string }) {
  const { run, pending } = useAction();
  const [cardId, setCard] = useState(initialCard ?? (cards.length === 1 ? cards[0]!.id : ""));
  const [orgId, setOrg] = useState("");
  const [fields, setFields] = useState<IdentityField[]>([]);
  const [days, setDays] = useState<number | null>(30);
  return (
    <form method="post" className="space-y-5" onSubmit={(e) => { e.preventDefault(); void run("/api/access-grants", { body: { cardId, orgId, fields, expiresInDays: days } }, { success: "Access given", onSuccess: () => { setOrg(""); setFields([]); } }); }}>
      <div className="grid gap-4 md:grid-cols-3">
        <div className="space-y-1.5"><Label htmlFor="grant-card">Card</Label>
          <Select value={cardId} onValueChange={setCard}><SelectTrigger id="grant-card" className="w-full"><SelectValue placeholder="Choose a card" /></SelectTrigger><SelectContent>{cards.map((c) => <SelectItem key={c.id} value={c.id}>{c.title}</SelectItem>)}</SelectContent></Select>
        </div>
        <div className="space-y-1.5"><Label htmlFor="grant-org">Employer</Label>
          <Select value={orgId} onValueChange={setOrg}><SelectTrigger id="grant-org" className="w-full"><SelectValue placeholder="Choose an employer" /></SelectTrigger><SelectContent>{employers.map((o) => <SelectItem key={o.id} value={o.id}>{o.name}</SelectItem>)}</SelectContent></Select>
        </div>
        <ExpirySelect id="grant-expiry" label="Access lasts" value={days} onChange={setDays} />
      </div>
      <IdentityFieldPicker legend="Identity details to include" value={fields} onChange={setFields} />
      <p className="text-sm text-muted-foreground">{fields.length === 0 ? "This employer will see the card and nothing about who you are." : "Only this employer will see the details you ticked."}</p>
      <PendingButton type="submit" pending={pending} disabled={!cardId || !orgId}>Give access</PendingButton>
    </form>
  );
}
