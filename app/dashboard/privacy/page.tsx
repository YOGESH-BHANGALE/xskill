import { EyeOff } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { GrantsTable } from "@/components/dashboard/grants-table";
import { PageHeader, Panel, StatStrip } from "@/components/shared/page";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requirePageActor } from "@/lib/auth/session";
import { formatDateTime } from "@/lib/format";
import { translator } from "@/lib/i18n/dictionaries";
import { listCards } from "@/services/cards/service";
import { isLive, listGrants, listIdentityViews } from "@/services/permissions/service";
import { listSessions } from "@/services/sessions/service";
import { T } from "@/lib/i18n/text";

export const metadata: Metadata = { title: "Privacy centre" };

export default async function PrivacyPage() {
  const actor = await requirePageActor("candidate");
  const t = translator(actor.locale);
  const [grants, views, cards, sessions] = await Promise.all([listGrants(actor), listIdentityViews(actor), listCards(actor), listSessions(actor)]);
  const live = grants.filter((g) => isLive(g));
  const past = grants.filter((g) => !isLive(g));
  const consented = sessions.filter((s) => s.status === "processed");
  return (
    <>
      <PageHeader title={t("privacy.title")} lead={t("privacy.lead")} />
      <div className="space-y-8">
        <StatStrip items={[
          { label: "Employers who can see identity details", value: new Set(live.filter((g) => g.identity_fields.length).map((g) => g.org_id)).size },
          { label: "Employers with card access", value: new Set(live.map((g) => g.org_id)).size },
          { label: "Times identity was viewed", value: views.length >= 100 ? "100+" : views.length },
          { label: "Cards employers can find", value: cards.filter((c) => c.is_listed).length, href: "/dashboard/cards" },
        ]} />
        <Panel title="Active permissions" bodyClassName="p-0" actions={<Button asChild size="sm" variant="outline"><Link href="/dashboard/sharing"><T>Manage sharing</T></Link></Button>}>
          {live.length ? <GrantsTable grants={live} t={t} locale={actor.locale} /> : <p className="flex items-center gap-3 p-5 text-muted-foreground"><EyeOff className="size-5" aria-hidden /><T>Nobody can see your identity.</T></p>}
        </Panel>
        <Panel title="Who viewed your identity" description="Each time an employer opened details you had shared." bodyClassName="p-0">
          {views.length ? (
            <Table>
              <TableHeader><TableRow><TableHead><T>Employer</T></TableHead><TableHead><T>Details seen</T></TableHead><TableHead><T>When</T></TableHead></TableRow></TableHeader>
              <TableBody>{views.map((v) => <TableRow key={v.id}><TableCell className="font-medium text-ink"><T>{v.employer_organisations?.name ?? v.org_name ?? "Closed organisation"}</T></TableCell><TableCell>{v.fields.map((f) => t(`identity.${f}`)).join(", ")}</TableCell><TableCell>{formatDateTime(v.created_at, actor.locale)}</TableCell></TableRow>)}</TableBody>
            </Table>
          ) : <p className="p-5 text-muted-foreground"><T>No employer has opened your identity details.</T></p>}
        </Panel>
        {past.length > 0 && <Panel title="Ended and expired permissions" bodyClassName="p-0"><GrantsTable grants={past} t={t} locale={actor.locale} /></Panel>}
        <Panel title="Sessions you gave consent for">
          {consented.length ? <ul className="divide-y">{consented.map((s) => <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"><span><span className="block font-medium text-ink"><T>{s.title}</T></span><span className="block text-sm text-muted-foreground">{s.purpose && t(`purpose.${s.purpose}`)}{s.consent_at && `, ${formatDateTime(s.consent_at, actor.locale)}`}</span></span><Button asChild size="sm" variant="outline"><Link href={`/dashboard/sessions/${s.id}`}><T>Review or delete</T></Link></Button></li>)}</ul> : <p className="text-muted-foreground"><T>You have not given consent for any session.</T></p>}
        </Panel>
      </div>
    </>
  );
}
