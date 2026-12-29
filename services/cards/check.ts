import "server-only";
import type { SignatureCheck } from "@/lib/crypto/signing";
import type { CardDetail, VersionRow } from "@/services/cards/service";
import { evaluate } from "@/services/verification/evaluate";
import { verifyRecord } from "@/services/verification/service";
import type { ClaimOutcome, VerificationResult } from "@/types/domain";

export interface OwnCheck {
  result: VerificationResult;
  signature: (SignatureCheck & { issuer: string | null }) | null;
  checkedAt: string;
}
/** The same check a recruiter gets, for the owner's own pages. Not counted in statistics. */
export async function checkVersion(card: CardDetail, v: VersionRow, claim: { outcome: ClaimOutcome; underReview: boolean } | null): Promise<OwnCheck> {
  let signature: OwnCheck["signature"] = null;
  if (v.payload && v.payload_hash && v.signature && v.key_id) {
    signature = await verifyRecord({ payload: v.payload, payloadHash: v.payload_hash, signature: v.signature, keyId: v.key_id });
    if (v.payload.cardId !== card.id || v.payload.version !== v.version) signature = { ...signature, valid: false };
  }
  const result = evaluate({
    signature, cardStatus: card.status, expiresAt: v.payload ? v.payload.expiresAt : card.expires_at, claimOutcome: claim?.outcome ?? null, underReview: claim?.underReview ?? false,
  });
  return { result, signature, checkedAt: new Date().toISOString() };
}
