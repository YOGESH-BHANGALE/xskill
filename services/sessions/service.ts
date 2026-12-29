import "server-only";
import { localEngine } from "@/agents/workflow";
import type { Actor } from "@/lib/auth/session";
import { conflict, notFound, rows } from "@/lib/errors";
import { rpc } from "@/lib/supabase/server";
import { getTextProvider } from "@/services/ai/settings";
import type { EventType, Purpose } from "@/types/domain";
import { getAdapter } from "./adapters";

/** Bump when the consent wording changes, so each stored answer says what was shown. */
export const CONSENT_NOTICE_VERSION = "2026-01";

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

export const listSessions = (actor: Actor) =>
  rows<SessionRow[]>(actor.db.from("candidate_sessions").select("*").eq("candidate_id", actor.id).order("started_at", { ascending: false }).limit(100));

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
    const result = await localEngine.run({ rawEvents, task, consentedTypes: eventTypes, provider });
    await rpc("store_workflow_result", { p_actor: actor.id, p_session: sessionId, p_result: result });
    return { claims: result.claims.map((c) => ({ title: c.title, outcome: c.outcome })) };
  } catch (e) {
    await rpc("fail_session", { p_actor: actor.id, p_session: sessionId });
    throw e;
  }
}

export const deleteSession = (actor: Actor, id: string) => rpc("delete_session_data", { p_actor: actor.id, p_session: id });
