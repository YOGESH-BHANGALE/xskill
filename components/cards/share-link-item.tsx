"use client";

import { ExternalLink, QrCode } from "lucide-react";
import { ConfirmAction } from "@/components/shared/confirm-action";
import { CopyButton } from "@/components/shared/copy-button";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { T } from "@/lib/i18n/text";

export function ShareLinkItem({ id, label, url, qr, detail }: { id: string; label: string; url: string; qr: string; detail: string }) {
  return (
    <li className="space-y-2.5 py-4 first:pt-0 last:pb-0">
      <div><p className="font-medium break-words text-ink">{label}</p><p className="text-sm text-muted-foreground"><T>{detail}</T></p></div>
      <div className="flex flex-wrap gap-2">
        <CopyButton value={url} label="Copy link" />
        <Dialog>
          <DialogTrigger asChild><Button size="sm" variant="outline"><QrCode aria-hidden /><T>QR code</T></Button></DialogTrigger>
          <DialogContent className="sm:max-w-sm">
            <DialogHeader><DialogTitle>{label}</DialogTitle><DialogDescription><T>Scanning this opens the verification page. The signature is checked each time.</T></DialogDescription></DialogHeader>
            {/* eslint-disable-next-line @next/next/no-img-element -- a data URL has nothing to optimise */}
            <img src={qr} alt={`QR code for the link named ${label}`} width={320} height={320} className="mx-auto rounded-md border" />
            <Button asChild variant="outline"><a href={qr} download="xskill-card-qr.png"><T>Download image</T></a></Button>
          </DialogContent>
        </Dialog>
        <Button asChild size="sm" variant="outline"><a href={url} target="_blank" rel="noreferrer"><ExternalLink aria-hidden /><T>Open</T></a></Button>
        <ConfirmAction trigger={<Button size="sm" variant="destructive"><T>Revoke</T></Button>} title="Revoke this link?" description="Anyone opening it will see that no card is available. Other links keep working." confirm="Revoke link" path={`/api/share-links/${id}`} method="DELETE" success="Link revoked" />
      </div>
    </li>
  );
}
