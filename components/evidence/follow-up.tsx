"use client";

import { Search } from "lucide-react";
import { toast } from "sonner";
import { PendingButton } from "@/components/shared/pending-button";
import { useAction } from "@/hooks/use-action";
import { T, useTr } from "@/lib/i18n/text";

/** The paused agent asks for one item. The candidate allows that one read, or does not. */
export function FollowUp({ claimId }: { claimId: string }) {
  const tr = useTr();
  const { run, pending } = useAction<{ outcome: string }>();
  const ask = () => run(`/api/claims/${claimId}/follow-up`, { body: {} }, {
    onSuccess: ({ outcome }) => (outcome === "needs_context" ? toast.info(tr("The source has nothing more on this yet.")) : toast.success(tr("Found. The claim was checked again."))),
  });
  return (
    <div className="space-y-3 rounded-md border border-primary/30 p-4">
      <div><p className="font-medium text-ink"><T>Let Xskill look for just this one item</T></p><p className="mt-0.5 text-sm text-muted-foreground"><T>It adds only what this check needs, then checks again by itself. Saying no is fine.</T></p></div>
      <PendingButton pending={pending} onClick={ask}><Search aria-hidden /><T>Yes, look for it</T></PendingButton>
    </div>
  );
}
