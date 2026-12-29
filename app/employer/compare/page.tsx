import { Columns2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { ComparePicker } from "@/components/employer/compare-picker";
import { EmptyState, PageHeader } from "@/components/shared/page";
import { DemoTag, ResultStatus } from "@/components/shared/status";
import { Button } from "@/components/ui/button";
import { requirePageActor } from "@/lib/auth/session";
import { formatDate, formatTime, humanise } from "@/lib/format";
import { isUuid } from "@/lib/ids";
import { skillNames } from "@/lib/skill-names";
import { requirePageOrg } from "@/services/employer";
import { listSharedCards, searchCards } from "@/services/permissions/service";
import { verifyCard, type Verification } from "@/services/verification/service";
import { T } from "@/lib/i18n/text";

export const metadata: Metadata = { title: "Compare cards" };

export default async function ComparePage({ searchParams }: PageProps<"/employer/compare">) {
  const { a, b } = await searchParams;
  const actor = await requirePageActor("recruiter");
  const org = await requirePageOrg(actor);
  const active = org.status !== "suspended";
  const [shared, found, names] = await Promise.all([
    active ? listSharedCards(actor) : [],
    org.status === "verified" ? Promise.all([1, 2, 3].map((page) => searchCards(actor, { q: "", page }))).then((r) => r.flatMap((x) => x.hits)) : [],
    skillNames(actor.db),
  ]);
  const options = new Map<string, string>();
  for (const s of shared) if (s.card_id) options.set(s.card_id, `${s.title} (${s.handle})`);
  for (const h of found) options.set(h.card_id, `${h.title} (${h.handle})`);
  const load = (id: unknown) => (active && typeof id === "string" && isUuid(id) ? verifyCard({ cardId: id, token: null, viewerId: actor.id }) : null);
  const [left, right] = await Promise.all([load(a), load(b)]);
  const pair = [left, right].filter((v): v is Verification => v !== null);
  for (const v of pair) if (!options.has(v.card.cardId)) options.set(v.card.cardId, v.card.title);
  const p = (v: Verification) => v.card.signed?.payload;
  const row = (label: string, cell: (v: Verification) => ReactNode) => (
    <tr className="border-t align-top">
      <th scope="row" className="px-5 py-4 text-left text-sm font-medium text-muted-foreground"><T>{label}</T></th>
      {pair.map((v) => <td key={v.card.cardId} className="px-5 py-4"><T>{cell(v)}</T></td>)}
    </tr>
  );
  return (
    <>
      <PageHeader title="Compare cards" lead="Evidence side by side, without identities and without a score. Which card fits your need is your decision." />
      <ComparePicker key={`${left?.card.cardId}-${right?.card.cardId}`} options={[...options].map(([id, label]) => ({ id, label }))} a={left?.card.cardId} b={right?.card.cardId} />
      {pair.length < 2 ? (
        <EmptyState icon={Columns2} title="Choose two cards" action={options.size < 2 && <Button asChild variant="outline"><Link href="/employer/discover"><T>Discover candidates</T></Link></Button>}><T>Both signatures are checked before anything is compared.</T></EmptyState>
      ) : (
        <div className="overflow-x-auto rounded-lg border" tabIndex={0} role="region" aria-label="Comparison, scrollable">
          <table className="w-full min-w-[760px] table-fixed">
            <colgroup><col className="w-44" /><col /><col /></colgroup>
            <thead><tr className="bg-surface align-top"><th className="px-5 py-4"><span className="sr-only"><T>Property</T></span></th>{pair.map((v) => <th key={v.card.cardId} scope="col" className="px-5 py-4 text-left"><Link href={`/employer/cards/${v.card.cardId}`} className="font-semibold text-ink underline-offset-4 hover:underline"><T>{v.card.title}</T></Link>{v.card.isDemo && <span className="mt-1.5 block font-normal"><DemoTag /></span>}</th>)}</tr></thead>
            <tbody>
              {row("Verification", (v) => <ResultStatus result={v.result} />)}
              {row("Claim", (v) => p(v)?.claim ?? "Not signed")}
              {row("Skills", (v) => p(v)?.skillSlugs.map((s) => names.get(s) ?? s).join(", ") ?? "None")}
              {row("Evidence", (v) => <ol className="space-y-1.5 text-sm">{p(v)?.evidence.map((e) => <li key={e.eventId} className="flex gap-3"><span className="font-mono text-xs leading-5 text-muted-foreground">{formatTime(e.occurredAt)} {e.eventId}</span><span><T>{e.result ? `${e.testId} ${e.result === "pass" ? "passed" : "failed"}` : humanise(e.type)}</T></span></li>)}</ol>)}
              {row("Test results", (v) => { const r = p(v)?.evidence.filter((e) => e.result) ?? []; return `${r.filter((e) => e.result === "pass").length} passed, ${r.filter((e) => e.result === "fail").length} failed`; })}
              {row("Checks", (v) => { const c = p(v)?.checks ?? []; return `${c.filter((x) => x.passed).length} of ${c.length} passed`; })}
              {row("Human review", (v) => (p(v)?.humanReviewed ? "Yes" : "Not needed"))}
              {row("Signed", (v) => (v.card.signed ? formatDate(v.card.signed.signedAt) : "No"))}
              {row("What it does not show", (v) => <ul className="space-y-1 text-sm text-muted-foreground">{p(v)?.limitations.map((l) => <li key={l}><T>{l}</T></li>)}</ul>)}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
