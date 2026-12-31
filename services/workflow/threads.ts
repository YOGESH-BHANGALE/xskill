import "server-only";
import { MemorySaver } from "@langchain/langgraph";
import { resumeWorkflow, startWorkflow, type Answer, type Paused, type Wait, type WorkflowDeps, type WorkflowInput } from "@/agents/workflow";
import type { WantedItem } from "@/agents/types";
import { rows } from "@/lib/errors";
import { rpc, serviceClient } from "@/lib/supabase/server";

type Stored = { checkpoint: [string, string, string]; writes: [string, [string, string, string, string?]][] };
export interface ThreadRow {
  waiting_for: Wait["kind"] | null;
  wanted: WantedItem | null;
  state: Stored;
  revision: number;
}

const pack = (b: Uint8Array) => Buffer.from(b).toString("base64");
const unpack = (s: string) => new Uint8Array(Buffer.from(s, "base64"));

/**
 * LangGraph's own saver, filled from and written to one database row. Only the
 * newest checkpoint is kept: it is all a paused graph needs to go on, and
 * keeping older ones would store the same events several times.
 */
class RowSaver extends MemorySaver {
  constructor(private readonly thread: string, stored?: Stored) {
    super();
    if (!stored) return;
    const [id, checkpoint, metadata] = stored.checkpoint;
    this.storage[thread] = { "": { [id]: [unpack(checkpoint), unpack(metadata), undefined] } };
    this.writes[JSON.stringify([thread, "", id])] = Object.fromEntries(stored.writes.map(([k, [task, channel, value, path]]) => [k, [task, channel, unpack(value), path]]));
  }
  dump(): Stored {
    const all = this.storage[this.thread]![""]!;
    const id = Object.keys(all).sort().at(-1)!;
    const [checkpoint, metadata] = all[id]!;
    const writes = Object.entries(this.writes[JSON.stringify([this.thread, "", id])] ?? {});
    return { checkpoint: [id, pack(checkpoint), pack(metadata)], writes: writes.map(([k, [task, channel, value, path]]) => [k, [task, channel, pack(value), path]]) };
  }
}

/** `thread` is what the database functions need to save this pause. */
type Run = Paused & { thread: Record<"p_session" | "p_waiting" | "p_wanted" | "p_state" | "p_revision", unknown> };
const withThread = (sessionId: string, saver: RowSaver, paused: Paused, revision: number | null): Run => ({
  ...paused,
  thread: { p_session: sessionId, p_waiting: paused.waiting?.kind ?? null, p_wanted: paused.waiting?.kind === "missing_item" ? paused.waiting.wanted : null, p_state: saver.dump(), p_revision: revision },
});

export async function beginThread(sessionId: string, input: WorkflowInput): Promise<Run> {
  const saver = new RowSaver(sessionId);
  return withThread(sessionId, saver, await startWorkflow(input, saver, sessionId), null);
}
export const readThread = (sessionId: string) =>
  rows<ThreadRow | null>(serviceClient().from("workflow_threads").select("waiting_for, wanted, state, revision").eq("session_id", sessionId).maybeSingle());

export async function resumeThread(sessionId: string, thread: ThreadRow, answer: Answer, deps: WorkflowDeps): Promise<Run> {
  const saver = new RowSaver(sessionId, thread.state);
  return withThread(sessionId, saver, await resumeWorkflow(answer, deps, saver, sessionId), thread.revision);
}

/**
 * Tells a paused graph what a person decided. The decision itself is already
 * stored under its own rules, so a problem here is logged and does not undo it.
 */
export async function nudgeByClaim(claimId: string, expected: Wait["kind"], answer: Answer) {
  try {
    const claim = await rows<{ session_id: string; run_id: string | null } | null>(serviceClient().from("skill_claims").select("session_id, run_id").eq("id", claimId).maybeSingle());
    if (!claim) return;
    const [thread, latest] = await Promise.all([
      readThread(claim.session_id),
      rows<{ id: string } | null>(serviceClient().from("workflow_runs").select("id").eq("session_id", claim.session_id).order("created_at", { ascending: false }).limit(1).maybeSingle()),
    ]);
    // A decision about a claim from an earlier run is not the answer this run waits for.
    if (claim.run_id !== latest?.id || !thread || thread.waiting_for !== expected) return;
    await rpc("save_workflow_thread", (await resumeThread(claim.session_id, thread, answer, { provider: null })).thread);
  } catch (e) {
    console.error("[workflow] could not resume", e);
  }
}
