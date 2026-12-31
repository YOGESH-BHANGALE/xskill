import { Trash2 } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DeleteSession } from "@/components/dashboard/delete-session";
import { ClaimPanel } from "@/components/evidence/claim-panel";
import { ConsentForm } from "@/components/evidence/consent-form";
import { EvidenceTimeline, type TimelineLink } from "@/components/evidence/timeline";
import { Journey } from "@/components/shared/journey";
import { More } from "@/components/shared/more";
import { Definition, PageHeader, Panel } from "@/components/shared/page";
import { DemoTag, SessionStatus } from "@/components/shared/status";
import { requirePageActor } from "@/lib/auth/session";
import { AppError } from "@/lib/errors";
import { formatDateTime, formatDuration, humanise, plural } from "@/lib/format";
import { translator } from "@/lib/i18n/dictionaries";
import { aiServiceName, readSetting } from "@/services/ai/settings";
import { claimsForSession, eventsForSession, latestRun, pausedOn } from "@/services/evidence/queries";
import { listCandidateCases } from "@/services/reviews/service";
import { getSession } from "@/services/sessions/service";
import { T } from "@/lib/i18n/text";

const WAITING = { missing_item: "The agent is paused until you answer.", human_review: "The agent is paused until a reviewer decides.", candidate_approval: "The agent is paused until you approve a card.", done: "The agent has finished." };
const isUuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);

export const metadata: Metadata = { title: "Work session" };

export default async function SessionPage({ params }: PageProps<"/dashboard/sessions/[id]">) {
  const { id } = await params;
  const actor = await requirePageActor("candidate");
  const t = translator(actor.locale);
  if (!isUuid(id)) notFound();
  const session = await getSession(actor, id).catch((e) => (e instanceof AppError && e.status === 404 ? notFound() : Promise.reject(e)));
  const aiService = await aiServiceName();
  const done = session.status === "processed";
  const [claims, events, run, cases, platform, paused] = done
    ? await Promise.all([claimsForSession(actor, id), eventsForSession(actor, id), latestRun(actor, id), listCandidateCases(actor), readSetting("platform", { defaultCardExpiryDays: 365 }), pausedOn(actor, id)])
    : [[], [], null, [], { defaultCardExpiryDays: 365 }, null];
  const asked = run?.steps.find((s) => s.agent === "investigator");
  const question = asked?.question ? { text: asked.question[actor.locale === "mr" ? "mr" : "en"], lang: actor.locale === "mr" ? "mr" : "en" } : null;
  const links = new Map<string, TimelineLink[]>();
  for (const c of claims) for (const l of c.claim_evidence_links) links.set(l.session_events.id, [...(links.get(l.session_events.id) ?? []), { title: c.title, result: l.validation_result }]);
  const RANK = { supported: 0, needs_context: 1, flagged: 2, rejected: 3 };
  const ordered = [...claims].sort((a, b) => RANK[a.outcome] - RANK[b.outcome]);
  const found = claims.filter((c) => c.outcome === "supported").length;
  const withReviewer = claims.length > 0 && claims.every((c) => c.outcome === "flagged");
  const removed = session.stats.fieldsRemoved ?? [];

  return (
    <>
      <PageHeader back={{ href: "/dashboard/sessions", label: t("sessions.title") }} title={session.title} lead={session.task_summary}
        actions={<>{session.is_demo && <DemoTag label={t("common.demo")} hint={t("common.demoHint")} />}<SessionStatus status={session.status} t={t} /></>} />
      <Journey current={done ? 1 : 0} className="mb-8 max-w-xl" />
      {!done && (
        <Panel title={t("consent.title")} description={t("consent.lead")}>
          {session.status === "declined" && <p className="mb-5 rounded-md bg-surface px-4 py-3">{t("consent.declined")}</p>}
          {session.status === "processing" && <p role="status" className="mb-5 rounded-md bg-surface px-4 py-3"><T>Xskill is still reading this work, or was interrupted. Reload the page in a minute. If nothing has changed by then, start again.</T></p>}
          {session.status === "failed" && <p role="alert" className="mb-5 rounded-md bg-destructive-soft px-4 py-3 text-destructive"><T>The session could not be processed. No new claims were made. You can try again.</T></p>}
          <ConsentForm sessionId={id} aiService={aiService} />
        </Panel>
      )}
      {done && (
        <div className="space-y-8">
          {claims.length > 0 && (
            <div>
              <h2 className="text-xl font-semibold tracking-tight"><T>{found > 0 ? `We found ${plural(found, "skill")} in this work` : withReviewer ? "A person needs to look at this first" : "We need a little more before a card can be made"}</T></h2>
              <p className="mt-1 text-muted-foreground"><T>{found > 0 ? "Choose one and make your card." : withReviewer ? "A reviewer checks it. You will get a notification with the decision." : "See below what is missing."}</T></p>
            </div>
          )}
          {ordered.map((c) => <ClaimPanel key={c.id} claim={c} t={t} defaultExpiry={platform.defaultCardExpiryDays} reviewCase={cases.find((k) => k.claim_id === c.id)} question={question} canLookUp={paused?.waiting_for === "missing_item" && !!paused.wanted} />)}
          <div className="space-y-3">
          <More title="Everything that was read" hint="Each event in order, and the skill it supports."><EvidenceTimeline events={events} links={links} t={t} /></More>
          <More title="What was collected and how it was checked" hint="Consent, what was dropped, and each checking step.">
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
                    <ol className="space-y-3 text-sm">{run.steps.map((s) => <li key={s.agent} className="flex justify-between gap-4"><span><span className="font-medium text-ink"><T>{`${humanise(s.agent)} agent`}</T></span><span className="block text-muted-foreground"><T>{s.summary}</T></span>{s.finding && <span lang="en" data-no-translate className="mt-1 block border-l-2 pl-3 text-ink">{s.finding}</span>}</span><span className="shrink-0 font-mono text-xs text-muted-foreground">{s.ms} ms</span></li>)}</ol>
                    <p className="mt-4 border-t pt-4 text-sm text-muted-foreground"><T>{run.text_provider === "template" ? "Summaries use standard wording. No AI model was involved." : `${run.text_model} was asked for help with questions and wording, through ${run.text_provider}. Checks and outcomes do not use AI.`}</T></p>
                    {paused && <p className="mt-3 text-sm font-medium text-ink"><T>{WAITING[paused.waiting_for ?? "done"]}</T></p>}
                  </>
                )}
              </Panel>
            </div>
          </More>
          <More title="Change my permission and check again"><ConsentForm sessionId={id} aiService={aiService} canDecline={false} initialPurpose={session.purpose ?? undefined} initialTypes={session.consented_event_types} /></More>
          </div>
        </div>
      )}
      <div className="mt-8"><DeleteSession id={id} icon={<Trash2 aria-hidden />} /></div>
    </>
  );
}
