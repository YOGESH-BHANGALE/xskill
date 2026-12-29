"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ExpirySelect } from "@/components/forms/expiry-select";
import { PendingButton } from "@/components/shared/pending-button";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useAction } from "@/hooks/use-action";
import { T } from "@/lib/i18n/text";

export function CreateCardButton({ claimId, defaultExpiry, supported, label }: { claimId: string; defaultExpiry: number; supported: boolean; label: string }) {
  const router = useRouter();
  const { run, pending } = useAction<{ id: string }>();
  const [days, setDays] = useState<number | null>(defaultExpiry);
  return (
    <Dialog>
      <DialogTrigger asChild><Button variant={supported ? "default" : "outline"}><T>{supported ? label : "Create draft card"}</T></Button></DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle><T>Create a card from this claim</T></DialogTitle>
          <DialogDescription><T>{supported ? "You will review the draft before anything is signed." : "You can prepare a draft now. It cannot be approved or signed until the claim is supported."}</T></DialogDescription>
        </DialogHeader>
        <ExpirySelect id="card-expiry" label="Card is valid for" value={days} onChange={setDays} />
        <DialogFooter><PendingButton pending={pending} onClick={() => run("/api/cards", { body: { claimId, expiresInDays: days } }, { refresh: false, onSuccess: (d) => router.push(`/dashboard/cards/${d.id}`) })}><T>Create draft</T></PendingButton></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
