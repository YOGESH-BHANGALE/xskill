import "server-only";
import type { Actor } from "@/lib/auth/session";
import { invalid, notFound, paged, rows } from "@/lib/errors";
import { rpc, serviceClient } from "@/lib/supabase/server";
import { nudgeByClaim } from "@/services/workflow/threads";

export type CaseStatus = "open" | "awaiting_context" | "decided" | "appealed" | "closed";
export interface DecisionRow {
  id: string;
  reviewer_id: string | null;
  appeal_id: string | null;
  decision: "support" | "correct" | "reject" | "request_context";
  reason: string;
  corrected_text: string | null;
  created_at: string;
}
export interface AppealRow {
  id: string;
  reason: string;
  status: "open" | "upheld" | "overturned";
  decided_at: string | null;
  created_at: string;
}
export interface CaseRow {
  id: string;
  claim_id: string;
  candidate_id: string;
  kind: "authenticity" | "context" | "correction";
  reason: string;
  status: CaseStatus;
  assigned_to: string | null;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}
export interface CaseDetail extends CaseRow {
  /** Null when the viewer may see the case header but not its content (unassigned). */
  skill_claims: { title: string; outcome: string } | null;
  reviewer_decisions: DecisionRow[];
  appeals: AppealRow[];
}
const SELECT = "*, skill_claims(title, outcome), reviewer_decisions(*), appeals(*)";
const byTime = (a: { created_at: string }, b: { created_at: string }) => a.created_at.localeCompare(b.created_at);
const ordered = (c: CaseDetail): CaseDetail => ({ ...c, reviewer_decisions: [...c.reviewer_decisions].sort(byTime), appeals: [...c.appeals].sort(byTime) });

export async function listCandidateCases(actor: Actor) {
  return (await rows<CaseDetail[]>(actor.db.from("review_cases").select(SELECT).eq("candidate_id", actor.id).order("created_at", { ascending: false }).limit(100))).map(ordered);
}
export async function listReviewerCases(actor: Actor) {
  return (await rows<CaseDetail[]>(actor.db.from("review_cases").select(SELECT).neq("candidate_id", actor.id).order("created_at").limit(300))).map(ordered);
}
export async function getCase(actor: Actor, id: string): Promise<CaseDetail> {
  const c = await rows<CaseDetail | null>(actor.db.from("review_cases").select(SELECT).eq("id", id).maybeSingle());
  if (!c) throw notFound("Case not found.");
  return ordered(c);
}
export const claimCase = (actor: Actor, id: string) => rpc("claim_case", { p_actor: actor.id, p_case: id });
export async function recordDecision(actor: Actor, id: string, d: { decision: DecisionRow["decision"]; reason: string; correctedText: string; correctedTextMr: string }) {
  if (d.decision === "correct") {
    const now = await rows<{ skill_claims: { claim_text: string } } | null>(serviceClient().from("review_cases").select("skill_claims(claim_text)").eq("id", id).maybeSingle());
    if (now?.skill_claims.claim_text.trim() === d.correctedText.trim()) throw invalid("Change the wording, or choose to support the claim as it is.");
  }
  await rpc("record_decision", { p_actor: actor.id, p_case: id, p_decision: d.decision, p_reason: d.reason, p_corrected: d.correctedText || null, p_corrected_mr: d.correctedTextMr || null });
  const { claim_id } = await rows<{ claim_id: string }>(serviceClient().from("review_cases").select("claim_id").eq("id", id).single());
  await nudgeByClaim(claim_id, "human_review", { kind: "decision", decision: d.decision });
}
export const submitAppeal = (actor: Actor, id: string, reason: string) => rpc("submit_appeal", { p_actor: actor.id, p_case: id, p_reason: reason });
export async function listOwnDecisions(actor: Actor, page: number, size: number) {
  const r = await actor.db.from("reviewer_decisions").select("*, review_cases(id)", { count: "exact" }).eq("reviewer_id", actor.id).order("created_at", { ascending: false }).range((page - 1) * size, page * size - 1);
  return paged<DecisionRow & { case_id: string; review_cases: { id: string } | null }>(r);
}
