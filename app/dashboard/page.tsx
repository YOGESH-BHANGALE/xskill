import { ArrowRight, FileCheck2, FolderOpen, Gavel } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { CountBars } from "@/components/charts/count-bars";
import { VerificationChart } from "@/components/charts/verification-chart";
import { NotificationList } from "@/components/dashboard/notification-list";
import { Journey } from "@/components/shared/journey";
import { More } from "@/components/shared/more";
import { Panel } from "@/components/shared/page";
import { SessionListSkeleton } from "@/components/shared/skeletons";
import { Button } from "@/components/ui/button";
import { requirePageActor, type Actor } from "@/lib/auth/session";
import { translator } from "@/lib/i18n/dictionaries";
import { listNotifications } from "@/services/notifications";
import { candidateOverview, JOURNEY_AT, nextStepKey } from "@/services/overview";

async function Activity({ actor }: { actor: Actor }) {
  return <NotificationList items={await listNotifications(actor, 4)} compact empty="Nothing has happened yet." />;
}

export default async function OverviewPage() {
  const actor = await requirePageActor("candidate");
  const t = translator(actor.locale);
  const { step, stats, outcomes, daily } = await candidateOverview(actor);
  const links = [
    { href: "/dashboard/sessions", icon: FolderOpen, label: t("nav.sessions"), value: stats.sessions },
    { href: "/dashboard/cards", icon: FileCheck2, label: t("nav.cards"), value: stats.cards },
    { href: "/dashboard/reviews", icon: Gavel, label: t("overview.reviews"), value: stats.reviews },
  ];
  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-xl border bg-card shadow-soft">
        <div className="px-4 pt-7 pb-8 sm:px-8">
          <h1 className="text-center text-2xl font-semibold tracking-tight">{t("overview.title")}</h1>
          <Journey current={JOURNEY_AT[step.id]} className="mx-auto mt-7 max-w-xl" />
        </div>
        <div className="flex flex-col items-center border-t bg-linear-to-b from-primary-soft to-mint px-5 py-9 text-center">
          <p className="text-sm font-semibold text-primary">{t("overview.next")}</p>
          <h2 className="mt-1.5 text-xl font-semibold tracking-tight sm:text-2xl">{t(nextStepKey(step.id, "title"))}</h2>
          <p className="mt-2 max-w-md text-foreground">{t(nextStepKey(step.id, "body"))}</p>
          <Button asChild size="lg" className="mt-6"><Link href={step.href}>{t(nextStepKey(step.id, "action"))}<ArrowRight aria-hidden /></Link></Button>
        </div>
      </section>
      <ul className="grid gap-4 sm:grid-cols-3">
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="flex items-center gap-4 rounded-lg border bg-card p-4 shadow-soft transition-colors hover:border-primary/50 focus-visible:outline-2 focus-visible:outline-primary">
              <span className="grid size-10 shrink-0 place-items-center rounded-md bg-primary-soft text-primary"><l.icon className="size-5" aria-hidden /></span>
              <span className="flex-1 font-medium text-ink">{l.label}</span>
              <span className="text-xl font-semibold text-ink">{l.value}</span>
            </Link>
          </li>
        ))}
      </ul>
      <Panel title={t("overview.activity")} bodyClassName="p-0"><Suspense fallback={<SessionListSkeleton />}><Activity actor={actor} /></Suspense></Panel>
      <More title="Numbers and charts" hint="How often your cards were checked, and what the evidence showed.">
        <div className="grid gap-6 lg:grid-cols-2">
          <Panel title="Checks of your cards" description="Last 14 days"><VerificationChart data={daily} /></Panel>
          <Panel title={t("overview.outcomes")}><CountBars empty="Process a session to see claims here." items={(["supported", "needs_context", "flagged", "rejected"] as const).map((o) => ({ label: t(`outcome.${o}`), value: outcomes[o] }))} /></Panel>
        </div>
      </More>
    </div>
  );
}
