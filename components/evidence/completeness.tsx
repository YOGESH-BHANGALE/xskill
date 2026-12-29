import { Check, Minus } from "lucide-react";
import { cn } from "@/lib/utils";
import { T } from "@/lib/i18n/text";

/** Evidence completeness as a list of named checks. Deliberately not a percentage or an AI score. */
export function Completeness({ checks }: { checks: { id: string; label: string; passed: boolean; detail?: string }[] }) {
  const passed = checks.filter((c) => c.passed).length;
  return (
    <div>
      <div className="flex items-center gap-3">
        <span aria-hidden className="flex flex-1 gap-0.5">{checks.map((c) => <span key={c.id} className={cn("h-1.5 flex-1 first:rounded-l-sm last:rounded-r-sm", c.passed ? "bg-primary" : "bg-input")} />)}</span>
        <p className="text-sm font-medium text-ink"><T>{`${passed} of ${checks.length} checks passed`}</T></p>
      </div>
      <ul className="mt-3 grid gap-x-8 gap-y-2.5 text-sm sm:grid-cols-2">
        {checks.map((c) => (
          <li key={c.id} className="flex gap-2.5">
            {c.passed ? <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-label="Passed" /> : <Minus className="mt-0.5 size-4 shrink-0 text-gold" aria-label="Not met" />}
            <span><span className="font-medium text-ink"><T>{c.label}</T></span>{c.detail && <span className="block text-muted-foreground"><T>{c.detail}</T></span>}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
