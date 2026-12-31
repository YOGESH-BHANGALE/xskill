import { ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, PageHeader } from "@/components/shared/page";
import { DemoTag } from "@/components/shared/status";
import { Button } from "@/components/ui/button";
import { requirePageActor } from "@/lib/auth/session";
import { formatDateTime } from "@/lib/format";
import { listChecks, requirePageOrg, type CheckRow } from "@/services/employer";
import { T } from "@/lib/i18n/text";

export const metadata: Metadata = { title: "Verified cards" };

export default async function VerifiedPage() {
  const actor = await requirePageActor("recruiter");
  const org = await requirePageOrg(actor);
  const { list } = await listChecks(actor, org.id, 1, 500);
  const latest = new Map<string, CheckRow>();
  for (const c of list) if (!latest.has(c.card_id)) latest.set(c.card_id, c); // newest first
  const valid = [...latest.values()].filter((c) => c.result === "valid" && c.skill_cards);
  return (
    <>
      <PageHeader title="Verified cards" lead="Cards that were valid the last time you opened them. Check one again at any time." />
      {valid.length === 0 ? <EmptyState icon={ShieldCheck} title="Nothing verified yet" action={<Button asChild><Link href="/employer/discover"><T>Find people</T></Link></Button>}><T>Open any card and its signature is checked.</T></EmptyState> : (
        <ul className="divide-y overflow-hidden rounded-lg border bg-card shadow-soft">
          {valid.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
              <div>
                <p className="flex flex-wrap items-center gap-2 font-semibold text-ink"><T>{c.skill_cards!.title}</T>{c.skill_cards!.is_demo && <DemoTag />}</p>
                <p className="text-sm text-muted-foreground"><T>{`Version ${c.version}. Valid when checked ${formatDateTime(c.created_at)}`}</T></p>
              </div>
              <Button asChild size="sm" variant="outline"><Link href={`/employer/cards/${c.card_id}`} aria-label={`Check ${c.skill_cards!.title} again`}><T>Check again</T></Link></Button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
