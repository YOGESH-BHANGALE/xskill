import { Bug, CirclePlay, FlaskConical, GitCommitHorizontal, Hourglass, Pencil, ScanSearch, Terminal, type LucideIcon } from "lucide-react";
import type { EventData } from "@/agents/types";
import { Status } from "@/components/shared/status";
import { formatTime, plural } from "@/lib/format";
import type { Translate } from "@/lib/i18n/dictionaries";
import { cn } from "@/lib/utils";
import type { EventRow } from "@/services/evidence/queries";
import type { EventType } from "@/types/domain";
import { CircleCheck, CircleHelp } from "lucide-react";
import { T } from "@/lib/i18n/text";

export const EVENT_ICON: Record<EventType, LucideIcon> = {
  session_marker: CirclePlay, error_observed: Bug, debug_inspection: ScanSearch, code_edit: Pencil, test_run: FlaskConical, command_run: Terminal, version_commit: GitCommitHorizontal, idle: Hourglass,
};
/** Plain description from the stored fields. There is no raw log to show. */
export function describeEvent(type: EventType, d: EventData): string {
  switch (type) {
    case "test_run": return `Test ${d.testId} ${d.result === "pass" ? "passed" : "failed"}${d.durationMs !== undefined ? ` in ${d.durationMs} ms` : ""}`;
    case "code_edit": return `${d.target === "test" ? "Test" : d.target === "config" ? "Config" : "Source"} edit, ${plural(d.linesAdded ?? 0, "line")} added, ${d.linesRemoved ?? 0} removed`;
    case "error_observed": return `Error code ${d.errorCode}`;
    case "debug_inspection": return `Inspected with ${d.inspection === "query" ? "a query" : `a ${d.inspection}`}`;
    case "command_run": return `Ran ${d.command}, exit code ${d.exitCode}`;
    case "version_commit": return `Committed ${plural(d.filesChanged ?? 0, "file")}`;
    case "idle": return `Paused for ${Math.round((d.seconds ?? 0) / 60)} min. Not counted as evidence`;
    case "session_marker": return d.marker === "start" ? "Session started" : "Session ended";
  }
}

export interface TimelineLink { title: string; result: "accepted" | "questioned" }
export function EvidenceTimeline({ events, links, t }: { events: EventRow[]; links: Map<string, TimelineLink[]>; t: Translate }) {
  return (
    <ol>
      {events.map((e, i) => {
        const Icon = EVENT_ICON[e.event_type];
        const claims = links.get(e.id) ?? [];
        const flagged = claims.some((c) => c.result === "questioned");
        return (
          <li key={e.id} className="relative flex gap-4 pb-5 last:pb-0">
            {i < events.length - 1 && <span aria-hidden className="absolute top-8 left-[15px] h-[calc(100%-2rem)] w-px bg-border" />}
            <span className={cn("grid size-8 shrink-0 place-items-center rounded-full border bg-background", claims.length ? "border-primary text-primary" : "border-border text-muted-foreground", flagged && "border-cyan text-cyan")}><Icon className="size-4" aria-hidden /></span>
            <div className="grid min-w-0 flex-1 gap-x-6 gap-y-2 md:grid-cols-[minmax(0,1fr)_auto]">
              <div className="min-w-0">
                <p className="font-medium text-ink"><T>{t(`event.${e.event_type}`)}</T></p>
                <p className="text-sm text-muted-foreground"><T>{describeEvent(e.event_type, e.data)}</T></p>
                {claims.length > 0 && <p className="mt-0.5 text-sm"><T>Linked to </T><T>{claims.map((c) => c.title).join(", ")}</T></p>}
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 md:flex-col md:items-end">
                <p className="font-mono text-xs text-muted-foreground"><span>{e.external_event_id}</span> · #{e.seq} · {formatTime(e.occurred_at)}</p>
                {claims.length > 0 ? (flagged ? <Status tone="info" icon={CircleHelp}><T>Questioned</T></Status> : <Status tone="good" icon={CircleCheck}><T>Accepted</T></Status>) : <span className="text-xs text-muted-foreground"><T>Processed, not linked</T></span>}
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
