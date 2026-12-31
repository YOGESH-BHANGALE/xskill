import { z } from "zod";
import { canonicalJson, sha256Hex } from "@/lib/crypto/canonical";
import { EVENT_TYPES, type EventType } from "@/types/domain";
import type { EventData, NormalisationStats, RawSessionEvent, SessionEvent } from "./types";

const count = z.number().int().min(0).max(1_000_000);

/**
 * Data minimisation by allow-list. A field that is not named here is dropped, so
 * a source that starts sending names, paths, messages or code cannot leak them
 * into storage. Every allowed string is an enum or a tight pattern, never prose.
 */
const DATA_SCHEMAS: Record<EventType, z.ZodType<EventData>> = {
  test_run: z.object({ testId: z.string().regex(/^[A-Z]{1,3}\d{1,5}$/), result: z.enum(["pass", "fail"]), durationMs: count.optional(), definition: z.string().regex(/^[a-f0-9]{8,64}$/).optional() }),
  code_edit: z.object({ target: z.enum(["source", "test", "config"]), linesAdded: count.default(0), linesRemoved: count.default(0) }),
  error_observed: z.object({ errorCode: z.string().regex(/^[A-Z][A-Z0-9_]{2,40}$/) }),
  debug_inspection: z.object({ inspection: z.enum(["breakpoint", "log", "query", "trace"]) }),
  command_run: z.object({ command: z.enum(["lint", "build", "typecheck", "install", "other"]), exitCode: z.number().int().min(0).max(255) }),
  version_commit: z.object({ filesChanged: count }),
  idle: z.object({ seconds: count }),
  session_marker: z.object({ marker: z.enum(["start", "end"]) }),
};
const envelope = z.object({ id: z.string().regex(/^[A-Za-z0-9_.:-]{1,64}$/), seq: z.number().int().min(0), type: z.enum(EVENT_TYPES), at: z.iso.datetime({ offset: true }) });
const ENVELOPE_KEYS = new Set(["id", "seq", "type", "at"]);

export function normaliseEvents(raw: RawSessionEvent[], consentedTypes: readonly EventType[]): { events: SessionEvent[]; stats: NormalisationStats } {
  const allowed = new Set<EventType>(consentedTypes);
  const byId = new Map<string, SessionEvent>();
  const removed = new Set<string>();
  const stats = { received: raw.length, kept: 0, duplicatesRemoved: 0, outsideConsent: 0, unrecognised: 0 };

  for (const item of raw) {
    const head = envelope.safeParse(item);
    if (!head.success) {
      stats.unrecognised++;
      continue;
    }
    const { id, seq, type, at } = head.data;
    if (!allowed.has(type)) {
      stats.outsideConsent++;
      continue;
    }
    const body = DATA_SCHEMAS[type].safeParse(item);
    if (!body.success) {
      stats.unrecognised++;
      continue;
    }
    for (const key of Object.keys(item)) if (!ENVELOPE_KEYS.has(key) && !(key in body.data)) removed.add(key);
    if (byId.has(id)) {
      stats.duplicatesRemoved++; // same event delivered twice: keep the first
      continue;
    }
    byId.set(id, {
      eventId: id,
      seq,
      type,
      occurredAt: new Date(at).toISOString(),
      data: body.data,
      fingerprint: sha256Hex(canonicalJson({ type, data: body.data })),
    });
  }
  const events = [...byId.values()].sort((a, b) => a.seq - b.seq || a.eventId.localeCompare(b.eventId));
  return { events, stats: { ...stats, kept: events.length, fieldsRemoved: [...removed].sort() } };
}
