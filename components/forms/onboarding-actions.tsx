"use client";

import { ArrowRight, BadgeCheck, Search } from "lucide-react";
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
      <div className="grid gap-4 sm:grid-cols-2">
        {([["candidate", "I want to show my skills", "Turn my own work into skill cards.", BadgeCheck], ["recruiter", "I want to check or find people", "Search by skill and see the proof", Search]] as const).map(([role, title, body, Icon]) => (
          <button key={role} type="button" disabled={pending} onClick={() => pick(role)} className="rounded-xl border border-input bg-card p-6 shadow-soft text-left transition-colors hover:border-primary hover:bg-primary-soft focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:opacity-60">
            <span className="mb-4 grid size-12 place-items-center rounded-lg bg-primary-soft text-primary"><Icon className="size-6" aria-hidden /></span>
            <span className="block text-lg leading-snug font-semibold text-ink"><T>{title}</T></span><span className="mt-1 block text-muted-foreground"><T>{body}</T></span>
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
