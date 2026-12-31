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
import { T } from "@/lib/i18n/text";

const t = translator("en");
export function IdentityPanel({ cardId, shared, pending: waiting, declined, canAsk }: { cardId: string; shared: IdentityField[]; pending: boolean; declined: boolean; canAsk: boolean }) {
  const view = useAction<SharedIdentity>();
  const ask = useAction();
  const [identity, setIdentity] = useState<SharedIdentity>();
  const [fields, setFields] = useState<IdentityField[]>(["full_name", "email"]);
  const [message, setMessage] = useState("");
  return (
    <>
      <Panel title="Identity">
        {shared.length === 0 ? (
          <p className="text-sm text-muted-foreground"><T>Hidden. The candidate has not shared any identity details with your organisation.</T></p>
        ) : identity ? (
          <dl className="space-y-3 text-sm">{(Object.entries(identity) as [IdentityField, string | null][]).map(([k, v]) => <div key={k}><dt className="text-muted-foreground"><T>{t(`identity.${k}`)}</T></dt><dd className="font-medium break-words text-ink">{v || <T>Not provided</T>}</dd></div>)}</dl>
        ) : (
          <>
            <p className="mb-4 text-sm text-muted-foreground"><T>Shared with you: </T><T>{shared.map((f) => t(`identity.${f}`)).join(", ")}</T><T>. The candidate can see when you open them.</T></p>
            <PendingButton className="w-full" pending={view.pending} onClick={() => view.run(`/api/cards/${cardId}/identity`, { method: "POST" }, { refresh: false, onSuccess: setIdentity })}><Eye aria-hidden /><T>Show identity details</T></PendingButton>
          </>
        )}
      </Panel>
      {waiting ? (
        <Panel title="Access request"><p className="text-sm text-muted-foreground"><T>Your request is with the candidate.</T></p></Panel>
      ) : canAsk && declined ? (
        <Panel title="Access request"><p className="text-sm text-muted-foreground"><T>The candidate declined recently. You can ask again 30 days after their answer.</T></p></Panel>
      ) : canAsk && (
        <Panel title={shared.length ? "Ask for more details" : "Ask for access"}>
          <form method="post" className="space-y-5" onSubmit={(e) => { e.preventDefault(); void ask.run("/api/access-requests", { body: { cardId, fields, message } }, { success: "Request sent", onSuccess: () => setMessage("") }); }}>
            <IdentityFieldPicker legend="Details you need" value={fields} onChange={setFields} />
            <div className="space-y-1.5"><Label htmlFor="ask-message"><T>Message to the candidate</T></Label><Textarea id="ask-message" maxLength={600} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Say what the role is and why you want to talk." /></div>
            <PendingButton type="submit" className="w-full" pending={ask.pending} disabled={fields.length === 0 || message.trim().length < 10}><T>Send request</T></PendingButton>
          </form>
        </Panel>
      )}
    </>
  );
}
