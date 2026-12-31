"use client";

import { FileSignature } from "lucide-react";
import { useRouter } from "next/navigation";
import { PendingButton } from "@/components/shared/pending-button";
import { useAction } from "@/hooks/use-action";
import { useTranslator } from "@/lib/i18n/client";

export function ApprovalActions({ cardId, version, status, canApprove }: { cardId: string; version: number; status: "draft" | "approved"; canApprove: boolean }) {
  const { t } = useTranslator();
  const router = useRouter();
  const { run, pending } = useAction();
  const sign = () => run(`/api/cards/${cardId}/sign`, { body: { version } }, { success: "Card signed. You can share it now.", onError: () => router.refresh() });
  // Approval is stored first. If signing then fails, the page offers "Sign card" on its own.
  const approveAndSign = async () => {
    let approved = false;
    await run(`/api/cards/${cardId}/approve`, { body: { version, approve: true } }, { refresh: false, onSuccess: () => { approved = true; } });
    if (approved) await sign();
  };
  return (
    <div className="flex flex-wrap gap-3">
      {status === "draft"
        ? <PendingButton size="lg" pending={pending} disabled={!canApprove} onClick={approveAndSign}><FileSignature aria-hidden />{t("cards.approve")}</PendingButton>
        : <PendingButton size="lg" pending={pending} onClick={sign}><FileSignature aria-hidden />{t("cards.sign")}</PendingButton>}
      {status === "draft" && <PendingButton size="lg" variant="outline" pending={pending} onClick={() => run(`/api/cards/${cardId}/approve`, { body: { version, approve: false } }, { success: "Draft rejected", ...(version === 1 ? { refresh: false, onSuccess: () => router.push("/dashboard/cards") } : {}) })}>{t("cards.reject")}</PendingButton>}
    </div>
  );
}
