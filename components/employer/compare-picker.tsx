"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { PendingButton } from "@/components/shared/pending-button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { T } from "@/lib/i18n/text";

export function ComparePicker({ options, a, b }: { options: { id: string; label: string }[]; a?: string; b?: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [pick, setPick] = useState({ a: a ?? "", b: b ?? "" });
  const select = (side: "a" | "b", label: string) => (
    <div className="min-w-0 space-y-1.5">
      <Label htmlFor={`pick-${side}`}><T>{label}</T></Label>
      <Select value={pick[side]} onValueChange={(v) => setPick({ ...pick, [side]: v })}>
        <SelectTrigger id={`pick-${side}`} className="w-full"><SelectValue placeholder={<T>Choose a card</T>} /></SelectTrigger>
        <SelectContent>{options.map((o) => <SelectItem key={o.id} value={o.id} disabled={o.id === pick[side === "a" ? "b" : "a"]}><T>{o.label}</T></SelectItem>)}</SelectContent>
      </Select>
    </div>
  );
  return (
    <form className="mb-8 grid items-end gap-4 md:grid-cols-[1fr_1fr_auto]" onSubmit={(e) => { e.preventDefault(); start(() => router.push(`/employer/compare?a=${pick.a}&b=${pick.b}`)); }}>
      {select("a", "First card")}
      {select("b", "Second card")}
      <PendingButton type="submit" className="h-10" pending={pending} disabled={!pick.a || !pick.b || pick.a === pick.b}><T>Compare</T></PendingButton>
    </form>
  );
}
