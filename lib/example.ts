import "server-only";
import { generateKeyPairSync } from "node:crypto";
import { cache } from "react";
import { localEngine } from "@/agents/workflow";
import { getSigner } from "@/lib/crypto/issuer";
import { LocalSigner, signPayload, verifySignedRecord, type SignatureCheck, type SignedRecord, type Signer } from "@/lib/crypto/signing";
import { env } from "@/lib/env";
import { buildPayload } from "@/services/cards/content";
import { SCENARIOS } from "@/services/sessions/adapters/synthetic";
import { EVENT_TYPES, type CardPayload } from "@/types/domain";

export interface ExampleCard {
  payload: CardPayload;
  record: SignedRecord;
  check: SignatureCheck;
}

async function build(signer: Signer, issuer: string) {
  const { events, task } = SCENARIOS["demo-genuine"]!;
  const { claims, events: kept } = await localEngine.run({ rawEvents: events, task, consentedTypes: EVENT_TYPES, provider: null });
  const claim = claims[0]!;
  const byId = new Map(kept.map((e) => [e.eventId, e]));
  const payload = buildPayload({
    cardId: "example", version: 1, subjectRef: "example", issuer, synthetic: true, issuedAt: new Date("2026-11-19T08:30:00Z"), expiresAt: null, keyId: signer.keyId,
    content: {
      title: claim.title, skillSlugs: claim.skillSlugs, claim: claim.claimText, summary: { en: claim.summaryEn, mr: claim.summaryMr }, outcome: claim.outcome, humanReviewed: false,
      evidence: claim.evidence.map((e) => {
        const ev = byId.get(e.eventId)!;
        return { eventId: ev.eventId, seq: ev.seq, type: ev.type, role: e.role, occurredAt: ev.occurredAt, testId: ev.data.testId, result: ev.data.result };
      }),
      checks: claim.checks.map(({ id, label, passed }) => ({ id, label, passed })),
      limitations: claim.limitations,
    },
  });
  // Drop undefined optional fields so the payload is plain JSON.
  const plain = JSON.parse(JSON.stringify(payload)) as CardPayload;
  const record = await signPayload(plain, signer);
  return { payload: plain, record };
}

/**
 * The card on the public pages. It goes through the real workflow, is signed with
 * a throwaway key and then checked, so the status shown there is a real result
 * and not a picture of one.
 */
export const getExampleCard = cache(async (): Promise<ExampleCard> => {
  const signer = new LocalSigner(generateKeyPairSync("ed25519").privateKey.export({ type: "pkcs8", format: "der" }).toString("base64"));
  const { payload, record } = await build(signer, "Xskill Demo Issuer");
  return { payload, record, check: verifySignedRecord(record, { keyId: signer.keyId, publicKey: signer.publicKey, status: "active", issuerName: payload.issuer }) };
});

let demo: Promise<SignedRecord> | undefined;
/** For the tamper lab: fixed synthetic content, signed with the real issuer key so the public check applies to it. */
export const getDemoRecord = () => (demo ??= build(getSigner(), env().ISSUER_NAME).then((b) => b.record));
