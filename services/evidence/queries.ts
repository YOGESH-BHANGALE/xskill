import "server-only";
import type { EventData, WantedItem, WorkflowStep } from "@/agents/types";
import type { Actor } from "@/lib/auth/session";
import { notFound, rows } from "@/lib/errors";
import { rpc } from "@/lib/supabase/server";
import { nudgeByClaim } from "@/services/workflow/threads";
import type { ClaimOutcome, Confidence, EventType, EvidenceRole, ValidationCheck } from "@/types/domain";

export interface EventRow {
  id: string;
  session_id: string;
  external_event_id: string;
  seq: number;
  event_type: EventType;
  occurred_at: string;
  data: EventData;
  processing_status: "processed" | "linked" | "flagged";
}
export interface FlagRow {
  id: string;
  code: string;
  reason: string;
  event_refs: string[];
  confidence: Confidence;
  uncertainty: string;
  innocent_explanation: string;
  next_step: string;
}
export interface LinkRow {
  role: EvidenceRole;
  validation_result: "accepted" | "questioned";
  session_events: EventRow;
}
export interface ClaimRow {
  id: string;
  session_id: string;
  title: string;
  skill_slugs: string[];
  drafted_text: string;
  claim_text: string;
  summary_en: string;
  summary_mr: string;
  outcome: ClaimOutcome;
  checks: ValidationCheck[];
  limitations: string[];
  missing_item: string | null;
  context_status: "none" | "requested" | "provided" | "declined";
  human_reviewed: boolean;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}
export interface ClaimDetail extends ClaimRow {
  claim_evidence_links: LinkRow[];
  authenticity_flags: FlagRow[];
  claim_contexts: { id: string; declined: boolean; body: string | null; created_at: string }[];
  skill_cards: { id: string; status: "draft" | "signed" | "revoked" }[];
}
const DETAIL = "*, claim_evidence_links(role, validation_result, session_events(*)), authenticity_flags(*), claim_contexts(id, declined, body, created_at), skill_cards(id, status)";

const sorted = (c: ClaimDetail): ClaimDetail => ({
  ...c,
  // RLS may hide an event from this viewer; the join then returns null for it.
  claim_evidence_links: c.claim_evidence_links.filter((l) => l.session_events).sort((a, b) => a.session_events.seq - b.session_events.seq),
});

export const listClaims = (actor: Actor) =>
  rows<(ClaimRow & { skill_cards: { id: string; status: string }[]; claim_evidence_links: { event_id: string }[] })[]>(
    actor.db.from("skill_claims").select("*, skill_cards(id, status), claim_evidence_links(event_id)").eq("candidate_id", actor.id).is("superseded_at", null).order("created_at", { ascending: false }).limit(200),
  );

export async function claimsForSession(actor: Actor, sessionId: string): Promise<ClaimDetail[]> {
  const list = await rows<ClaimDetail[]>(actor.db.from("skill_claims").select(DETAIL).eq("session_id", sessionId).eq("candidate_id", actor.id).is("superseded_at", null).order("created_at"));
  return list.map(sorted);
}

/** Visible to the owner, and to a reviewer the case is assigned to (enforced by RLS). */
export async function getClaim(actor: Actor, id: string): Promise<ClaimDetail> {
  const row = await rows<ClaimDetail | null>(actor.db.from("skill_claims").select(DETAIL).eq("id", id).maybeSingle());
  if (!row) throw notFound("Claim not found.");
  return sorted(row);
}

export const eventsForSession = (actor: Actor, sessionId: string) =>
  rows<EventRow[]>(actor.db.from("session_events").select("*").eq("session_id", sessionId).order("seq").limit(1000));

export async function latestRun(actor: Actor, sessionId: string) {
  return rows<{ engine: string; text_provider: string; text_model: string | null; steps: WorkflowStep[] } | null>(
    actor.db.from("workflow_runs").select("engine, text_provider, text_model, steps").eq("session_id", sessionId).order("created_at", { ascending: false }).limit(1).maybeSingle(),
  );
}

/** What the saved agent run is waiting for. The saved state itself is not readable here. */
export const pausedOn = (actor: Actor, sessionId: string) =>
  rows<{ waiting_for: "missing_item" | "human_review" | "candidate_approval" | null; wanted: WantedItem | null } | null>(
    actor.db.from("workflow_threads").select("waiting_for, wanted").eq("session_id", sessionId).maybeSingle(),
  );

export async function submitContext(actor: Actor, claimId: string, body: string | null) {
  await rpc("submit_context", { p_actor: actor.id, p_claim: claimId, p_declined: body === null, p_body: body });
  await nudgeByClaim(claimId, "missing_item", { kind: body === null ? "declined" : "explained" });
}

export interface SkillInfo {
  slug: string;
  name: string;
  name_mr: string;
  description: string;
  skill_categories: { slug: string; name: string; name_mr: string; is_active: boolean };
}
export const listSkillCatalogue = (db: Actor["db"]) => rows<SkillInfo[]>(db.from("skills").select("slug, name, name_mr, description, skill_categories(slug, name, name_mr, is_active)").order("name"));

export interface CandidateSkill extends SkillInfo {
  evidenceCount: number;
  outcome: ClaimOutcome;
  signed: boolean;
  cardId: string | null;
  sessionId: string;
  updatedAt: string;
}

/** Only skills that appear in one of the candidate's own claims. Rejected claims do not count. */
export async function listCandidateSkills(actor: Actor): Promise<CandidateSkill[]> {
  const [claims, catalogue] = await Promise.all([listClaims(actor), listSkillCatalogue(actor.db)]);
  const rank: Record<ClaimOutcome, number> = { supported: 3, needs_context: 2, flagged: 1, rejected: 0 };
  return catalogue.flatMap((skill) => {
    const own = claims.filter((c) => c.outcome !== "rejected" && c.skill_slugs.includes(skill.slug)).sort((a, b) => rank[b.outcome] - rank[a.outcome]);
    const best = own[0];
    if (!best) return [];
    const events = new Set(own.flatMap((c) => c.claim_evidence_links.map((l) => l.event_id)));
    const card = own.flatMap((c) => c.skill_cards).find((k) => k.status === "signed") ?? best.skill_cards.find((k) => k.status !== "revoked");
    return [{
      ...skill, evidenceCount: events.size, outcome: best.outcome, signed: card?.status === "signed", cardId: card?.id ?? null, sessionId: best.session_id,
      updatedAt: own.map((c) => c.updated_at).sort().at(-1)!,
    }];
  });
}
