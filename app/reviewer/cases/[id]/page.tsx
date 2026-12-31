import type { Metadata } from "next";
import { Lock } from "lucide-react";
import { notFound } from "next/navigation";
import { EvidenceTrack } from "@/components/cards/evidence-track";
import { ActionButton } from "@/components/dashboard/action-button";
import { CASE_KIND, CASE_STATUS, CaseHistory } from "@/components/evidence/case-history";
import { Completeness } from "@/components/evidence/completeness";
import { FlagList } from "@/components/evidence/flag-list";
import { EvidenceTimeline, type TimelineLink } from "@/components/evidence/timeline";
import { DecisionForm } from "@/components/reviewer/decision-form";
import { PageHeader, Panel } from "@/components/shared/page";
import { DemoTag, OutcomeStatus } from "@/components/shared/status";
import { requirePageActor } from "@/lib/auth/session";
import { translator } from "@/lib/i18n/dictionaries";
import { isUuid, orNotFound } from "@/lib/ids";
import { buildContent } from "@/services/cards/content";
import { getClaim } from "@/services/evidence/queries";
import { getCase } from "@/services/reviews/service";
import { CaseReason, MissingItem } from "@/components/evidence/human-text";
import { T } from "@/lib/i18n/text";

export const metadata: Metadata = { title: "Review case" };

export default async function CasePage({ params }: PageProps<"/reviewer/cases/[id]">) {
  const { id } = await params;
  const actor = await requirePageActor("reviewer");
  if (!isUuid(id)) notFound();
  const item = await orNotFound(getCase(actor, id));
  if (item.candidate_id === actor.id) notFound();
  const t = translator("en");
  const back = { href: item.status === "appealed" ? "/reviewer/appeals" : "/reviewer", label: item.status === "appealed" ? "Appeal queue" : "Pending cases" };

  if (item.assigned_to !== actor.id) {
    const decidedBefore = item.status === "appealed" && item.reviewer_decisions.some((d) => d.reviewer_id === actor.id);
    return (
      <>
        <PageHeader back={back} title={CASE_KIND[item.kind]} lead={<CaseReason item={item} />} actions={item.is_demo && <DemoTag />} />
        <Panel className="max-w-xl"><Lock className="size-6 text-muted-foreground" aria-hidden /><p className="my-4"><T>Evidence and history open once the case is assigned to you. That keeps session data limited to the one person deciding.</T></p>{decidedBefore ? <p className="font-medium text-ink"><T>You decided this case before, so another reviewer must take the appeal.</T></p> : <ActionButton path={`/api/reviews/${id}/claim`} success="Case assigned to you" onConflict={back.href}><T>Take this case</T></ActionButton>}</Panel>
      </>
    );
  }
  const claim = await getClaim(actor, item.claim_id);
  const links = new Map<string, TimelineLink[]>(claim.claim_evidence_links.map((l) => [l.session_events.id, [{ title: claim.title, result: l.validation_result }]]));
  const open = item.status === "open" || item.status === "appealed";
  return (
    <>
      <PageHeader back={back} title={claim.title} lead={`${CASE_KIND[item.kind]}. ${open ? "Assigned to you" : CASE_STATUS[item.status]}.`} actions={<>{item.is_demo && <DemoTag />}<OutcomeStatus outcome={claim.outcome} t={t} /></>} />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-6">
          <Panel title="Claim">
            <p lang="en" className="max-w-prose">{claim.claim_text}</p>
            {claim.claim_text !== claim.drafted_text && <p className="mt-2 text-sm text-muted-foreground"><T>First draft: </T><s lang="en">{claim.drafted_text}</s></p>}
            <div className="mt-6"><EvidenceTrack evidence={buildContent(claim).evidence} /></div>
            {claim.missing_item && <p className="mt-5 rounded-md bg-gold-soft px-4 py-3 text-sm"><span className="font-medium text-gold"><T>Missing: </T></span><MissingItem text={claim.missing_item} item={item} /></p>}
          </Panel>
          {claim.authenticity_flags.length > 0 && <Panel title="Why it was flagged"><FlagList flags={claim.authenticity_flags} /></Panel>}
          <Panel title="Automated checks"><Completeness checks={claim.checks} /></Panel>
          <Panel title="Linked events"><EvidenceTimeline events={claim.claim_evidence_links.map((l) => l.session_events)} links={links} t={t} /></Panel>
        </div>
        <aside className="space-y-6">
          {open ? <Panel title={item.status === "appealed" ? "Decide the appeal" : "Your decision"}><DecisionForm key={item.updated_at} caseId={id} claim={claim.claim_text} appeal={item.status === "appealed"} /></Panel> : <Panel title={CASE_STATUS[item.status]}><p className="text-sm text-muted-foreground"><T>{item.status === "awaiting_context" ? "The candidate has been asked. The case returns to you when they answer." : "A decision is recorded. It cannot be changed here."}</T></p></Panel>}
          <Panel title="History"><CaseHistory item={item} contexts={claim.claim_contexts} viewerId={actor.id} /></Panel>
        </aside>
      </div>
    </>
  );
}
