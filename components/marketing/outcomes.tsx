import { OutcomeStatus } from "@/components/shared/status";
import { translator } from "@/lib/i18n/dictionaries";
import { T } from "@/lib/i18n/text";

const ROWS = [
  { outcome: "supported", seen: "A test fails, an edit follows, and the same test passes.", then: "The candidate can approve and sign the claim." },
  { outcome: "needs_context", seen: "The claim says the issue was fixed, but no passing result exists.", then: "The claim is narrowed to what is shown, and the smallest missing item is requested." },
  { outcome: "flagged", seen: "The same actions repeat with identical timings.", then: "A person looks at it. The reason is shown and the candidate can respond and appeal." },
] as const;

export function OutcomeTable() {
  const t = translator("en");
  return (
    <div className="divide-y border-y">
      {ROWS.map((r) => (
        <div key={r.outcome} className="grid gap-x-8 gap-y-3 py-6 md:grid-cols-[180px_1fr_1fr]">
          <div><OutcomeStatus outcome={r.outcome} t={t} /></div>
          <p><span className="block text-sm text-muted-foreground"><T>What the evidence shows</T></span><T>{r.seen}</T></p>
          <p><span className="block text-sm text-muted-foreground"><T>What happens next</T></span><T>{r.then}</T></p>
        </div>
      ))}
    </div>
  );
}
