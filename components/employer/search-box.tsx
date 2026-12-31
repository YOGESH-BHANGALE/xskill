"use client";

import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { PendingButton } from "@/components/shared/pending-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { T } from "@/lib/i18n/text";

/** The large search field. The caller decides where the words go. */
export function SearchField({ value, onChange, pending }: { value: string; onChange: (q: string) => void; pending: boolean }) {
  return (
    <div className="flex flex-col gap-2.5 sm:flex-row">
      <Label htmlFor="q" className="sr-only"><T>Skill or keyword</T></Label>
      <div className="relative min-w-0 flex-1">
        <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input id="q" type="search" maxLength={80} placeholder="Such as API debugging" value={value} onChange={(e) => onChange(e.target.value)} className="h-13 bg-background pl-12 text-base md:text-base" />
      </div>
      <PendingButton type="submit" size="lg" className="h-13 px-7 text-base" pending={pending}><T>Search</T></PendingButton>
    </div>
  );
}

export function HomeSearch() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [q, setQ] = useState("");
  return (
    <form role="search" onSubmit={(e) => { e.preventDefault(); const words = q.trim(); start(() => router.push(`/employer/discover${words ? `?q=${encodeURIComponent(words)}` : ""}`)); }}>
      <SearchField value={q} onChange={setQ} pending={pending} />
    </form>
  );
}
