import type { Metadata } from "next";
import Link from "next/link";
import { OrgNotice } from "@/components/employer/org-notice";
import { PageHeader, Panel } from "@/components/shared/page";
import { requirePageActor } from "@/lib/auth/session";
import { plural } from "@/lib/format";
import { listedSkillCounts, requirePageOrg } from "@/services/employer";
import { listSkillCatalogue, type SkillInfo } from "@/services/evidence/queries";
import { T } from "@/lib/i18n/text";

export const metadata: Metadata = { title: "Skill search" };

export default async function SkillSearchPage() {
  const actor = await requirePageActor("recruiter");
  const org = await requirePageOrg(actor);
  const header = <PageHeader title="Skill search" lead="Pick a skill to see the people who have a card for it." />;
  if (org.status !== "verified") return <>{header}<OrgNotice status={org.status} /></>;
  const [catalogue, counts] = await Promise.all([listSkillCatalogue(actor.db), listedSkillCounts(actor)]);
  const by = new Map(counts.map((c) => [c.slug, c]));
  const groups = new Map<string, SkillInfo[]>();
  for (const s of catalogue) if (s.skill_categories.is_active) groups.set(s.skill_categories.name, [...(groups.get(s.skill_categories.name) ?? []), s]);
  const row = "flex items-center justify-between gap-6 px-5 py-4";
  return (
    <>
      {header}
      <div className="space-y-6">
        {[...groups].map(([name, skills]) => (
          <Panel key={name} title={name} bodyClassName="p-0">
            <ul className="divide-y">
              {skills.map((s) => {
                const c = by.get(s.slug);
                const body = (
                  <>
                    <span className="min-w-0"><span className="block font-medium text-ink"><T>{s.name}</T></span><span className="block text-sm text-muted-foreground"><T>{s.description}</T></span></span>
                    <span className="shrink-0 text-sm text-muted-foreground"><T>{c ? `${plural(c.cards, "card")}${c.reviewed ? `, ${c.reviewed} human reviewed` : ""}` : "No cards yet"}</T></span>
                  </>
                );
                return <li key={s.slug}>{c ? <Link href={`/employer/discover?q=${encodeURIComponent(s.name)}`} className={`${row} transition-colors hover:bg-surface`}><T>{body}</T></Link> : <div className={row}><T>{body}</T></div>}</li>;
              })}
            </ul>
          </Panel>
        ))}
      </div>
    </>
  );
}
