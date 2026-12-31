import { SearchX } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { CardResult } from "@/components/employer/card-result";
import { OrgNotice } from "@/components/employer/org-notice";
import { SearchForm } from "@/components/employer/search-form";
import { EmptyState, PageHeader, Pager } from "@/components/shared/page";
import { Button } from "@/components/ui/button";
import { requirePageActor } from "@/lib/auth/session";
import { plural } from "@/lib/format";
import { translator } from "@/lib/i18n/dictionaries";
import { searchSchema } from "@/lib/validation/schemas";
import { requirePageOrg } from "@/services/employer";
import { listSkillCatalogue } from "@/services/evidence/queries";
import { PAGE_SIZE, searchCards } from "@/services/permissions/service";
import { T } from "@/lib/i18n/text";

export const metadata: Metadata = { title: "Find people" };
const EVIDENCE = ["test_run", "code_edit", "error_observed", "debug_inspection", "version_commit"] as const;

export default async function DiscoverPage({ searchParams }: PageProps<"/employer/discover">) {
  const raw = await searchParams;
  const actor = await requirePageActor("recruiter");
  const org = await requirePageOrg(actor);
  const header = <PageHeader title="Find people" lead="Search by skill and see the evidence behind it. College and reputation are not used." />;
  if (org.status !== "verified") return <>{header}<OrgNotice status={org.status} /></>;
  const f = searchSchema.parse({ q: raw.q ?? "", category: raw.category, state: raw.state, evidence: raw.evidence, page: raw.page ?? 1 });
  const { page, ...filters } = f;
  const [{ hits, total }, catalogue] = await Promise.all([searchCards(actor, f), listSkillCatalogue(actor.db)]);
  const names = new Map(catalogue.map((s) => [s.slug, s.name]));
  const categories = [...new Map(catalogue.filter((s) => s.skill_categories.is_active).map((s) => [s.skill_categories.slug, s.skill_categories])).values()];
  const t = translator("en");
  const href = (to: number) => {
    const p = new URLSearchParams({ page: String(to) });
    for (const [k, v] of Object.entries(filters)) if (v) p.set(k, v);
    return `/employer/discover?${p}`;
  };
  return (
    <>
      {header}
      <SearchForm key={JSON.stringify(filters)} initial={filters} categories={categories} evidence={EVIDENCE.map((e) => ({ value: e, label: t(`event.${e}`) }))} />
      {hits.length === 0 ? <EmptyState icon={SearchX} title="No cards match" action={<Button asChild variant="outline"><Link href="/employer/skills"><T>See all skills</T></Link></Button>}><T>Try a broader word or remove a filter.</T></EmptyState> : (
        <>
          <p className="mb-3 text-sm text-muted-foreground" role="status"><T>{plural(total, "card")}</T> · <T>Best skill match first, then most evidence, then newest</T></p>
          <ul className="space-y-4">{hits.map((h) => <CardResult key={h.card_id} hit={h} skills={names} />)}</ul>
          <Pager page={page} total={total} size={PAGE_SIZE} href={href} />
        </>
      )}
    </>
  );
}
