import { Check, Info } from "lucide-react";
import { EvidenceGraph } from "@/components/cards/evidence-graph";
import { SignatureDetails } from "@/components/cards/signature-details";
import { SkillRecord } from "@/components/cards/skill-record";
import { Completeness } from "@/components/evidence/completeness";
import { SummaryText } from "@/components/evidence/summary-text";
import { More } from "@/components/shared/more";
import { Definition, Panel } from "@/components/shared/page";
import { DemoTag, RESULTS, ResultStatus } from "@/components/shared/status";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Verification } from "@/services/verification/service";
import { T } from "@/lib/i18n/text";

const BANNER = { good: "border-primary/30 bg-primary-soft text-primary", warn: "border-gold/30 bg-gold-soft text-gold", bad: "border-destructive/30 bg-destructive-soft text-destructive", info: "border-cyan/30 bg-cyan-soft text-cyan", quiet: "border-input bg-surface text-ink" };

const ICON = { good: "bg-primary text-white", warn: "bg-gold text-white", bad: "bg-destructive text-white", info: "bg-cyan text-white", quiet: "bg-ink text-white" };
/** Closed detail still belongs on paper. */
const PRINT = "shadow-soft print:[&::details-content]:[content-visibility:visible]";

export function ResultBanner({ v }: { v: Verification }) {
  const r = RESULTS[v.result];
  return (
    <section aria-label="Verification result" data-result={v.result} className={cn("flex flex-wrap items-center gap-x-5 gap-y-4 rounded-lg border p-5 shadow-soft sm:p-7", BANNER[r.tone])}>
      <span className={cn("grid size-14 shrink-0 place-items-center rounded-full sm:size-16", ICON[r.tone])}><r.icon className="size-7 sm:size-8" aria-hidden /></span>
      <div className="min-w-0 flex-1 basis-56"><h1 className="text-2xl font-semibold tracking-tight text-inherit sm:text-3xl"><T>{r.label}</T></h1><p className="mt-1 max-w-prose text-foreground sm:text-lg"><T>{r.detail}</T></p><p className="mt-2 text-sm text-foreground/80"><T>{`Checked ${formatDateTime(v.verifiedAt)} in ${v.durationMs} ms`}</T></p></div>
      {v.card.isDemo && <DemoTag />}
    </section>
  );
}

/** What a check can and cannot tell. Always in view, whatever the result. */
function Meaning() {
  return (
    <section aria-label="What this proves" className="grid gap-x-8 gap-y-5 rounded-lg border bg-card p-5 shadow-soft sm:grid-cols-2 sm:p-6">
      <div className="flex gap-3"><Check className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden /><div><h2 className="font-semibold"><T>What a valid card proves</T></h2><p className="mt-1 text-muted-foreground"><T>The record is unchanged since it was signed.</T></p></div></div>
      <div className="flex gap-3"><Info className="mt-0.5 size-5 shrink-0 text-gold" aria-hidden /><div><h2 className="font-semibold"><T>What it does not prove</T></h2><p className="mt-1 text-muted-foreground"><T>Who did the work, or that every event was honest.</T></p></div></div>
    </section>
  );
}

/** One view of a checked card, for the public page and the employer area. The answer comes first and the proof is one click away. */
export function VerificationView({ v, identity, skillNames, children }: { v: Verification; identity: string; skillNames: Map<string, string>; children?: React.ReactNode }) {
  const { card, signature } = v;
  const p = card.signed?.payload;
  const broken = v.result === "invalid_signature";
  return (
    <div className="space-y-6">
      <ResultBanner v={v} />
      <div className={cn("grid items-start gap-6", children && "lg:grid-cols-[minmax(0,1fr)_320px]")}>
        <div className="min-w-0 space-y-6">
          {p ? (
            <>
              <div className={cn(broken && "opacity-60")}>
                <SkillRecord title={p.title} claim={p.claim} evidence={p.evidence} issuer={v.issuer} status={<ResultStatus result={v.result} />} verified={v.result === "valid"} version={p.version} issuedAt={card.signed!.signedAt} hash={card.signed!.payloadHash} identity={identity} limitations={p.limitations} synthetic={p.synthetic} summary={<SummaryText en={p.summary.en} mr={p.summary.mr} initial="en" />} />
              </div>
              <Meaning />
              {!broken && (
                <section className="rounded-lg border bg-card p-5 shadow-soft sm:p-6">
                  <h2 className="text-lg font-semibold tracking-tight"><T>Why this skill is claimed</T></h2>
                  <div className="mt-4"><Completeness checks={p.checks} /></div>
                  <p className="mt-4 text-sm text-muted-foreground"><T>{p.humanReviewed ? "A human reviewer also assessed this claim." : "These checks were made by fixed rules. No human review was needed."}</T></p>
                </section>
              )}
              {!broken && <More title="See the evidence as a map" hint="From the skill to each event and the signature" className={PRINT}><EvidenceGraph skills={p.skillSlugs.map((s) => skillNames.get(s) ?? s)} title={p.title} evidence={p.evidence} signed={{ version: p.version, hash: card.signed!.payloadHash }} /></More>}
              {signature && <More title="Signature details" hint="For technical readers" open={broken} className={PRINT}><SignatureDetails check={signature} record={card.signed!} /></More>}
            </>
          ) : (
            <>
              <Panel title={card.title} className="shadow-soft">
                <p className="max-w-prose"><T>{v.result === "review_pending" ? "The checks noticed something a person should look at. That is a question, not a finding against the candidate." : v.result === "evidence_incomplete" ? "The candidate has been asked for the missing item. Until then no claim is shown here as fact." : "Nothing has been signed for this card, so there is nothing to verify."}</T></p>
              </Panel>
              <Meaning />
            </>
          )}
          <More title="Dates and record details" hint="Issuer, card ID, version and expiry" className={PRINT}>
            <Definition items={[
              { label: "Issuer", value: v.issuer ?? "None" },
              { label: "Card ID", value: <span className="font-mono text-xs">{card.cardId}</span> },
              { label: "Version", value: card.signed?.version ?? "Not signed" },
              { label: "Created", value: formatDateTime(card.createdAt) },
              ...(card.signed ? [{ label: "Signed", value: formatDateTime(card.signed.signedAt) }] : []),
              { label: "Verified", value: formatDateTime(v.verifiedAt) },
              { label: "Expires", value: p?.expiresAt ? formatDateTime(p.expiresAt) : "No end date" },
              ...(card.revokedAt ? [{ label: "Revoked", value: formatDateTime(card.revokedAt) }] : []),
              { label: "Candidate identity", value: identity },
            ]} />
            {card.history.length > 1 && <div className="mt-5 border-t pt-4 text-sm"><p className="font-medium text-ink"><T>Earlier versions</T></p><ul className="mt-1 text-muted-foreground">{card.history.slice(1).map((h) => <li key={h.version}><T>{`Version ${h.version}, signed ${formatDateTime(h.signedAt)}`}</T></li>)}</ul></div>}
          </More>
        </div>
        {children && <aside className="space-y-6">{children}</aside>}
      </div>
    </div>
  );
}
