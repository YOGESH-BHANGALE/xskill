import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { CountBars } from "@/components/charts/count-bars";
import { VerificationChart } from "@/components/charts/verification-chart";
import { NotificationList } from "@/components/dashboard/notification-list";
import { Journey } from "@/components/shared/journey";
import { PageHeader, Panel, StatStrip } from "@/components/shared/page";
import { SessionListSkeleton } from "@/components/shared/skeletons";
import { Button } from "@/components/ui/button";
import { requirePageActor, type Actor } from "@/lib/auth/session";
import { translator } from "@/lib/i18n/dictionaries";
import { listNotifications } from "@/services/notifications";
import { candidateOverview, JOURNEY_AT, nextStepKey } from "@/services/overview";

async function Activity({ actor }: { actor: Actor }) {
  return <NotificationList items={await listNotifications(actor, 6)} compact empty="Nothing has happened yet." />;
}

export default async function OverviewPage() {
  const actor = await requirePageActor("candidate");
  const t = translator(actor.locale);
  const { step, stats, outcomes, daily } = await candidateOverview(actor);
  return (
    <>
      <PageHeader title={t("overview.title")} />
      <div className="space-y-6">
        <Journey current={JOURNEY_AT[step.id]} className="max-w-xl pb-2" />
        <section aria-label={t("overview.next")} className="flex flex-wrap items-center justify-between gap-5 rounded-lg bg-ink px-6 py-6 text-white">
          <div className="max-w-xl"><h2 className="text-xl font-semibold tracking-tight text-white">{t(nextStepKey(step.id, "title"))}</h2><p className="mt-1.5 text-white/75">{t(nextStepKey(step.id, "body"))}</p></div>
          <Button asChild size="lg" className="bg-white text-ink hover:bg-white/90"><Link href={step.href}>{t(nextStepKey(step.id, "action"))}<ArrowRight aria-hidden /></Link></Button>
        </section>
        <StatStrip items={[
          { label: t("overview.sessions"), value: stats.sessions, href: "/dashboard/sessions" },
          { label: t("overview.processed"), value: stats.processed, href: "/dashboard/sessions" },
          { label: t("overview.cards"), value: stats.cards, href: "/dashboard/cards" },
          { label: t("overview.supported"), value: stats.supported, href: "/dashboard/skills" },
          { label: t("overview.context"), value: stats.context, href: "/dashboard/skills" },
          { label: t("overview.reviews"), value: stats.reviews, href: "/dashboard/reviews" },
        ]} />
        <div className="grid gap-6 lg:grid-cols-2">
          <Panel title="Checks of your cards" description="Last 14 days"><VerificationChart data={daily} /></Panel>
          <Panel title={t("overview.outcomes")}><CountBars empty="Process a session to see claims here." items={(["supported", "needs_context", "flagged", "rejected"] as const).map((o) => ({ label: t(`outcome.${o}`), value: outcomes[o] }))} /></Panel>
        </div>
        <Panel title={t("overview.activity")} bodyClassName="p-0"><Suspense fallback={<SessionListSkeleton />}><Activity actor={actor} /></Suspense></Panel>
      </div>
    </>
  );
}
