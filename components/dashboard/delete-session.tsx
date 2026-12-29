"use client";

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { ConfirmAction } from "@/components/shared/confirm-action";
import { Button } from "@/components/ui/button";
import { T } from "@/lib/i18n/text";

export function DeleteSession({ id, icon }: { id: string; icon: ReactNode }) {
  const router = useRouter();
  return (
    <ConfirmAction trigger={<Button variant="destructive">{icon}<T>Delete session data</T></Button>} title="Delete this session?"
      description="Its events, claims and unsigned drafts are removed for good. Cards you already signed stay valid until you revoke them."
      confirm="Delete session" path={`/api/sessions/${id}`} method="DELETE" success="Session deleted" onDone={() => { router.push("/dashboard/sessions"); router.refresh(); }} />
  );
}
