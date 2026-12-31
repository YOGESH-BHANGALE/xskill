import Link from "next/link";
import { CountBars } from "@/components/charts/count-bars";
import { VerificationChart } from "@/components/charts/verification-chart";
import { OrgNotice } from "@/components/employer/org-notice";
import { HomeSearch } from "@/components/employer/search-box";
import { VerifyLookup } from "@/components/forms/verify-lookup";
import { PageHeader, Panel, StatStrip } from "@/components/shared/page";
import { requirePageActor } from "@/lib/auth/session";
import { T } from "@/lib/i18n/text";
import { verificationStats } from "@/services/admin/service";
import { listedSkillCounts, requirePageOrg } from "@/services/employer";
import { listSkillCatalogue } from "@/services/evidence/queries";
import { listOutgoingRequests, listSharedCards } from "@/services/permissions/service";

export default async function EmployerPage() {
  const actor = await requirePageActor("recruiter");
  const org = await requirePageOrg(actor, true);
  if (org.status === "suspended") return <><PageHeader title={org.name} /><OrgNotice status="suspended" /></>;
  const [stats, shared, requests, counts, catalogue] = await Promise.all([
    verificationStats(org.id), listSharedCards(actor), listOutgoingRequests(actor),
    org.status === "verified" ? listedSkillCounts(actor) : [], listSkillCatalogue(actor.db),
  ]);
  const live = shared.filter((s) => !s.ended_at);
  const names = new Map(catalogue.filter((s) => s.skill_categories.is_active).map((s) => [s.slug, s.name]));
  const skills = counts.filter((c) => c.cards > 0 && names.has(c.slug)).sort((a, b) => b.cards - a.cards).slice(0, 4);
  return (
    <>
      <PageHeader title={org.name} lead="Find people by skill, or check a card someone sent you." />
      <div className="space-y-6">
        {org.status === "pending" ? <OrgNotice status="pending" /> : (
          <section aria-labelledby="find" className="rounded-lg border bg-surface p-5 sm:p-6">
            <h2 id="find" className="text-xl font-semibold tracking-tight"><T>Which skill are you looking for?</T></h2>
            <p className="mt-1.5 mb-5 text-muted-foreground"><T>You see the evidence first. Names stay hidden until people agree to share them.</T></p>
            <HomeSearch />
            <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
              {skills.map((s) => { const name = names.get(s.slug) ?? s.slug; return <Link key={s.slug} href={`/employer/discover?q=${encodeURIComponent(name)}`} className="rounded-md border border-input bg-background px-3.5 py-1.5 font-medium text-ink transition-colors hover:border-primary hover:text-primary"><T>{name}</T></Link>; })}
              <Link href="/employer/skills" className="px-1.5 py-1.5 font-medium text-primary underline underline-offset-4"><T>See all skills</T></Link>
            </div>
          </section>
        )}
        <section aria-labelledby="check" className="rounded-lg border bg-card p-5 sm:p-6">
          <h2 id="check" className="text-lg font-semibold tracking-tight"><T>Check a card you were sent</T></h2>
          <p className="mt-1 mb-5 text-muted-foreground"><T>Paste the link from the candidate. You will see at once if the card was changed after signing.</T></p>
          <VerifyLookup />
        </section>
        <StatStrip items={[
          { label: "Cards shared with you", value: live.length, href: "/employer/shared" },
          { label: "With identity details", value: live.filter((s) => s.identity_fields.length).length, href: "/employer/shared" },
          { label: "Requests waiting", value: requests.filter((r) => r.status === "pending" && r.title).length, href: "/employer/requests" },
          { label: "Checks made", value: stats.total, href: "/employer/history" },
          { label: "Average check", value: stats.total ? `${stats.averageMs} ms` : "None yet" },
        ]} />
        <div className="grid gap-6 lg:grid-cols-2">
          <Panel title="Your checks" description="Last 14 days"><VerificationChart data={stats.daily} /></Panel>
          <Panel title="Results of all checks"><CountBars empty="Open a card to make your first check." items={[
            { label: "Valid", value: stats.valid }, { label: "Invalid signature", value: stats.invalid }, { label: "Revoked", value: stats.revoked },
            { label: "Review pending", value: stats.reviewPending }, { label: "Expired", value: stats.expired }, { label: "Incomplete or unsigned", value: stats.incomplete },
          ]} /></Panel>
        </div>
      </div>
    </>
  );
}
