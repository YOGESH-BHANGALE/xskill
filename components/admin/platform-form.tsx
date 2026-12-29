"use client";

import { useState } from "react";
import { PendingButton } from "@/components/shared/pending-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useAction } from "@/hooks/use-action";
import { T } from "@/lib/i18n/text";

export function PlatformForm({ days, open }: { days: number; open: boolean }) {
  const [d, setD] = useState(String(days));
  const [o, setO] = useState(open);
  const { run, pending } = useAction();
  return (
    <form method="post" className="max-w-md space-y-6" onSubmit={(e) => { e.preventDefault(); void run("/api/admin", { body: { action: "save_platform", defaultCardExpiryDays: Number(d), registrationOpen: o } }, { success: "Settings saved" }); }}>
      <label className="flex cursor-pointer items-start justify-between gap-6"><span><span className="block font-medium text-ink"><T>Registration open</T></span><span className="block text-sm text-muted-foreground"><T>When off, new people cannot create accounts.</T></span></span><Switch checked={o} onCheckedChange={setO} aria-label="Registration open" /></label>
      <div className="space-y-1.5"><Label htmlFor="days"><T>Default card validity, in days</T></Label><Input id="days" type="number" min={1} max={730} required value={d} onChange={(e) => setD(e.target.value)} className="w-32" /><p className="text-sm text-muted-foreground"><T>Candidates can choose a different length for each card.</T></p></div>
      <PendingButton type="submit" pending={pending}><T>Save</T></PendingButton>
    </form>
  );
}
