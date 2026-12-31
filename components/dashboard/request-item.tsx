"use client";

import { useState } from "react";
import { ExpirySelect } from "@/components/forms/expiry-select";
import { IdentityFieldPicker } from "@/components/forms/identity-fields";
import { PendingButton } from "@/components/shared/pending-button";
import { useAction } from "@/hooks/use-action";
import type { IdentityField } from "@/types/domain";
import { T } from "@/lib/i18n/text";

/** The candidate can share fewer details than were asked for. Nothing is ticked in advance. */
export function RequestItem({ id, org, card, message, asked, date }: { id: string; org: string; card: string; message: string; asked: IdentityField[]; date: string }) {
  const { run, pending } = useAction();
  const [fields, setFields] = useState<IdentityField[]>([]);
  const [days, setDays] = useState<number | null>(30);
  const respond = (approve: boolean) => run(`/api/access-requests/${id}`, { body: { approve, fields: approve ? fields : [], expiresInDays: days } }, { success: approve ? "Access given" : "Request declined" });
  return (
    <li className="space-y-4 py-5 first:pt-0 last:pb-0">
      <div><p className="font-medium text-ink"><T>{`${org} asks about ${card}`}</T></p><p className="text-sm text-muted-foreground">{date}</p><blockquote className="mt-2 border-l-2 border-input pl-3 break-words text-foreground">{message}</blockquote></div>
      <div className="grid items-end gap-5 md:grid-cols-[1fr_200px]"><IdentityFieldPicker legend="Share these details" offer={asked} value={fields} onChange={setFields} /><ExpirySelect id={`expiry-${id}`} label="Access lasts" value={days} onChange={setDays} /></div>
      <div className="flex gap-2"><PendingButton pending={pending} disabled={fields.length === 0} onClick={() => respond(true)}><T>Share selected details</T></PendingButton><PendingButton variant="outline" pending={pending} onClick={() => respond(false)}><T>Decline</T></PendingButton></div>
    </li>
  );
}
