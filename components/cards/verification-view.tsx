import { EvidenceGraph } from "@/components/cards/evidence-graph";
import { SignatureDetails } from "@/components/cards/signature-details";
import { SkillRecord } from "@/components/cards/skill-record";
import { Completeness } from "@/components/evidence/completeness";
import { SummaryText } from "@/components/evidence/summary-text";
import { Definition, Panel } from "@/components/shared/page";
import { DemoTag, RESULTS, ResultStatus } from "@/components/shared/status";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Verification } from "@/services/verification/service";
import { T } from "@/lib/i18n/text";

const BANNER = { good: "border-primary/30 bg-primary-soft text-primary", warn: "border-gold/30 bg-gold-soft text-gold", bad: "border-destructive/30 bg-destructive-soft text-destructive", info: "border-cyan/30 bg-cyan-soft text-cyan", quiet: "border-input bg-surface text-ink" };

export function ResultBanner({ v }: { v: Verification }) {
  const r = RESULTS[v.result];
  return (
    <section aria-label="Verification result" data-result={v.result} className={cn("flex flex-wrap items-start gap-4 rounded-lg border p-5 sm:p-6", BANNER[r.tone])}>
      <r.icon className="size-10 shrink-0" strokeWidth={1.5} aria-hidden />
      <div className="min-w-0 flex-1 basis-64"><h1 className="text-2xl font-semibold tracking-tight text-inherit"><T>{r.label}</T></h1><p className="mt-1 max-w-prose text-foreground"><T>{r.detail}</T></p><p className="mt-2 text-sm text-foreground/80"><T>{`Checked ${formatDateTime(v.verifiedAt)} in ${v.durationMs} ms`}</T></p></div>
      {v.card.isDemo && <DemoTag />}
    </section>
  );
}

/** One view of a checked card, for the public page and the employer area. */
export function VerificationView({ v, identity, skillNames, children }: { v: Verification; identity: string; skillNames: Map<string, string>; children?: React.ReactNode }) {
  const { card, signature } = v;
  const p = card.signed?.payload;
  const broken = v.result === "invalid_signature";
  return (
    <div className="space-y-6">
      <ResultBanner v={v} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-6">
          {p ? (
            <>
              <div className={cn(broken && "opacity-60")}>
                <SkillRecord title={p.title} claim={p.claim} evidence={p.evidence} issuer={v.issuer} status={<ResultStatus result={v.result} />} verified={v.result === "valid"} version={p.version} issuedAt={card.signed!.signedAt} hash={card.signed!.payloadHash} identity={identity} limitations={p.limitations} synthetic={p.synthetic} summary={<SummaryText en={p.summary.en} mr={p.summary.mr} initial="en" />} />
              </div>
              {!broken && (
                <>
                  <Panel title="Why this skill is claimed"><EvidenceGraph skills={p.skillSlugs.map((s) => skillNames.get(s) ?? s)} title={p.title} evidence={p.evidence} signed={{ version: p.version, hash: card.signed!.payloadHash }} /></Panel>
                  <Panel title="Supporting results"><Completeness checks={p.checks} /><p className="mt-4 text-sm text-muted-foreground"><T>{p.humanReviewed ? "A human reviewer also assessed this claim." : "These checks were made by fixed rules. No human review was needed."}</T></p></Panel>
                </>
              )}
              {signature && <Panel title="Signature"><SignatureDetails check={signature} record={card.signed!} /></Panel>}
            </>
          ) : (
            <Panel title={card.title}>
              <p className="max-w-prose"><T>{v.result === "review_pending" ? "The checks noticed something a person should look at. That is a question, not a finding against the candidate." : v.result === "evidence_incomplete" ? "The candidate has been asked for the missing item. Until then no claim is shown here as fact." : "Nothing has been signed for this card, so there is nothing to verify."}</T></p>
            </Panel>
          )}
        </div>
        <aside className="space-y-6">
          {children}
          <Panel title="Record">
            <Definition className="sm:grid-cols-1" items={[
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
          </Panel>
          <Panel title="What this proves"><p className="text-sm text-muted-foreground"><T>A valid signature shows the record is unchanged since it was signed. It does not prove who did the work or that every event was honest.</T></p></Panel>
        </aside>
      </div>
    </div>
  );
}
