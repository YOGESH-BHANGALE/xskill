import "server-only";
import { findTrustedKey } from "@/lib/crypto/issuer";
import { verifySignedRecord, type SignatureCheck, type SignedRecord } from "@/lib/crypto/signing";
import { hashShareToken } from "@/lib/security/share-token";
import { rpc } from "@/lib/supabase/server";
import type { CardPayload, ClaimOutcome, IdentityField, VerificationResult } from "@/types/domain";
import { evaluate } from "./evaluate";

interface PublicCard {
  cardId: string;
  title: string;
  cardStatus: "draft" | "signed" | "revoked";
  isDemo: boolean;
  createdAt: string;
  expiresAt: string | null;
  revokedAt: string | null;
  claimOutcome: ClaimOutcome | null;
  underReview: boolean;
  viewerOrgId: string | null;
  viewerHasGrant: boolean;
  sharedFields: IdentityField[];
  signed: { version: number; payload: CardPayload; payloadHash: string; signature: string; keyId: string; signedAt: string } | null;
  history: { version: number; signedAt: string }[];
}

export interface Verification {
  result: VerificationResult;
  card: Omit<PublicCard, "viewerOrgId">;
  signature: SignatureCheck | null;
  issuer: string | null;
  verifiedAt: string;
  durationMs: number;
}

/**
 * The public check. No AI, no writes before the answer is known. Returns null
 * both for unknown cards and for cards this viewer has no route to.
 */
export async function verifyCard(input: { cardId: string; token: string | null; viewerId: string | null }): Promise<Verification | null> {
  const started = performance.now();
  const card = await rpc<PublicCard | null>("get_card_for_verification", {
    p_card: input.cardId, p_token_hash: input.token ? hashShareToken(input.token) : null, p_viewer: input.viewerId,
  });
  if (!card) return null;

  let signature: SignatureCheck | null = null;
  let issuer: string | null = null;
  if (card.signed) {
    const key = await findTrustedKey(card.signed.keyId);
    signature = verifySignedRecord(card.signed, key);
    // The record must also be about this card, or a valid record could be pasted onto another one.
    if (card.signed.payload.cardId !== card.cardId || card.signed.payload.version !== card.signed.version) signature = { ...signature, valid: false };
    issuer = key?.issuerName ?? null;
  }
  const result = evaluate({
    signature, cardStatus: card.cardStatus, claimOutcome: card.claimOutcome, underReview: card.underReview,
    // Signed value first: editing the expiry column alone must not extend a card.
    expiresAt: card.signed ? card.signed.payload.expiresAt : card.expiresAt,
  });
  const durationMs = Math.round(performance.now() - started);
  await rpc("log_verification", {
    p_card: card.cardId, p_version: card.signed?.version ?? null, p_result: result, p_ms: durationMs, p_org: card.viewerOrgId, p_viewer: input.viewerId,
  }).catch((e) => console.error("[verify] could not log", e)); // logging must not block an answer
  const { viewerOrgId: _org, ...visible } = card;
  void _org;
  return { result, card: visible, signature, issuer, verifiedAt: new Date().toISOString(), durationMs };
}

/** Checks a record someone already holds, such as a downloaded JSON file. */
export async function verifyRecord(record: SignedRecord): Promise<SignatureCheck & { issuer: string | null }> {
  const key = await findTrustedKey(record.keyId);
  return { ...verifySignedRecord(record, key), issuer: key?.issuerName ?? null };
}
