import type { RawSessionEvent, SessionTask } from "@/agents/types";
import type { EventType } from "@/types/domain";

export interface SessionDescriptor {
  ref: string;
  title: string;
  taskSummary: string;
  startedAt: string;
  endedAt: string;
}

export interface ConnectionState {
  state: "synthetic" | "connected" | "not_connected";
  detail: string;
}

/**
 * Boundary between Xskill and wherever work sessions come from. Adding a source
 * means implementing this and registering it. Adapters return raw events; the
 * shared normaliser does all sanitising, so a new adapter cannot skip it.
 */
export interface SessionSourceAdapter {
  readonly id: string;
  connection(): ConnectionState;
  listSessions(candidateId: string): Promise<SessionDescriptor[]>;
  getTask(ref: string): Promise<SessionTask>;
  /** Must ask the source for the consented types only. */
  fetchEvents(ref: string, types: readonly EventType[], candidateId: string): Promise<RawSessionEvent[]>;
}
