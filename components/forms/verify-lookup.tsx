"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Field } from "@/components/forms/field";
import { PendingButton } from "@/components/shared/pending-button";
import { Input } from "@/components/ui/input";
import { T } from "@/lib/i18n/text";

const CARD = /([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})(?:\?t=([\w-]+))?/i;
export function VerifyLookup() {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <form method="post" noValidate className="space-y-5" onSubmit={(e) => {
      e.preventDefault();
      const m = CARD.exec(value.trim());
      if (!m) return setError("Paste the full link, or the card ID with its hyphens.");
      setError(undefined);
      start(() => router.push(`/verify/${m[1]!.toLowerCase()}${m[2] ? `?t=${m[2]}` : ""}`));
    }}>
      <Field id="card" label="Card link or ID" error={error}>{(p) => <Input {...p} value={value} onChange={(e) => setValue(e.target.value)} autoComplete="off" spellCheck={false} className="h-11 font-mono" />}</Field>
      <PendingButton type="submit" size="lg" className="w-full sm:w-auto" pending={pending}><T>Verify card</T></PendingButton>
    </form>
  );
}
