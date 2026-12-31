import { Clock, FileSignature, UserSearch } from "lucide-react";
import Link from "next/link";
import { DemoTag, Status } from "@/components/shared/status";
import { Button } from "@/components/ui/button";
import { formatDate, plural } from "@/lib/format";
import type { SearchHit } from "@/services/permissions/service";
import { T } from "@/lib/i18n/text";

const STATE = { signed: { tone: "info", icon: FileSignature, label: "Signed" }, review_pending: { tone: "info", icon: UserSearch, label: "Review pending" }, expired: { tone: "warn", icon: Clock, label: "Expired" } } as const;

export function CardResult({ hit, skills }: { hit: SearchHit; skills: Map<string, string> }) {
  const s = STATE[hit.state];
  const facts = [plural(hit.evidence_count, "evidence event"), `signed ${formatDate(hit.signed_at)}`, hit.human_reviewed && "human reviewed", hit.shared_with_me && "shared with you"].filter((x) => typeof x === "string");
  return (
    <li className="rounded-lg border bg-card p-5 shadow-soft sm:p-6">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h2 className="text-lg font-semibold tracking-tight"><Link href={`/employer/cards/${hit.card_id}`} className="underline-offset-4 hover:underline"><T>{hit.title}</T></Link></h2>
        <Status tone={s.tone} icon={s.icon}><T>{s.label}</T></Status>
        {hit.is_demo && <DemoTag />}
      </div>
      <p lang="en" className="mt-2 max-w-prose text-foreground">{hit.claim}</p>
      <ul className="mt-3 flex flex-wrap gap-2 text-sm">{hit.skill_slugs.map((x) => <li key={x} className="rounded-full bg-primary-soft px-3 py-1 font-medium text-primary"><T>{skills.get(x) ?? x}</T></li>)}</ul>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-4 border-t pt-4">
        <p className="min-w-0 text-sm text-muted-foreground">
          <Link href={`/employer/candidates/${hit.handle}`} className="font-mono text-ink underline underline-offset-4">{hit.handle}</Link>{facts.map((x) => <span key={x}> · <T>{x}</T></span>)}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button asChild><Link href={`/employer/cards/${hit.card_id}`} aria-label={`Open card: ${hit.title} by ${hit.handle}`}><T>Open card</T></Link></Button>
          <Button asChild variant="ghost"><Link href={`/employer/compare?a=${hit.card_id}`} aria-label={`Compare ${hit.title} by ${hit.handle}`}><T>Compare</T></Link></Button>
        </div>
      </div>
    </li>
  );
}
