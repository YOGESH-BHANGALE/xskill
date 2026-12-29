import Link from "next/link";
import { notFound } from "next/navigation";
import { CASE_KIND, CASE_STATUS, CaseHistory } from "@/components/evidence/case-history";
import { ContextForm } from "@/components/evidence/context-form";
import { FlagList } from "@/components/evidence/flag-list";
import { NoteDialog } from "@/components/forms/note-dialog";
import { PageHeader, Panel } from "@/components/shared/page";
import { OutcomeStatus } from "@/components/shared/status";
import { Button } from "@/components/ui/button";
import { requirePageActor } from "@/lib/auth/session";
import { translator } from "@/lib/i18n/dictionaries";
import { isUuid, orNotFound } from "@/lib/ids";
import { getClaim } from "@/services/evidence/queries";
import { getCase } from "@/services/reviews/service";

export default async function CandidateCasePage({ params }: PageProps<"/dashboard/reviews/[id]">) {
  const { id } = await params;
  const actor = await requirePageActor("candidate");
  const t = translator(actor.locale);
  if (!isUuid(id)) notFound();
  const item = await orNotFound(getCase(actor, id));
  if (item.candidate_id !== actor.id) notFound();
  const claim = await getClaim(actor, item.claim_id);
  const canAppeal = item.status === "decided" && item.reviewer_decisions.some((d) => d.decision !== "request_context") && item.appeals.length === 0;
  return (
    <>
      <PageHeader back={{ href: "/dashboard/reviews", label: t("reviews.title") }} title={claim.title} lead={`${CASE_KIND[item.kind]}. ${CASE_STATUS[item.status]}.`} actions={<OutcomeStatus outcome={claim.outcome} t={t} />} />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          <Panel title="Claim" actions={<Link className="text-sm font-medium text-primary underline-offset-4 hover:underline" href={`/dashboard/sessions/${claim.session_id}`}>Open session</Link>}><p className="max-w-prose">{claim.claim_text}</p></Panel>
          {claim.authenticity_flags.length > 0 && <Panel title="Why it was flagged"><FlagList flags={claim.authenticity_flags} /></Panel>}
          <Panel title="History"><CaseHistory item={item} contexts={claim.claim_contexts} /></Panel>
        </div>
        <aside className="space-y-6">
          {(item.status === "awaiting_context" || (item.status === "open" && claim.context_status === "none")) && <Panel title="Your side">{claim.missing_item && <p className="mb-4 text-sm">{claim.missing_item}</p>}<ContextForm claimId={claim.id} canDecline={item.status === "awaiting_context"} /></Panel>}
          {canAppeal && <Panel title="Do you disagree?"><p className="mb-4 text-sm text-muted-foreground">You can appeal once. A reviewer who has not seen this case before will decide.</p><NoteDialog trigger={<Button variant="outline" className="w-full">Appeal this decision</Button>} title="Appeal this decision" description="Explain what the reviewer missed or misread. The first decision stays in the history." label="Your reason" field="reason" path="/api/appeals" extra={{ caseId: id }} confirm="Send appeal" success="Appeal sent" min={20} max={2000} /></Panel>}
          {!canAppeal && item.status !== "awaiting_context" && claim.context_status !== "none" && <Panel title="What happens now"><p className="text-sm text-muted-foreground">{item.status === "open" ? "A reviewer will read your context. You will get a notification." : item.status === "appealed" ? "A second reviewer is looking at your appeal." : "This case is finished. The full history stays available to you."}</p></Panel>}
        </aside>
      </div>
    </>
  );
}
