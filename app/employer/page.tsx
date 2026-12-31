import { ChevronRight, Inbox, KeyRound, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { CountBars } from "@/components/charts/count-bars";
import { VerificationChart } from "@/components/charts/verification-chart";
import { OrgNotice } from "@/components/employer/org-notice";
import { HomeSearch } from "@/components/employer/search-box";
import { VerifyLookup } from "@/components/forms/verify-lookup";
import { More } from "@/components/shared/more";
import { PageHeader, StatStrip } from "@/components/shared/page";
import { requirePageActor } from "@/lib/auth/session";
import { T } from "@/lib/i18n/text";
import { skillNames } from "@/lib/skill-names";
import { verificationStats } from "@/services/admin/service";
import { listedSkillCounts, requirePageOrg } from "@/services/employer";
import { listOutgoingRequests, listSharedCards } from "@/services/permissions/service";

function Shortcut({ href, icon: Icon, title, count, body }: { href: string; icon: LucideIcon; title: string; count: number; body: string }) {
  return (
    <Link href={href} className="flex items-center gap-4 rounded-lg border bg-card p-5 shadow-soft transition-colors hover:border-primary/50 focus-visible:outline-2 focus-visible:outline-primary">
      <span className="grid size-11 shrink-0 place-items-center rounded-md bg-primary-soft text-primary"><Icon className="size-5" aria-hidden /></span>
      <span className="min-w-0 flex-1"><span className="block font-semibold text-ink"><T>{title}</T></span><span className="block text-sm text-muted-foreground"><T>{body}</T></span></span>
      <span className="text-2xl font-semibold text-ink">{count}</span>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
    </Link>
  );
}

export default async function EmployerPage() {
  const actor = await requirePageActor("recruiter");
  const org = await requirePageOrg(actor);
  if (org.status === "suspended") return <><PageHeader title={org.name} /><OrgNotice status="suspended" /></>;
  const [stats, shared, requests, counts, names] = await Promise.all([
    verificationStats(org.id), listSharedCards(actor), listOutgoingRequests(actor),
    org.status === "verified" ? listedSkillCounts(actor) : [], skillNames(actor.db),
  ]);
  const live = shared.filter((s) => !s.ended_at);
  const waiting = requests.filter((r) => r.status === "pending").length;
  const skills = counts.filter((c) => c.cards > 0).sort((a, b) => b.cards - a.cards).slice(0, 4);
  return (
    <>
      <PageHeader title={org.name} lead="Find people by skill, or check a card someone sent you." />
      <div className="space-y-6">
        {org.status === "pending" ? <OrgNotice status="pending" /> : (
          <section aria-labelledby="find" className="rounded-lg border border-primary/15 bg-mint p-5 shadow-soft sm:p-8">
            <h2 id="find" className="text-xl font-semibold tracking-tight sm:text-2xl"><T>Which skill are you looking for?</T></h2>
            <p className="mt-1.5 mb-5 text-muted-foreground"><T>You see the evidence first. Names stay hidden until people agree to share them.</T></p>
            <HomeSearch />
            <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
              {skills.map((s) => { const name = names.get(s.slug) ?? s.slug; return <Link key={s.slug} href={`/employer/discover?q=${encodeURIComponent(name)}`} className="rounded-full border border-input bg-background px-3.5 py-1.5 font-medium text-ink transition-colors hover:border-primary hover:text-primary"><T>{name}</T></Link>; })}
              <Link href="/employer/skills" className="px-1.5 py-1.5 font-medium text-primary underline underline-offset-4"><T>See all skills</T></Link>
            </div>
          </section>
        )}
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <section aria-labelledby="check" className="rounded-lg border bg-card p-5 shadow-soft sm:p-6">
            <h2 id="check" className="text-lg font-semibold tracking-tight"><T>Check a card you were sent</T></h2>
            <p className="mt-1 mb-5 text-muted-foreground"><T>Paste the link from the candidate. You will see at once if the card was changed after signing.</T></p>
            <VerifyLookup />
          </section>
          <div className="grid gap-4">
            <Shortcut href="/employer/shared" icon={Inbox} title="Shared with me" count={live.length} body="Cards that candidates opened for you" />
            <Shortcut href="/employer/requests" icon={KeyRound} title="My requests" count={waiting} body="Waiting for an answer" />
          </div>
        </div>
        <More title="Numbers and charts" hint="Checks made by your organisation">
          <div className="space-y-6">
            <StatStrip items={[
              { label: "Checks made", value: stats.total, href: "/employer/history" },
              { label: "Average check", value: stats.total ? `${stats.averageMs} ms` : "None yet" },
              { label: "With identity details", value: live.filter((s) => s.identity_fields.length).length, href: "/employer/shared" },
            ]} />
            <div className="grid gap-8 lg:grid-cols-2">
              <section><h2 className="font-semibold"><T>Your checks</T></h2><p className="mb-4 text-sm text-muted-foreground"><T>Last 14 days</T></p><VerificationChart data={stats.daily} /></section>
              <section><h2 className="mb-4 font-semibold"><T>Results of all checks</T></h2><CountBars empty="Open a card to make your first check." items={[
                { label: "Valid", value: stats.valid }, { label: "Invalid signature", value: stats.invalid }, { label: "Revoked", value: stats.revoked },
                { label: "Review pending", value: stats.reviewPending }, { label: "Expired", value: stats.expired }, { label: "Incomplete or unsigned", value: stats.incomplete },
              ]} /></section>
            </div>
          </div>
        </More>
      </div>
    </>
  );
}
