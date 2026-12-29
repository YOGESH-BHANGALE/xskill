import { FileCheck2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EvidenceTrack } from "@/components/cards/evidence-track";
import { EmptyState, PageHeader } from "@/components/shared/page";
import { CardStatus, DemoTag } from "@/components/shared/status";
import { Button } from "@/components/ui/button";
import { requirePageActor } from "@/lib/auth/session";
import { formatDate } from "@/lib/format";
import { translator } from "@/lib/i18n/dictionaries";
import { listCards } from "@/services/cards/service";
import { T } from "@/lib/i18n/text";

export const metadata: Metadata = { title: "Skill cards" };

export default async function CardsPage() {
  const actor = await requirePageActor("candidate");
  const t = translator(actor.locale);
  const cards = await listCards(actor);
  return (
    <>
      <PageHeader title={t("cards.title")} lead={t("cards.lead")} />
      {cards.length === 0 ? (
        <EmptyState icon={FileCheck2} title={t("cards.empty")} action={<Button asChild><Link href="/dashboard/sessions">{t("next.process.action")}</Link></Button>}>{t("cards.emptyBody")}</EmptyState>
      ) : (
        <ul className="grid gap-5 lg:grid-cols-2">
          {cards.map((c) => {
            const latest = [...c.skill_card_versions].sort((a, b) => b.version - a.version)[0];
            const pending = c.status === "signed" && latest && (latest.status === "draft" || latest.status === "approved");
            return (
              <li key={c.id} className="flex min-w-0 flex-col rounded-lg border bg-card">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3"><CardStatus status={c.status === "draft" ? (latest?.status ?? "draft") : c.status} t={t} />{c.is_demo && <DemoTag label={t("common.demo")} hint={t("common.demoHint")} />}</div>
                <div className="flex-1 space-y-4 p-5">
                  <div><h2 className="text-lg font-semibold tracking-tight"><Link href={`/dashboard/cards/${c.id}`} className="underline-offset-4 hover:underline"><T>{c.title}</T></Link></h2>{latest && <p lang="en" className="mt-1 text-sm text-muted-foreground">{latest.content.claim}</p>}</div>
                  {latest && <EvidenceTrack evidence={latest.content.evidence} />}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 border-t bg-surface px-5 py-3 text-sm text-muted-foreground">
                  <span><T>{c.current_version ? `Signed version ${c.current_version}` : "Not signed"}</T><T>{pending ? `, version ${latest.version} waiting for you` : ""}</T><T>{c.expires_at ? `. Valid until ${formatDate(c.expires_at, actor.locale)}` : ""}</T></span>
                  <Button asChild size="sm" variant="outline"><Link href={`/dashboard/cards/${c.id}`} aria-label={`Open ${c.title}`}><T>Open</T></Link></Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
