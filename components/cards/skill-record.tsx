import { EyeOff, UserRound } from "lucide-react";
import type { ReactNode } from "react";
import { EvidenceTrack } from "@/components/cards/evidence-track";
import { DemoTag } from "@/components/shared/status";
import { formatDate, shortHash } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { CardEvidence } from "@/types/domain";
import { T } from "@/lib/i18n/text";

export interface SkillRecordProps {
  title: string;
  claim: string;
  evidence: CardEvidence[];
  issuer: string | null;
  status: ReactNode;
  /** Only `true` draws the green spine. It must come from a completed check. */
  verified: boolean;
  version?: number;
  issuedAt?: string | null;
  hash?: string | null;
  identity?: string;
  limitations?: string[];
  synthetic?: boolean;
  summary?: ReactNode;
  footer?: ReactNode;
  headingLevel?: "h2" | "h3";
  className?: string;
}

/** The skill card, drawn as a document. The same component is used everywhere a card appears. */
export function SkillRecord({ title, claim, evidence, issuer, status, verified, version, issuedAt, hash, identity, limitations, synthetic, summary, footer, headingLevel: H = "h2", className }: SkillRecordProps) {
  return (
    <article className={cn("relative overflow-hidden rounded-lg border bg-card text-left text-foreground shadow-record print:shadow-none", className)}>
      <span aria-hidden className={cn("absolute inset-y-0 left-0 w-1", verified ? "bg-primary" : "bg-input")} />
      <div className="flex flex-wrap items-center justify-between gap-3 border-b py-3.5 pr-5 pl-6">
        <p className="text-sm text-muted-foreground">{issuer ? <><T>Issued by </T><span className="font-medium text-ink">{issuer}</span></> : <T>Not issued</T>}</p>
        <div className="flex flex-wrap gap-2">{synthetic && <DemoTag />}{status}</div>
      </div>
      <div className="space-y-5 py-5 pr-5 pl-6">
        <div>
          <H className="text-xl leading-snug font-semibold tracking-tight"><T>{title}</T></H>
          <p lang="en" className="mt-2 text-foreground">{claim}</p>
          {summary}
        </div>
        <EvidenceTrack evidence={evidence} />
        {limitations && limitations.length > 0 && (
          <div className="border-l-2 border-gold/50 pl-3.5 text-sm">
            <p className="font-medium text-ink"><T>What this does not show</T></p>
            <ul className="mt-1 space-y-1 text-muted-foreground">{limitations.map((l) => <li key={l}><T>{l}</T></li>)}</ul>
          </div>
        )}
      </div>
      <dl className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t bg-surface py-3 pr-5 pl-6 text-xs text-muted-foreground">
        {identity && (
          <div className="flex items-center gap-1.5">
            {identity === "Hidden" ? <EyeOff className="size-3.5" aria-hidden /> : <UserRound className="size-3.5" aria-hidden />}
            <dt><T>Identity</T></dt><dd className="font-medium text-ink"><T>{identity}</T></dd>
          </div>
        )}
        {version !== undefined && <div className="flex gap-1.5"><dt><T>Version</T></dt><dd className="font-medium text-ink">{version}</dd></div>}
        {issuedAt && <div className="flex gap-1.5"><dt><T>Signed</T></dt><dd className="font-medium text-ink"><T>{formatDate(issuedAt)}</T></dd></div>}
        {hash && <div className="flex gap-1.5"><dt><T>SHA-256</T></dt><dd className="font-mono text-ink">{shortHash(hash)}</dd></div>}
      </dl>
      {footer}
    </article>
  );
}
