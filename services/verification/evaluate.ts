import type { SignatureCheck } from "@/lib/crypto/signing";
import type { ClaimOutcome, VerificationResult } from "@/types/domain";

export interface VerificationFacts {
  signature: SignatureCheck | null;
  cardStatus: "draft" | "signed" | "revoked";
  expiresAt: string | null;
  claimOutcome: ClaimOutcome | null;
  underReview: boolean;
}

/**
 * Turns facts into one headline result. Order matters: a problem always wins
 * over a success, and `valid` is reachable only when nothing else applies.
 */
export function evaluate(f: VerificationFacts, now = new Date()): VerificationResult {
  if (f.signature && !f.signature.valid) return "invalid_signature";
  if (f.cardStatus === "revoked") return "revoked";
  if (f.signature && f.expiresAt && new Date(f.expiresAt) <= now) return "expired";
  if (f.underReview || f.claimOutcome === "flagged") return "review_pending";
  if (f.claimOutcome === "needs_context") return "evidence_incomplete";
  if (!f.signature || f.cardStatus !== "signed") return "not_issued";
  // A reviewer has since rejected the claim behind a signed card: do not present it as good.
  if (f.claimOutcome === "rejected") return "review_pending";
  return "valid";
}
