import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { CreateCardButton } from "@/components/cards/create-card-button";
import { EvidenceTrack } from "@/components/cards/evidence-track";
import { Completeness } from "@/components/evidence/completeness";
import { ContextForm } from "@/components/evidence/context-form";
import { FollowUp } from "@/components/evidence/follow-up";
import { FlagList } from "@/components/evidence/flag-list";
import { SummaryText } from "@/components/evidence/summary-text";
import { OutcomeStatus } from "@/components/shared/status";
import { Button } from "@/components/ui/button";
import type { Translate } from "@/lib/i18n/dictionaries";
import { buildContent } from "@/services/cards/content";
import type { ClaimDetail } from "@/services/evidence/queries";
import { MissingItem } from "@/components/evidence/human-text";
import type { CaseDetail } from "@/services/reviews/service";
import { T } from "@/lib/i18n/text";

export function ClaimPanel({ claim, t, defaultExpiry, reviewCase, question, canLookUp = false }: { claim: ClaimDetail; t: Translate; defaultExpiry: number; reviewCase?: CaseDetail; question?: { text: string; lang: string } | null; canLookUp?: boolean }) {
  const caseId = reviewCase?.id;
  const card = claim.skill_cards.find((c) => c.status !== "revoked");
  const narrowed = claim.claim_text !== claim.drafted_text;
  const waiting = claim.outcome === "needs_context" && claim.context_status !== "provided";
  return (
    <article className="overflow-hidden rounded-lg border bg-card" aria-label={claim.title}>
      <div className="flex flex-wrap items-start justify-between gap-3 border-b px-5 py-4">
        <h2 className="text-lg font-semibold tracking-tight"><T>{claim.title}</T></h2>
        <OutcomeStatus outcome={claim.outcome} t={t} />
      </div>
      <div className="space-y-5 p-5">
        <div>
          <p lang="en" className="max-w-prose text-ink">{claim.claim_text}</p>
          {narrowed && <p className="mt-2 max-w-prose text-sm text-muted-foreground"><T>Withdrawn wording: </T><s lang="en">{claim.drafted_text}</s></p>}
        </div>
        <div><h3 className="mb-3 text-sm font-semibold">{t("claim.evidence")}</h3><EvidenceTrack evidence={buildContent(claim).evidence} /></div>
        {claim.missing_item && (
          <div className="rounded-md border border-gold/30 bg-gold-soft px-4 py-3">
            <p className="text-sm font-medium text-gold">{t("claim.missing")}</p>
            <p className="mt-0.5 text-ink"><MissingItem text={claim.missing_item} item={reviewCase} /></p>
            {question && waiting && <p lang={question.lang} data-no-translate className="mt-2 text-sm text-ink">{question.text}</p>}
          </div>
        )}
        {claim.authenticity_flags.length > 0 && claim.outcome === "flagged" && <FlagList flags={claim.authenticity_flags} />}
        {waiting && canLookUp && claim.context_status === "requested" && !card && <FollowUp claimId={claim.id} />}
        {waiting && claim.context_status !== "declined" && <ContextForm claimId={claim.id} />}
        {claim.outcome === "needs_context" && claim.context_status === "declined" && <p className="text-sm text-muted-foreground"><T>You declined to add context. That is not held against you, and the claim stays unverified.</T></p>}
        {claim.context_status === "provided" && (claim.outcome === "needs_context" || claim.outcome === "flagged") && <p className="text-sm text-muted-foreground"><T>Your context is with a reviewer.</T></p>}
        {claim.outcome === "flagged" && claim.context_status === "none" && <ContextForm claimId={claim.id} canDecline={false} />}
      </div>
      {(card || caseId || claim.outcome !== "rejected") && (
        <div className="flex flex-wrap gap-2 items-center border-t bg-surface px-5 py-4">
          {card ? <Button asChild><Link href={`/dashboard/cards/${card.id}`}><T>Open card</T></Link></Button> : claim.outcome !== "rejected" && <CreateCardButton claimId={claim.id} defaultExpiry={defaultExpiry} supported={claim.outcome === "supported"} label={t("cards.create")} />}
          {caseId && <Button asChild variant="outline"><Link href={`/dashboard/reviews/${caseId}`}><T>Open review</T></Link></Button>}
        </div>
      )}
      <details className="group/why border-t">
        <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-3.5 text-sm font-medium hover:bg-surface focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden"><T>How this was checked, and what it does not show</T><ChevronDown className="size-4 transition-transform group-open/why:rotate-180" aria-hidden /></summary>
        <div className="space-y-6 border-t p-5">
          <SummaryText en={claim.summary_en} mr={claim.summary_mr} />
          <div><h3 className="mb-3 text-sm font-semibold">{t("claim.why")}</h3><Completeness checks={claim.checks} /></div>
          <div className="border-l-2 border-gold/50 pl-3.5 text-sm"><h3 className="font-semibold">{t("claim.limits")}</h3><ul className="mt-1 space-y-1 text-muted-foreground">{claim.limitations.map((l) => <li key={l}><T>{l}</T></li>)}</ul></div>
        </div>
      </details>
    </article>
  );
}
