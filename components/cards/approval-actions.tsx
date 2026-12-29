"use client";

import { FileSignature } from "lucide-react";
import { PendingButton } from "@/components/shared/pending-button";
import { useAction } from "@/hooks/use-action";
import { useTranslator } from "@/lib/i18n/client";

export function ApprovalActions({ cardId, version, status, canApprove }: { cardId: string; version: number; status: "draft" | "approved"; canApprove: boolean }) {
  const { t } = useTranslator();
  const { run, pending } = useAction();
  const approve = (yes: boolean) => run(`/api/cards/${cardId}/approve`, { body: { version, approve: yes } }, { success: yes ? "Version approved. You can sign it now." : "Draft rejected" });
  return (
    <div className="flex flex-wrap gap-2">
      {status === "draft" ? (
        <PendingButton pending={pending} disabled={!canApprove} onClick={() => approve(true)}>{t("cards.approve")}</PendingButton>
      ) : (
        <PendingButton pending={pending} onClick={() => run(`/api/cards/${cardId}/sign`, { body: { version } }, { success: "Card signed" })}><FileSignature aria-hidden />{t("cards.sign")}</PendingButton>
      )}
      {status === "draft" && <PendingButton variant="outline" pending={pending} onClick={() => approve(false)}>{t("cards.reject")}</PendingButton>}
    </div>
  );
}
