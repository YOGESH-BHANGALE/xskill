import type { AuthenticityFlag } from "@/agents/types";
import type { FlagRow } from "@/services/evidence/queries";

export const toFlagRow = (f: AuthenticityFlag): FlagRow => ({
  id: f.code, code: f.code, reason: f.reason, event_refs: f.eventRefs, confidence: f.confidence, uncertainty: f.uncertainty, innocent_explanation: f.innocentExplanation, next_step: f.nextStep,
});

/** Why something was flagged, how sure we are, and what else could explain it. */
export function FlagList({ flags }: { flags: FlagRow[] }) {
  return (
    <ul className="space-y-4">
      {flags.map((f) => (
        <li key={f.id} className="rounded-md border border-cyan/25 bg-cyan-soft/50 p-4 text-sm">
          <p className="font-medium text-ink">{f.reason}</p>
          <dl className="mt-3 grid gap-x-8 gap-y-3 sm:grid-cols-2">
            <div><dt className="text-muted-foreground">Confidence in the pattern</dt><dd className="first-letter:uppercase">{f.confidence}. {f.uncertainty}</dd></div>
            <div><dt className="text-muted-foreground">Possible innocent explanation</dt><dd>{f.innocent_explanation}</dd></div>
            <div><dt className="text-muted-foreground">Next step</dt><dd>{f.next_step}</dd></div>
            <div><dt className="text-muted-foreground">Events</dt><dd className="font-mono text-xs leading-5 break-words">{f.event_refs.map((id) => <span key={id} className="mr-2 inline-block whitespace-nowrap">{id}</span>)}</dd></div>
          </dl>
        </li>
      ))}
    </ul>
  );
}
