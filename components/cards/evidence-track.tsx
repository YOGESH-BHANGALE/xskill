import { Bug, Check, Pencil, ScanSearch, X, type LucideIcon } from "lucide-react";
import { formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { CardEvidence } from "@/types/domain";
import { T } from "@/lib/i18n/text";

interface Stop {
  key: string;
  icon: LucideIcon;
  title: string;
  ids: string[];
  time: string;
  tone: string;
}

/** Groups evidence into the few steps a reader needs: symptom, failure, edits, pass. */
function toStops(evidence: CardEvidence[]): Stop[] {
  const stops: Stop[] = [];
  for (const e of [...evidence].sort((a, b) => a.seq - b.seq)) {
    if (e.role === "flagged") continue;
    const [kind, icon, title, tone]: [string, LucideIcon, string, string] =
      e.type === "test_run" && e.result === "fail" ? [`fail-${e.testId}`, X, `${e.testId} failed`, "border-destructive bg-destructive-soft text-destructive"]
      : e.type === "test_run" ? [`pass-${e.testId}`, Check, `${e.testId} passed`, "border-primary bg-primary text-white"]
      : e.type === "code_edit" ? ["edit", Pencil, "Edited", "border-input bg-background text-ink"]
      : e.type === "error_observed" ? ["error", Bug, "Error seen", "border-input bg-background text-ink"]
      : ["inspect", ScanSearch, "Inspected", "border-input bg-background text-ink"];
    const last = stops.at(-1);
    if (last?.key === kind) last.ids.push(e.eventId);
    else stops.push({ key: kind, icon, title, ids: [e.eventId], time: formatTime(e.occurredAt), tone });
  }
  return stops;
}

/** The central picture of Xskill: what happened, in order, with IDs. */
export function EvidenceTrack({ evidence, className }: { evidence: CardEvidence[]; className?: string }) {
  const stops = toStops(evidence);
  if (stops.length === 0) return <p className="text-sm text-muted-foreground"><T>No linked evidence.</T></p>;
  return (
    <ol aria-label="Evidence in order" className={cn("flex flex-col gap-3 sm:flex-row sm:gap-0", className)}>
      {stops.map((s, i) => (
        <li key={`${s.key}-${i}`} className="relative flex flex-1 items-start gap-3 sm:flex-col sm:gap-2">
          {i < stops.length - 1 && (
            <span aria-hidden className="absolute top-8 left-[15px] h-[calc(100%-1.25rem)] w-px bg-input sm:top-[15px] sm:left-8 sm:h-px sm:w-[calc(100%-2rem)]" />
          )}
          <span className={cn("relative z-10 grid size-8 shrink-0 place-items-center rounded-full border", s.tone)}><s.icon className="size-4" aria-hidden /></span>
          <span className="min-w-0 pr-2 text-sm">
            <span className="block leading-5 font-medium text-ink"><T>{s.title}</T></span>
            <span className="block font-mono text-xs text-muted-foreground"><T>{s.ids.length > 1 ? `${s.ids.length} events` : s.ids[0]}</T></span>
            <span className="block font-mono text-xs text-muted-foreground">{s.time}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}
