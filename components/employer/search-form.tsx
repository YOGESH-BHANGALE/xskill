"use client";

import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { PendingButton } from "@/components/shared/pending-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { T } from "@/lib/i18n/text";

interface Filters { q: string; category?: string; state?: string; evidence?: string }
type Option = { value: string; label: string };
export function SearchForm({ initial, categories, evidence }: { initial: Filters; categories: { slug: string; name: string }[]; evidence: Option[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [f, setF] = useState<Filters>(initial);
  const go = (next: Filters) => {
    setF(next);
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(next)) if (v) p.set(k, v);
    start(() => router.push(`/employer/discover${p.size ? `?${p}` : ""}`));
  };
  const filter = (id: "category" | "state" | "evidence", label: string, all: string, options: Option[]) => (
    <div className="space-y-1.5">
      <Label htmlFor={`f-${id}`}><T>{label}</T></Label>
      <Select value={f[id] ?? "all"} onValueChange={(v) => go({ ...f, [id]: v === "all" ? undefined : v })}>
        <SelectTrigger id={`f-${id}`} className="w-full"><SelectValue /></SelectTrigger>
        <SelectContent><SelectItem value="all"><T>{all}</T></SelectItem>{options.map((o) => <SelectItem key={o.value} value={o.value}><T>{o.label}</T></SelectItem>)}</SelectContent>
      </Select>
    </div>
  );
  return (
    <form role="search" className="mb-8 space-y-4" onSubmit={(e) => { e.preventDefault(); go(f); }}>
      <div className="flex gap-2">
        <Label htmlFor="q" className="sr-only"><T>Skill or keyword</T></Label>
        <Input id="q" type="search" maxLength={80} placeholder="Skill or keyword, such as API debugging" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
        <PendingButton type="submit" className="h-10" pending={pending}><Search aria-hidden /><T>Search</T></PendingButton>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        {filter("category", "Category", "All categories", categories.map((c) => ({ value: c.slug, label: c.name })))}
        {filter("state", "Card status", "Any status", [{ value: "signed", label: "Signed" }, { value: "review_pending", label: "Review pending" }, { value: "expired", label: "Expired" }])}
        {filter("evidence", "Evidence includes", "Any evidence", evidence)}
      </div>
    </form>
  );
}
