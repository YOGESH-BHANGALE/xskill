import "server-only";
import type { DailyPoint } from "@/components/charts/verification-chart";
import type { Actor } from "@/lib/auth/session";
import { rows } from "@/lib/errors";
import type { MessageKey } from "@/lib/i18n/dictionaries";
import { listCards } from "@/services/cards/service";
import { listClaims } from "@/services/evidence/queries";
import { listCandidateCases } from "@/services/reviews/service";
import { listSessions } from "@/services/sessions/service";

export interface NextStep { id: "import" | "process" | "context" | "sign" | "card" | "share"; href: string }
export const nextStepKey = (id: NextStep["id"], part: "title" | "body" | "action"): MessageKey => `next.${id}.${part}`;

/** Which of the three steps this puts the person on. */
export const JOURNEY_AT: Record<NextStep["id"], number> = { import: 0, process: 0, context: 1, card: 1, sign: 1, share: 2 };

/** Checks of this candidate's cards per day. RLS limits rows to their own cards. */
async function dailyChecks(actor: Actor, cardIds: string[]): Promise<DailyPoint[]> {
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  start.setUTCDate(start.getUTCDate() - 13);
  const list = cardIds.length
    ? await rows<{ result: string; created_at: string }[]>(actor.db.from("verification_events").select("result, created_at").in("card_id", cardIds).gte("created_at", start.toISOString()).limit(1000))
    : [];
  return Array.from({ length: 14 }, (_, i) => {
    const day = new Date(start.getTime() + i * 86_400_000).toISOString().slice(0, 10);
    const mine = list.filter((v) => new Date(v.created_at).toISOString().startsWith(day));
    const valid = mine.filter((v) => v.result === "valid").length;
    return { day, valid, other: mine.length - valid };
  });
}

export async function candidateOverview(actor: Actor) {
  const [sessions, claims, cards, cases] = await Promise.all([listSessions(actor), listClaims(actor), listCards(actor), listCandidateCases(actor)]);
  const daily = await dailyChecks(actor, cards.map((c) => c.id));
  const latest = (c: (typeof cards)[number]) => [...c.skill_card_versions].sort((a, b) => b.version - a.version)[0];
  const toSign = cards.find((c) => c.status !== "revoked" && (latest(c)?.status === "approved" || (latest(c)?.status === "draft" && latest(c)?.content.outcome === "supported")));
  const missing = claims.find((c) => c.outcome === "needs_context" && (c.context_status === "requested" || c.context_status === "none"));
  const ready = claims.find((c) => c.outcome === "supported" && c.skill_cards.every((k) => k.status === "revoked"));
  const signed = cards.find((c) => c.status === "signed");
  const step: NextStep =
    sessions.length === 0 ? { id: "import", href: "/dashboard/sessions" }
    : claims.length === 0 ? { id: "process", href: "/dashboard/sessions" }
    : toSign ? { id: "sign", href: `/dashboard/cards/${toSign.id}` }
    : missing ? { id: "context", href: `/dashboard/sessions/${missing.session_id}` }
    : ready && !signed ? { id: "card", href: `/dashboard/sessions/${ready.session_id}` }
    : signed ? { id: "share", href: `/dashboard/cards/${signed.id}` }
    : { id: "process", href: "/dashboard/sessions" };
  const count = (o: string) => claims.filter((c) => c.outcome === o).length;
  return {
    step, daily,
    stats: { sessions: sessions.length, processed: sessions.filter((s) => s.status === "processed").length, cards: cards.length, supported: count("supported"), context: count("needs_context"),
      reviews: cases.filter((c) => ["open", "awaiting_context", "appealed"].includes(c.status)).length },
    outcomes: { supported: count("supported"), needs_context: count("needs_context"), flagged: count("flagged"), rejected: count("rejected") },
  };
}
