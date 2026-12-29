import { Trash2 } from "lucide-react";
import { notFound } from "next/navigation";
import { DeleteSession } from "@/components/dashboard/delete-session";
import { ClaimPanel } from "@/components/evidence/claim-panel";
import { ConsentForm } from "@/components/evidence/consent-form";
import { EvidenceTimeline, type TimelineLink } from "@/components/evidence/timeline";
import { Definition, PageHeader, Panel } from "@/components/shared/page";
import { DemoTag, SessionStatus } from "@/components/shared/status";
import { requirePageActor } from "@/lib/auth/session";
import { AppError } from "@/lib/errors";
import { formatDateTime, formatDuration, humanise } from "@/lib/format";
import { translator } from "@/lib/i18n/dictionaries";
import { readSetting } from "@/services/ai/settings";
import { claimsForSession, eventsForSession, latestRun } from "@/services/evidence/queries";
import { listCandidateCases } from "@/services/reviews/service";
import { getSession } from "@/services/sessions/service";
import { T } from "@/lib/i18n/text";

const isUuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);

export default async function SessionPage({ params }: PageProps<"/dashboard/sessions/[id]">) {
  const { id } = await params;
  const actor = await requirePageActor("candidate");
  const t = translator(actor.locale);
  if (!isUuid(id)) notFound();
  const session = await getSession(actor, id).catch((e) => (e instanceof AppError && e.status === 404 ? notFound() : Promise.reject(e)));
  const done = session.status === "processed";
  const [claims, events, run, cases, platform] = done
    ? await Promise.all([claimsForSession(actor, id), eventsForSession(actor, id), latestRun(actor, id), listCandidateCases(actor), readSetting("platform", { defaultCardExpiryDays: 365 })])
    : [[], [], null, [], { defaultCardExpiryDays: 365 }];
  const links = new Map<string, TimelineLink[]>();
  for (const c of claims) for (const l of c.claim_evidence_links) links.set(l.session_events.id, [...(links.get(l.session_events.id) ?? []), { title: c.title, result: l.validation_result }]);
  const removed = session.stats.fieldsRemoved ?? [];

  return (
    <>
      <PageHeader back={{ href: "/dashboard/sessions", label: t("sessions.title") }} title={session.title} lead={session.task_summary}
        actions={<>{session.is_demo && <DemoTag label={t("common.demo")} hint={t("common.demoHint")} />}<SessionStatus status={session.status} t={t} /></>} />
      {!done && (
        <Panel title={t("consent.title")} description={t("consent.lead")}>
          {session.status === "declined" && <p className="mb-5 rounded-md bg-surface px-4 py-3">{t("consent.declined")}</p>}
          {session.status === "failed" && <p role="alert" className="mb-5 rounded-md bg-destructive-soft px-4 py-3 text-destructive"><T>The session could not be processed. No new claims were made. You can try again.</T></p>}
          <ConsentForm sessionId={id} />
        </Panel>
      )}
      {done && (
        <div className="space-y-8">
          {claims.map((c) => <ClaimPanel key={c.id} claim={c} t={t} defaultExpiry={platform.defaultCardExpiryDays} caseId={cases.find((k) => k.claim_id === c.id)?.id} />)}
          <Panel title={t("evidence.title")}><EvidenceTimeline events={events} links={links} t={t} /></Panel>
          <div className="grid gap-6 lg:grid-cols-2">
            <Panel title="What was collected">
              <Definition items={[
                { label: "Consent given", value: session.consent_at ? formatDateTime(session.consent_at, actor.locale) : "None" },
                { label: t("consent.purpose"), value: session.purpose ? t(`purpose.${session.purpose}`) : "None" },
                { label: "Events received", value: session.stats.received ?? 0 },
                { label: "Events kept", value: session.stats.kept ?? 0 },
                { label: "Repeated events removed", value: session.stats.duplicatesRemoved ?? 0 },
                { label: "Session length", value: formatDuration(session.started_at, session.ended_at) },
              ]} />
              {removed.length > 0 && <p className="mt-5 text-sm text-muted-foreground"><T>Dropped before storage: </T>{removed.map((f) => <code key={f} className="mr-1.5 rounded-xs bg-surface px-1.5 py-0.5 font-mono text-xs text-ink">{f}</code>)}</p>}
            </Panel>
            <Panel title="How it was processed">
              {run && (
                <>
                  <ol className="space-y-3 text-sm">{run.steps.map((s) => <li key={s.agent} className="flex justify-between gap-4"><span><span className="font-medium text-ink"><T>{`${humanise(s.agent)} agent`}</T></span><span className="block text-muted-foreground"><T>{s.summary}</T></span></span><span className="shrink-0 font-mono text-xs text-muted-foreground">{s.ms} ms</span></li>)}</ol>
                  <p className="mt-4 border-t pt-4 text-sm text-muted-foreground"><T>{run.text_provider === "template" ? "Summaries use standard wording. No AI model was involved." : `Summaries were worded by ${run.text_model} through ${run.text_provider}. Checks and outcomes do not use AI.`}</T></p>
                </>
              )}
            </Panel>
          </div>
          <details className="rounded-lg border">
            <summary className="cursor-pointer px-5 py-4 font-medium"><T>Change consent and process again</T></summary>
            <div className="border-t p-5"><ConsentForm sessionId={id} canDecline={false} initialPurpose={session.purpose ?? undefined} initialTypes={session.consented_event_types} /></div>
          </details>
        </div>
      )}
      <div className="mt-8"><DeleteSession id={id} icon={<Trash2 aria-hidden />} /></div>
    </>
  );
}
