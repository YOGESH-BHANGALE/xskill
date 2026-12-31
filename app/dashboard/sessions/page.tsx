import { ArrowRight, FolderClock, Plug } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ActionButton } from "@/components/dashboard/action-button";
import { GitHubPanel } from "@/components/dashboard/github-panel";
import { More } from "@/components/shared/more";
import { EmptyState, PageHeader, Panel } from "@/components/shared/page";
import { DemoTag, SessionStatus } from "@/components/shared/status";
import { requirePageActor } from "@/lib/auth/session";
import { formatDateTime, formatDuration } from "@/lib/format";
import { translator } from "@/lib/i18n/dictionaries";
import { getGitHubAccount } from "@/services/github/connection";
import { listSessions, listSources } from "@/services/sessions/service";
import { cn } from "@/lib/utils";
import { T } from "@/lib/i18n/text";

export const metadata: Metadata = { title: "My work" };

export default async function SessionsPage() {
  const actor = await requirePageActor("candidate");
  const t = translator(actor.locale);
  const [sessions, sources, github] = await Promise.all([listSessions(actor), listSources(actor), getGitHubAccount(actor)]);
  const synthetic = sources.find((s) => s.is_synthetic && s.is_enabled);
  const hasDemo = sessions.some((s) => s.source_id === synthetic?.id);
  const gitHubOn = github || sources.some((s) => s.id === "github" && s.is_enabled);
  const first = sessions.length === 0;
  const demo = synthetic && !hasDemo && (
    <Panel title="Try with a demo" description="No work of your own needed.">
      <p className="text-sm text-muted-foreground"><T>Three invented work sessions, clearly labelled as demo. The quickest way to see how a card is made.</T></p>
      <ActionButton className="mt-5" path="/api/sessions" body={{ sourceId: synthetic.id }} success="Demo work added">{t("sessions.add")}</ActionButton>
    </Panel>
  );
  return (
    <>
      <PageHeader title={t("sessions.title")} lead={first ? "How would you like to start?" : t("sessions.lead")} />
      <div className="space-y-8">
        {!first && (
          <ul className="space-y-3">
            {sessions.map((s) => (
              <li key={s.id}>
                <Link href={`/dashboard/sessions/${s.id}`} className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-lg border bg-card px-5 py-4.5 shadow-soft transition-colors hover:border-primary/50 focus-visible:outline-2 focus-visible:outline-primary">
                  <span className="min-w-0 flex-1 basis-72">
                    <span className="flex flex-wrap items-center gap-2"><span className="font-semibold text-ink"><T>{s.title}</T></span>{s.is_demo && <DemoTag label={t("common.demo")} hint={t("common.demoHint")} />}</span>
                    <span className="mt-0.5 block text-sm text-muted-foreground"><T>{s.task_summary}</T></span>
                    <span className="mt-1 block text-sm text-muted-foreground"><T>{formatDateTime(s.started_at, actor.locale)}</T> · <T>{formatDuration(s.started_at, s.ended_at)}</T></span>
                  </span>
                  <SessionStatus status={s.status} t={t} />
                  <span className={cn("flex items-center gap-1.5 rounded-md px-3.5 py-2 text-sm font-medium", s.status === "processed" ? "border border-input text-ink" : "bg-primary text-white")}><T>{s.status === "processed" ? "See result" : "Start"}</T><ArrowRight className="size-4" aria-hidden /></span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {(gitHubOn || demo) && (
          <section>
            {!first && <h2 className="mb-3 text-lg font-semibold tracking-tight"><T>Add more work</T></h2>}
            <div className={cn("grid items-start gap-5", gitHubOn && demo && "lg:grid-cols-2")}>{demo}{gitHubOn && <GitHubPanel key={github?.login} login={github?.login ?? null} />}</div>
          </section>
        )}
        {first && !gitHubOn && !demo && <EmptyState icon={FolderClock} title={t("sessions.empty")}><T>No session source is available right now.</T></EmptyState>}
        <More title="Where work can come from" hint="Every source, and whether it is connected.">
          <ul className="space-y-4">
            {sources.map((s) => (
              <li key={s.id} className="flex gap-3">
                <Plug className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                <div><p className="font-medium text-ink"><T>{s.name}</T><span className="ml-2 text-sm font-normal text-muted-foreground"><T>{s.connection.state === "not_connected" ? "Not connected" : !s.is_enabled ? "Turned off" : s.connection.state === "synthetic" ? "Synthetic" : "Available"}</T></span></p><p className="text-sm text-muted-foreground"><T>{s.connection.detail}</T></p></div>
              </li>
            ))}
          </ul>
        </More>
      </div>
    </>
  );
}
