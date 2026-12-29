"use client";

import { Eye } from "lucide-react";
import { useState } from "react";
import { IdentityFieldPicker } from "@/components/forms/identity-fields";
import { Panel } from "@/components/shared/page";
import { PendingButton } from "@/components/shared/pending-button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/hooks/use-action";
import { translator } from "@/lib/i18n/dictionaries";
import type { IdentityField, SharedIdentity } from "@/types/domain";

const t = translator("en");
export function IdentityPanel({ cardId, shared, pending: waiting, canAsk }: { cardId: string; shared: IdentityField[]; pending: boolean; canAsk: boolean }) {
  const view = useAction<SharedIdentity>();
  const ask = useAction();
  const [identity, setIdentity] = useState<SharedIdentity>();
  const [fields, setFields] = useState<IdentityField[]>(["full_name", "email"]);
  const [message, setMessage] = useState("");
  return (
    <>
      <Panel title="Identity">
        {shared.length === 0 ? (
          <p className="text-sm text-muted-foreground">Hidden. The candidate has not shared any identity details with your organisation.</p>
        ) : identity ? (
          <dl className="space-y-3 text-sm">{(Object.entries(identity) as [IdentityField, string | null][]).map(([k, v]) => <div key={k}><dt className="text-muted-foreground">{t(`identity.${k}`)}</dt><dd className="font-medium break-words text-ink">{v || "Not provided"}</dd></div>)}</dl>
        ) : (
          <>
            <p className="mb-4 text-sm text-muted-foreground">Shared with you: {shared.map((f) => t(`identity.${f}`)).join(", ")}. The candidate can see when you open them.</p>
            <PendingButton className="w-full" pending={view.pending} onClick={() => view.run(`/api/cards/${cardId}/identity`, { method: "POST" }, { refresh: false, onSuccess: setIdentity })}><Eye aria-hidden />Show identity details</PendingButton>
          </>
        )}
      </Panel>
      {waiting ? (
        <Panel title="Access request"><p className="text-sm text-muted-foreground">Your request is with the candidate.</p></Panel>
      ) : canAsk && (
        <Panel title={shared.length ? "Ask for more details" : "Ask for access"}>
          <form method="post" className="space-y-5" onSubmit={(e) => { e.preventDefault(); void ask.run("/api/access-requests", { body: { cardId, fields, message } }, { success: "Request sent", onSuccess: () => setMessage("") }); }}>
            <IdentityFieldPicker legend="Details you need" value={fields} onChange={setFields} />
            <div className="space-y-1.5"><Label htmlFor="ask-message">Message to the candidate</Label><Textarea id="ask-message" maxLength={600} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Say what the role is and why you want to talk." /></div>
            <PendingButton type="submit" className="w-full" pending={ask.pending} disabled={fields.length === 0 || message.trim().length < 10}>Send request</PendingButton>
          </form>
        </Panel>
      )}
    </>
  );
}
