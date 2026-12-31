import "server-only";
import { normaliseEvents } from "@/agents/normalise";
import { distinctive, type CopyMatch } from "@/agents/similarity";
import type { SessionEvent } from "@/agents/types";
import type { Actor } from "@/lib/auth/session";
import { conflict, notFound, rows } from "@/lib/errors";
import { rpc } from "@/lib/supabase/server";
import { getTextProvider } from "@/services/ai/settings";
import { eventsForSession, getClaim } from "@/services/evidence/queries";
import { beginThread, readThread, resumeThread } from "@/services/workflow/threads";
import type { EventType, Purpose } from "@/types/domain";
import { getAdapter } from "./adapters";

/** Bump when the consent wording changes, so each stored answer says what was shown. */
export const CONSENT_NOTICE_VERSION = "2026-12";

export interface SessionRow {
  id: string;
  source_id: string;
  external_ref: string;
  title: string;
  task_summary: string;
  started_at: string;
  ended_at: string;
  status: "available" | "declined" | "processing" | "processed" | "failed";
  purpose: Purpose | null;
  consented_event_types: EventType[];
  consent_at: string | null;
  processed_at: string | null;
  stats: { received?: number; kept?: number; duplicatesRemoved?: number; outsideConsent?: number; unrecognised?: number; fieldsRemoved?: string[] };
  is_demo: boolean;
}

/** Own work, newest first. Demo work follows, oldest first, because the first demo is the simplest one. */
export async function listSessions(actor: Actor) {
  const all = await rows<SessionRow[]>(actor.db.from("candidate_sessions").select("*").eq("candidate_id", actor.id).order("started_at", { ascending: false }).limit(100));
  return [...all.filter((s) => !s.is_demo), ...all.filter((s) => s.is_demo).reverse()];
}

export async function getSession(actor: Actor, id: string): Promise<SessionRow> {
  const row = await rows<SessionRow | null>(actor.db.from("candidate_sessions").select("*").eq("id", id).eq("candidate_id", actor.id).maybeSingle());
  if (!row) throw notFound("Session not found.");
  return row;
}

export interface SourceRow {
  id: string;
  name: string;
  description: string;
  is_enabled: boolean;
  is_synthetic: boolean;
}
export async function listSources(actor: Actor) {
  const list = await rows<SourceRow[]>(actor.db.from("session_sources").select("*").order("is_enabled", { ascending: false }));
  return list.map((s) => ({ ...s, connection: getAdapter(s.id).connection() }));
}

/** Lists what the source offers (titles and times). Events are not fetched here. */
export async function importSessions(actor: Actor, sourceId: string): Promise<{ added: number }> {
  const source = (await listSources(actor)).find((s) => s.id === sourceId);
  if (!source) throw notFound("Unknown session source.");
  if (!source.is_enabled || source.connection.state === "not_connected") throw conflict(`${source.name} is not available.`);
  let added = 0;
  for (const session of await getAdapter(sourceId).listSessions(actor.id)) {
    const id = await rpc<string | null>("import_session", { p_actor: actor.id, p_source: sourceId, p_session: session, p_demo: source.is_synthetic });
    if (id) added++;
  }
  return { added };
}

export async function declineConsent(actor: Actor, sessionId: string) {
  await rpc("record_consent", { p_actor: actor.id, p_session: sessionId, p_granted: false, p_purpose: null, p_types: [], p_notice: CONSENT_NOTICE_VERSION });
}

/** Only real sessions are compared with each other. The answer never says whose the other one is. */
const copyFinder = (session: SessionRow) => async (events: SessionEvent[]): Promise<CopyMatch | null> => {
  const adapter = getAdapter(session.source_id);
  if (adapter.findCopy) return adapter.findCopy(session.external_ref, events);
  const fingerprints = distinctive(events).map((e) => e.fingerprint);
  const [hit] = await rpc<{ same_person: boolean; matched: string[] }[]>("find_similar_session", { p_session: session.id, p_fingerprints: fingerprints });
  return hit ? { samePerson: hit.same_person, matched: hit.matched } : null;
};

/** Consent is stored first. Events are requested only after that has succeeded. */
export async function processSession(actor: Actor, sessionId: string, purpose: Purpose, eventTypes: EventType[]) {
  const session = await getSession(actor, sessionId);
  await rpc("record_consent", { p_actor: actor.id, p_session: sessionId, p_granted: true, p_purpose: purpose, p_types: eventTypes, p_notice: CONSENT_NOTICE_VERSION });
  try {
    const adapter = getAdapter(session.source_id);
    const [task, rawEvents, provider] = await Promise.all([
      adapter.getTask(session.external_ref),
      adapter.fetchEvents(session.external_ref, eventTypes, actor.id),
      getTextProvider(),
    ]);
    const { result, thread: paused } = await beginThread(sessionId, { rawEvents, task, consentedTypes: eventTypes, provider, findCopy: copyFinder(session) });
    await rpc("store_run", { p_actor: actor.id, p_result: result, ...paused });
    return { claims: result.claims.map((c) => ({ title: c.title, outcome: c.outcome })) };
  } catch (e) {
    await rpc("fail_session", { p_actor: actor.id, p_session: sessionId });
    throw e;
  }
}

/**
 * The candidate lets the paused agent ask the source for the one item it is
 * missing. The wider consent is stored first, everything else that arrives is
 * dropped, and the same checks run again. The candidate cannot type in a result.
 */
export async function fetchMissingItem(actor: Actor, claimId: string) {
  const claim = await getClaim(actor, claimId);
  const session = await getSession(actor, claim.session_id);
  const thread = await readThread(session.id);
  const wanted = thread?.waiting_for === "missing_item" ? thread.wanted : null;
  if (!thread || !wanted || claim.outcome !== "needs_context" || claim.context_status !== "requested" || claim.skill_cards.some((c) => c.status !== "revoked")) {
    throw conflict("The agent is not waiting for an item from the source.");
  }
  // What was read before stays. Of everything else, only the wanted item is let in.
  const known = new Set((await eventsForSession(actor, session.id)).map((e) => e.external_event_id));
  const types = [...new Set([...session.consented_event_types, wanted.type])];
  await rpc("record_consent", { p_actor: actor.id, p_session: session.id, p_granted: true, p_purpose: session.purpose, p_types: types, p_notice: CONSENT_NOTICE_VERSION });
  try {
    const adapter = getAdapter(session.source_id);
    const [again, later, provider] = await Promise.all([
      adapter.fetchEvents(session.external_ref, types, actor.id),
      adapter.fetchLater?.(session.external_ref, wanted, actor.id) ?? [],
      getTextProvider(),
    ]);
    const isWanted = (e: { type: string; testId?: unknown }) => e.type === wanted.type && (wanted.type !== "test_run" || e.testId === wanted.testId);
    const raw = [...again.filter((e) => known.has(e.id) || isWanted(e)), ...later.filter(isWanted)];
    const { events, stats } = normaliseEvents(raw, types);
    const { result, thread: paused } = await resumeThread(session.id, thread, { kind: "evidence", events, stats }, { provider, findCopy: copyFinder(session) });
    await rpc("store_run", { p_actor: actor.id, p_result: result, ...paused });
    return { outcome: result.claims[0]!.outcome };
  } catch (e) {
    await rpc("fail_session", { p_actor: actor.id, p_session: session.id });
    throw e;
  }
}

export const deleteSession = (actor: Actor, id: string) => rpc("delete_session_data", { p_actor: actor.id, p_session: id });
