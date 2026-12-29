import { ChevronRight, FolderClock, Plug } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ActionButton } from "@/components/dashboard/action-button";
import { GitHubPanel } from "@/components/dashboard/github-panel";
import { EmptyState, PageHeader, Panel } from "@/components/shared/page";
import { DemoTag, SessionStatus } from "@/components/shared/status";
import { requirePageActor } from "@/lib/auth/session";
import { formatDateTime, formatDuration } from "@/lib/format";
import { translator } from "@/lib/i18n/dictionaries";
import { getGitHubAccount } from "@/services/github/connection";
import { listSessions, listSources } from "@/services/sessions/service";
import { T } from "@/lib/i18n/text";

export const metadata: Metadata = { title: "My sessions" };

export default async function SessionsPage() {
  const actor = await requirePageActor("candidate");
  const t = translator(actor.locale);
  const [sessions, sources, github] = await Promise.all([listSessions(actor), listSources(actor), getGitHubAccount(actor)]);
  const synthetic = sources.find((s) => s.is_synthetic && s.is_enabled);
  const add = synthetic && <ActionButton path="/api/sessions" body={{ sourceId: synthetic.id }} success="Demo sessions added">{t("sessions.add")}</ActionButton>;
  const hasDemo = sessions.some((s) => s.source_id === synthetic?.id);
  return (
    <>
      <PageHeader title={t("sessions.title")} lead={t("sessions.lead")} actions={!hasDemo && sessions.length > 0 ? add : undefined} />
      <div className="space-y-8">
        {sessions.length === 0 ? (
          <EmptyState icon={FolderClock} title={t("sessions.empty")} action={add}><T>{synthetic ? t("sessions.emptyBody") : "No session source is available right now."}</T></EmptyState>
        ) : (
          <ul className="divide-y rounded-lg border">
            {sessions.map((s) => (
              <li key={s.id}>
                <Link href={`/dashboard/sessions/${s.id}`} className="flex flex-wrap items-center gap-x-6 gap-y-3 px-5 py-4.5 transition-colors hover:bg-surface">
                  <span className="min-w-0 flex-1 basis-64">
                    <span className="block font-semibold text-ink"><T>{s.title}</T></span>
                    <span className="block text-sm text-muted-foreground"><T>{s.task_summary}</T></span>
                    <span className="mt-1 block text-sm text-muted-foreground"><T>{formatDateTime(s.started_at, actor.locale)}</T> · <T>{formatDuration(s.started_at, s.ended_at)}</T></span>
                  </span>
                  {s.is_demo && <DemoTag label={t("common.demo")} hint={t("common.demoHint")} />}
                  <SessionStatus status={s.status} t={t} />
                  <ChevronRight className="hidden size-4 text-muted-foreground sm:block" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        )}
        {(github || sources.some((s) => s.id === "github" && s.is_enabled)) && <GitHubPanel key={github?.login} login={github?.login ?? null} />}
        <Panel title="Session sources">
          <ul className="space-y-4">
            {sources.map((s) => (
              <li key={s.id} className="flex gap-3">
                <Plug className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                <div><p className="font-medium text-ink"><T>{s.name}</T><span className="ml-2 text-sm font-normal text-muted-foreground"><T>{s.connection.state === "not_connected" ? "Not connected" : !s.is_enabled ? "Turned off" : s.connection.state === "synthetic" ? "Synthetic" : "Available"}</T></span></p><p className="text-sm text-muted-foreground"><T>{s.connection.detail}</T></p></div>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  );
}
