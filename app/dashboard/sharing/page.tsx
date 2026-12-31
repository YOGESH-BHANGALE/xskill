import { Share2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { GrantForm } from "@/components/dashboard/grant-form";
import { GrantsTable } from "@/components/dashboard/grants-table";
import { RequestItem } from "@/components/dashboard/request-item";
import { EmptyState, PageHeader, Panel } from "@/components/shared/page";
import { Button } from "@/components/ui/button";
import { requirePageActor } from "@/lib/auth/session";
import { formatDate, humanise } from "@/lib/format";
import { translator } from "@/lib/i18n/dictionaries";
import { listCards } from "@/services/cards/service";
import { isLive, listEmployers, listGrants, listIncomingRequests } from "@/services/permissions/service";
import { T } from "@/lib/i18n/text";

export const metadata: Metadata = { title: "Sharing" };

export default async function SharingPage({ searchParams }: PageProps<"/dashboard/sharing">) {
  const actor = await requirePageActor("candidate");
  const t = translator(actor.locale);
  const { card } = await searchParams;
  const [cards, grants, requests] = await Promise.all([listCards(actor), listGrants(actor), listIncomingRequests(actor)]);
  const signed = cards.filter((c) => c.status === "signed");
  const employers = await listEmployers(actor, actor.isDemo || signed.some((c) => c.is_demo));
  const [live, past] = [grants.filter((g) => isLive(g)), grants.filter((g) => !isLive(g))];
  const waiting = requests.filter((r) => r.status === "pending" && r.skill_cards?.status === "signed");
  const answered = requests.filter((r) => r.status !== "pending");
  return (
    <>
      <PageHeader title={t("sharing.title")} lead={t("sharing.lead")} />
      <div className="space-y-8">
        {waiting.length > 0 && (
          <Panel title="Waiting for your answer"><ul className="divide-y">{waiting.map((r) => <RequestItem key={r.id} id={r.id} org={r.employer_organisations?.name ?? "An employer"} card={r.skill_cards?.title ?? "a card"} message={r.message} asked={r.fields} date={formatDate(r.created_at, actor.locale)} />)}</ul></Panel>
        )}
        {signed.length === 0 ? (
          <EmptyState icon={Share2} title="Sign a card first" action={<Button asChild><Link href="/dashboard/cards">{t("nav.cards")}</Link></Button>}><T>Only signed cards can be shared with an employer.</T></EmptyState>
        ) : (
          <Panel title="Give an employer access">{employers.length ? <GrantForm key={typeof card === "string" ? card : "none"} cards={signed.map((c) => ({ id: c.id, title: c.title }))} employers={employers.map((o) => ({ id: o.id, name: o.name }))} initialCard={signed.find((c) => c.id === card)?.id} /> : <p className="text-muted-foreground"><T>No confirmed employers yet. You can still use a share link from the card page.</T></p>}</Panel>
        )}
        <Panel title="Active access" bodyClassName="p-0">{live.length ? <GrantsTable grants={live} t={t} locale={actor.locale} /> : <p className="p-5 text-muted-foreground"><T>No employer has access right now.</T></p>}</Panel>
        {past.length > 0 && <Panel title="Ended access" bodyClassName="p-0"><GrantsTable grants={past} t={t} locale={actor.locale} /></Panel>}
        {answered.length > 0 && <Panel title="Answered requests"><ul className="divide-y">{answered.map((r) => <li key={r.id} className="flex flex-wrap justify-between gap-3 py-3 text-sm first:pt-0 last:pb-0"><span><span className="font-medium text-ink"><T>{r.employer_organisations?.name ?? "An employer"}</T></span>, <T>{r.skill_cards?.title}</T></span><span className="text-muted-foreground"><T>{humanise(r.status)}</T><T>{r.responded_at && ` ${formatDate(r.responded_at, actor.locale)}`}</T></span></li>)}</ul></Panel>}
      </div>
    </>
  );
}
