"use client";

import { ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { FormMessage } from "@/components/forms/auth-forms";
import { PendingButton } from "@/components/shared/pending-button";
import { chooseRole, finishOnboarding, type FormResult } from "@/lib/auth/actions";
import { T } from "@/lib/i18n/text";

export function RoleChoice() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [result, setResult] = useState<FormResult>({});
  const pick = (role: string) => start(async () => {
    const r = await chooseRole(role);
    setResult(r);
    if (!r.error) router.refresh();
  });
  return (
    <div className="space-y-4">
      <FormMessage result={result} />
      <div className="grid gap-3 sm:grid-cols-2">
        {([["candidate", "I want to show my skills", "Turn work sessions into skill cards."], ["recruiter", "I want to find and verify people", "Search cards and check signatures."]] as const).map(([role, title, body]) => (
          <button key={role} type="button" disabled={pending} onClick={() => pick(role)} className="rounded-lg border border-input bg-card p-5 text-left transition-colors hover:border-primary hover:bg-primary-soft focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:opacity-60">
            <span className="block font-semibold text-ink"><T>{title}</T></span><span className="mt-1 block text-muted-foreground"><T>{body}</T></span>
          </button>
        ))}
      </div>
    </div>
  );
}
export function FinishOnboarding({ label }: { label: string }) {
  const [pending, start] = useTransition();
  return <PendingButton size="lg" pending={pending} onClick={() => start(() => finishOnboarding())}><T>{label}</T><ArrowRight aria-hidden /></PendingButton>;
}
