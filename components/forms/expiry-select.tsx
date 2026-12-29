"use client";

import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const BASE = [7, 30, 90, 365];
export function ExpirySelect({ id, label, value, onChange }: { id: string; label: string; value: number | null; onChange: (days: number | null) => void }) {
  const options = value !== null && !BASE.includes(value) ? [...BASE, value].sort((a, b) => a - b) : BASE;
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Select value={value === null ? "never" : String(value)} onValueChange={(v) => onChange(v === "never" ? null : Number(v))}>
        <SelectTrigger id={id} className="w-full"><SelectValue /></SelectTrigger>
        <SelectContent>{options.map((d) => <SelectItem key={d} value={String(d)}>{d === 365 ? "1 year" : `${d} days`}</SelectItem>)}<SelectItem value="never">No end date</SelectItem></SelectContent>
      </Select>
    </div>
  );
}
