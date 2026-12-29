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
  return (
    <li className="grid gap-x-8 gap-y-4 px-5 py-5 md:grid-cols-[minmax(0,1fr)_auto]">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <h2 className="font-semibold"><Link href={`/employer/cards/${hit.card_id}`} className="underline-offset-4 hover:underline"><T>{hit.title}</T></Link></h2>
          <Status tone={s.tone} icon={s.icon}><T>{s.label}</T></Status>
          {hit.is_demo && <DemoTag />}
        </div>
        <p lang="en" className="mt-1.5 max-w-prose text-sm text-foreground">{hit.claim}</p>
        <p className="mt-2 text-sm text-muted-foreground"><T>{hit.skill_slugs.map((x) => skills.get(x) ?? x).join(", ")}</T></p>
        <p className="mt-0.5 text-sm text-muted-foreground">
          <Link href={`/employer/candidates/${hit.handle}`} className="font-mono text-ink underline-offset-4 hover:underline">{hit.handle}</Link>{[plural(hit.evidence_count, "evidence event"), `signed ${formatDate(hit.signed_at)}`, hit.human_reviewed && "human reviewed", hit.shared_with_me && "shared with you"].filter((x) => typeof x === "string").map((x) => <span key={x}> · <T>{x}</T></span>)}
        </p>
      </div>
      <div className="flex items-start gap-2 md:flex-col md:items-stretch">
        <Button asChild size="sm"><Link href={`/employer/cards/${hit.card_id}`} aria-label={`Verify ${hit.title} by ${hit.handle}`}><T>Verify</T></Link></Button>
        <Button asChild size="sm" variant="outline"><Link href={`/employer/compare?a=${hit.card_id}`} aria-label={`Compare ${hit.title} by ${hit.handle}`}><T>Compare</T></Link></Button>
      </div>
    </li>
  );
}
