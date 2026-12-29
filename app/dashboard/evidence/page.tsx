import { ListTree } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EvidenceTimeline, type TimelineLink } from "@/components/evidence/timeline";
import { EmptyState, PageHeader, Panel } from "@/components/shared/page";
import { Button } from "@/components/ui/button";
import { requirePageActor } from "@/lib/auth/session";
import { translator } from "@/lib/i18n/dictionaries";
import { cn } from "@/lib/utils";
import { claimsForSession, eventsForSession } from "@/services/evidence/queries";
import { listSessions } from "@/services/sessions/service";
import { T } from "@/lib/i18n/text";

export const metadata: Metadata = { title: "Evidence" };

export default async function EvidencePage({ searchParams }: PageProps<"/dashboard/evidence">) {
  const actor = await requirePageActor("candidate");
  const t = translator(actor.locale);
  const { session: wanted } = await searchParams;
  const sessions = (await listSessions(actor)).filter((s) => s.status === "processed");
  const current = sessions.find((s) => s.id === wanted) ?? sessions[0];
  if (!current) {
    return <><PageHeader title={t("evidence.title")} lead={t("evidence.lead")} /><EmptyState icon={ListTree} title="No evidence yet" action={<Button asChild><Link href="/dashboard/sessions">{t("next.process.action")}</Link></Button>}><T>Evidence appears after you give consent for a session.</T></EmptyState></>;
  }
  const [events, claims] = await Promise.all([eventsForSession(actor, current.id), claimsForSession(actor, current.id)]);
  const links = new Map<string, TimelineLink[]>();
  for (const c of claims) for (const l of c.claim_evidence_links) links.set(l.session_events.id, [...(links.get(l.session_events.id) ?? []), { title: c.title, result: l.validation_result }]);
  return (
    <>
      <PageHeader title={t("evidence.title")} lead={t("evidence.lead")} />
      <nav aria-label="Sessions" className="mb-6 flex flex-wrap gap-2">
        {sessions.map((s) => <Link key={s.id} href={`/dashboard/evidence?session=${s.id}`} aria-current={s.id === current.id ? "page" : undefined} className={cn("rounded-md border border-input px-3 py-1.5 text-sm font-medium hover:bg-surface", s.id === current.id && "border-ink bg-ink text-white hover:bg-ink")}><T>{s.title}</T></Link>)}
      </nav>
      <Panel title={current.title} actions={<Link href={`/dashboard/sessions/${current.id}`} className="text-sm font-medium text-primary underline-offset-4 hover:underline"><T>Open session</T></Link>}><EvidenceTimeline events={events} links={links} t={t} /></Panel>
    </>
  );
}
