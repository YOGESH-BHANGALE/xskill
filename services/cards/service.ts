import "server-only";
import { randomUUID } from "node:crypto";
import type { Actor } from "@/lib/auth/session";
import { getSigner } from "@/lib/crypto/issuer";
import { signPayload } from "@/lib/crypto/signing";
import { env } from "@/lib/env";
import { conflict, notFound, rows } from "@/lib/errors";
import { hashShareToken, shareToken } from "@/lib/security/share-token";
import { rpc } from "@/lib/supabase/server";
import { getClaim } from "@/services/evidence/queries";
import { nudgeByClaim } from "@/services/workflow/threads";
import type { CardContent, CardPayload } from "@/types/domain";
import { buildContent, buildPayload } from "./content";

export interface VersionRow {
  id: string;
  version: number;
  status: "draft" | "approved" | "signed" | "rejected";
  change_note: string | null;
  content: CardContent;
  payload: CardPayload | null;
  payload_hash: string | null;
  signature: string | null;
  key_id: string | null;
  signed_at: string | null;
  created_at: string;
}
export interface ShareLinkRow {
  id: string;
  label: string;
  expires_at: string | null;
  revoked_at: string | null;
  created_at: string;
}
export interface CardRow {
  id: string;
  claim_id: string | null;
  subject_ref: string;
  title: string;
  skill_slugs: string[];
  status: "draft" | "signed" | "revoked";
  current_version: number | null;
  is_listed: boolean;
  expires_at: string | null;
  revoked_at: string | null;
  revoked_reason: string | null;
  is_demo: boolean;
  created_at: string;
}
export interface CardDetail extends CardRow {
  skill_card_versions: VersionRow[];
  card_share_links: ShareLinkRow[];
}

export const daysFromNow = (days: number | null) => (days === null ? null : new Date(Date.now() + days * 86_400_000).toISOString());

export const listCards = (actor: Actor) =>
  rows<(CardRow & { skill_card_versions: { version: number; status: VersionRow["status"]; content: CardContent }[] })[]>(
    actor.db.from("skill_cards").select("*, skill_card_versions(version, status, content)").eq("candidate_id", actor.id).order("created_at", { ascending: false }).limit(100),
  );

export async function getCard(actor: Actor, id: string): Promise<CardDetail> {
  const card = await rows<CardDetail | null>(actor.db.from("skill_cards").select("*, skill_card_versions(*), card_share_links(*)").eq("id", id).eq("candidate_id", actor.id).maybeSingle());
  if (!card) throw notFound("Card not found.");
  card.skill_card_versions.sort((a, b) => b.version - a.version);
  card.card_share_links.sort((a, b) => b.created_at.localeCompare(a.created_at));
  return card;
}

export async function createCard(actor: Actor, claimId: string, expiresInDays: number | null) {
  const claim = await getClaim(actor, claimId);
  return rpc<string>("create_card", { p_actor: actor.id, p_claim: claimId, p_content: buildContent(claim), p_expires: daysFromNow(expiresInDays) });
}

export async function approveVersion(actor: Actor, cardId: string, version: number, approve: boolean) {
  await rpc("approve_version", { p_actor: actor.id, p_card: cardId, p_version: version, p_approve: approve });
  if (!approve) return;
  const { claim_id } = await rows<{ claim_id: string | null }>(actor.db.from("skill_cards").select("claim_id").eq("id", cardId).single());
  if (claim_id) await nudgeByClaim(claim_id, "candidate_approval", { kind: "approved" });
}

/** Builds, canonicalises, hashes and signs the approved version, then stores it in one transaction. */
export async function signVersion(actor: Actor, cardId: string, version: number) {
  const card = await getCard(actor, cardId);
  const row = card.skill_card_versions.find((v) => v.version === version);
  if (!row) throw notFound("Version not found.");
  if (row.status !== "approved") throw conflict("Approve this version before signing.");
  const signer = getSigner();
  const issuedAt = new Date();
  const payload = buildPayload({
    cardId, version, content: row.content, subjectRef: card.subject_ref, issuer: env().ISSUER_NAME, synthetic: card.is_demo, issuedAt, expiresAt: card.expires_at, keyId: signer.keyId,
  });
  const record = await signPayload(payload, signer);
  await rpc("store_signature", {
    p_actor: actor.id, p_card: cardId, p_version: version, p_payload: payload, p_hash: record.payloadHash, p_signature: record.signature, p_key: record.keyId, p_signed_at: issuedAt.toISOString(),
  });
  return { payloadHash: record.payloadHash, keyId: record.keyId };
}

export const revokeCard = (actor: Actor, cardId: string, reason: string) => rpc("revoke_card", { p_actor: actor.id, p_card: cardId, p_reason: reason });
export const setListing = (actor: Actor, cardId: string, listed: boolean) => rpc("set_card_listing", { p_actor: actor.id, p_card: cardId, p_listed: listed });
export const requestCorrection = (actor: Actor, cardId: string, note: string) => rpc("request_correction", { p_actor: actor.id, p_card: cardId, p_note: note });

/** Recomputed on demand, for the card's owner only. */
export const shareUrl = (cardId: string, linkId: string) => `${env().NEXT_PUBLIC_SITE_URL}/verify/${cardId}?t=${shareToken(linkId, env().SHARE_LINK_SECRET)}`;

export async function createShareLink(actor: Actor, cardId: string, label: string, expiresInDays: number | null) {
  const id = randomUUID();
  await rpc("create_share_link", {
    p_actor: actor.id, p_card: cardId, p_link: id, p_hash: hashShareToken(shareToken(id, env().SHARE_LINK_SECRET)), p_label: label, p_expires: daysFromNow(expiresInDays),
  });
  return { id, url: shareUrl(cardId, id) };
}
export const revokeShareLink = (actor: Actor, linkId: string) => rpc("revoke_share_link", { p_actor: actor.id, p_link: linkId });
