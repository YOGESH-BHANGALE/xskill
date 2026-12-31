import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import { T } from "@/lib/i18n/text";
import { cn } from "@/lib/utils";

/** Keeps detail one click away, so a page starts with what most people need. */
export function More({ title, hint, children, className, open }: { title: string; hint?: string; children: ReactNode; className?: string; open?: boolean }) {
  return (
    <details open={open} className={cn("group/more rounded-lg border bg-card", className)}>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-lg px-5 py-4 transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
        <span><span className="block font-medium text-ink"><T>{title}</T></span>{hint && <span className="block text-sm text-muted-foreground"><T>{hint}</T></span>}</span>
        <ChevronDown className="size-5 shrink-0 text-muted-foreground transition-transform group-open/more:rotate-180" aria-hidden />
      </summary>
      <div className="border-t p-5">{children}</div>
    </details>
  );
}
