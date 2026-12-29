import { Ban, CircleCheck, CircleDashed, CircleHelp, CircleX, Clock, FileSignature, FlaskConical, LoaderCircle, ShieldAlert, ShieldCheck, ShieldX, UserSearch, type LucideIcon } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { Translate } from "@/lib/i18n/dictionaries";
import { cn } from "@/lib/utils";
import type { ClaimOutcome, VerificationResult } from "@/types/domain";
import { T } from "@/lib/i18n/text";

type Tone = "good" | "warn" | "bad" | "info" | "quiet";
const TONES: Record<Tone, string> = {
  good: "border-primary/25 bg-primary-soft text-primary",
  warn: "border-gold/25 bg-gold-soft text-gold",
  bad: "border-destructive/25 bg-destructive-soft text-destructive",
  info: "border-cyan/25 bg-cyan-soft text-cyan",
  quiet: "border-border bg-surface text-muted-foreground",
};

/** Icon plus words, always. Colour is never the only signal. */
export function Status({ tone, icon: Icon, children, className }: { tone: Tone; icon: LucideIcon; children: React.ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex w-fit shrink-0 items-center gap-1.5 rounded-sm border px-2 py-0.5 text-xs font-medium whitespace-nowrap", TONES[tone], className)}>
      <Icon className="size-3.5" aria-hidden />
      {children}
    </span>
  );
}

const OUTCOME: Record<ClaimOutcome, [Tone, LucideIcon]> = { supported: ["good", CircleCheck], needs_context: ["warn", CircleHelp], flagged: ["info", UserSearch], rejected: ["bad", CircleX] };
export function OutcomeStatus({ outcome, t }: { outcome: ClaimOutcome; t: Translate }) {
  const [tone, icon] = OUTCOME[outcome];
  return <Status tone={tone} icon={icon}><T>{t(`outcome.${outcome}`)}</T></Status>;
}

// "Signed" is a stored state, not a check result, so it is not green. Only RESULTS.valid is.
const CARD = { draft: ["quiet", CircleDashed], approved: ["info", CircleCheck], signed: ["info", FileSignature], revoked: ["bad", Ban], rejected: ["quiet", CircleX] } as const satisfies Record<string, [Tone, LucideIcon]>;
export function CardStatus({ status, t }: { status: keyof typeof CARD; t: Translate }) {
  return <Status tone={CARD[status][0]} icon={CARD[status][1]}><T>{t(`card.${status}`)}</T></Status>;
}

const SESSION = { available: ["quiet", CircleDashed], declined: ["quiet", Ban], processing: ["info", LoaderCircle], processed: ["good", CircleCheck], failed: ["bad", CircleX] } as const satisfies Record<string, [Tone, LucideIcon]>;
export function SessionStatus({ status, t }: { status: keyof typeof SESSION; t: Translate }) {
  return <Status tone={SESSION[status][0]} icon={SESSION[status][1]}>{t(`session.${status}`)}</Status>;
}

export const RESULTS: Record<VerificationResult, { tone: Tone; icon: LucideIcon; label: string; detail: string }> = {
  valid: { tone: "good", icon: ShieldCheck, label: "Signature valid", detail: "This record has not changed since the issuer signed it." },
  invalid_signature: { tone: "bad", icon: ShieldX, label: "Signature invalid", detail: "The record does not match its signature. Do not rely on anything shown on this card." },
  revoked: { tone: "bad", icon: Ban, label: "Card revoked", detail: "The candidate withdrew this card. The signed record is kept for reference only." },
  expired: { tone: "warn", icon: Clock, label: "Card expired", detail: "The signature is intact, but the card is past its expiry date." },
  review_pending: { tone: "info", icon: UserSearch, label: "Review pending", detail: "A person is still assessing the claim on this card. Treat it as unverified until that is finished." },
  evidence_incomplete: { tone: "warn", icon: ShieldAlert, label: "Evidence incomplete", detail: "Part of the evidence is missing, so this claim has not been verified or signed." },
  not_issued: { tone: "quiet", icon: CircleDashed, label: "Not signed", detail: "This card is a draft. The candidate has not approved and signed it." },
};
export function ResultStatus({ result }: { result: VerificationResult }) {
  const r = RESULTS[result];
  return <Status tone={r.tone} icon={r.icon}><T>{r.label}</T></Status>;
}

export function DemoTag({ label = "Synthetic demo", hint = "Invented data for demonstration. Not real work by a real person." }: { label?: string; hint?: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span tabIndex={0} className="inline-flex w-fit shrink-0 items-center gap-1.5 rounded-sm border border-dashed border-gold/60 bg-gold-soft px-2 py-0.5 text-xs font-medium whitespace-nowrap text-gold">
          <FlaskConical className="size-3.5" aria-hidden />
          <T>{label}</T>
        </span>
      </TooltipTrigger>
      <TooltipContent><T>{hint}</T></TooltipContent>
    </Tooltip>
  );
}
