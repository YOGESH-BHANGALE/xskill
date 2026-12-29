import type { CardContent, CardPayload, ClaimOutcome, EventType, EvidenceRole, ValidationCheck } from "@/types/domain";

interface ClaimSource {
  title: string;
  skill_slugs: string[];
  claim_text: string;
  summary_en: string;
  summary_mr: string;
  outcome: ClaimOutcome;
  human_reviewed: boolean;
  checks: ValidationCheck[];
  limitations: string[];
  claim_evidence_links: {
    role: EvidenceRole;
    session_events: { external_event_id: string; seq: number; event_type: EventType; occurred_at: string; data: { testId?: string; result?: "pass" | "fail" } };
  }[];
}

/** The reviewable draft. Only IDs, types, times and test results: never private event data. */
export function buildContent(claim: ClaimSource): CardContent {
  return {
    title: claim.title,
    skillSlugs: claim.skill_slugs,
    claim: claim.claim_text,
    summary: { en: claim.summary_en, mr: claim.summary_mr },
    outcome: claim.outcome,
    humanReviewed: claim.human_reviewed,
    evidence: claim.claim_evidence_links.map(({ role, session_events: e }) => ({
      eventId: e.external_event_id,
      seq: e.seq,
      type: e.event_type,
      role,
      // PostgreSQL prints +00:00. One fixed form keeps the signed text predictable.
      occurredAt: new Date(e.occurred_at).toISOString(),
      ...(e.data.testId ? { testId: e.data.testId } : {}),
      ...(e.data.result ? { result: e.data.result } : {}),
    })),
    checks: claim.checks.map(({ id, label, passed }) => ({ id, label, passed })),
    limitations: claim.limitations,
  };
}

export function buildPayload(input: {
  cardId: string; version: number; content: CardContent; subjectRef: string; issuer: string; synthetic: boolean; issuedAt: Date; expiresAt: string | null; keyId: string;
}): CardPayload {
  if (input.content.outcome !== "supported") throw new Error("Only supported claims can be signed.");
  return {
    type: "xskill.skill-card",
    schemaVersion: 1,
    ...input.content,
    outcome: "supported",
    cardId: input.cardId,
    version: input.version,
    issuer: input.issuer,
    subjectRef: input.subjectRef,
    synthetic: input.synthetic,
    issuedAt: input.issuedAt.toISOString(),
    expiresAt: input.expiresAt ? new Date(input.expiresAt).toISOString() : null,
    keyId: input.keyId,
  };
}
