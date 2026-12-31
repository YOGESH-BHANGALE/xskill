import type { Metadata } from "next";
import { ActionButton } from "@/components/dashboard/action-button";
import { PageHeader } from "@/components/shared/page";
import { requirePageActor } from "@/lib/auth/session";
import { listSources } from "@/services/sessions/service";
import { T } from "@/lib/i18n/text";

export const metadata: Metadata = { title: "Session sources" };
const STATE = { not_connected: "Not connected", synthetic: "Synthetic data", connected: "Available" } as Record<string, string>;

export default async function SourcesPage() {
  const sources = await listSources(await requirePageActor("admin"));
  return (
    <>
      <PageHeader title="Session sources" lead="Where candidates can bring sessions from. A source without a working connection cannot be turned on." />
      <ul className="divide-y overflow-hidden rounded-lg border bg-card">
        {sources.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-5">
            <div className="max-w-prose"><h2 className="font-semibold"><T>{s.name}</T></h2><p className="text-sm"><T>{STATE[s.connection.state]}</T>. <T>{s.is_enabled ? "Turned on." : "Turned off."}</T></p><p className="mt-1 text-sm text-muted-foreground"><T>{s.connection.detail}</T></p></div>
            {s.connection.state !== "not_connected" && <ActionButton variant="outline" path="/api/admin" body={{ action: "set_source", sourceId: s.id, enabled: !s.is_enabled }} success={s.is_enabled ? "Source turned off" : "Source turned on"}><T>{s.is_enabled ? "Turn off" : "Turn on"}</T></ActionButton>}
          </li>
        ))}
      </ul>
    </>
  );
}
