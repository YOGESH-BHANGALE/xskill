import "server-only";
import type { Actor } from "@/lib/auth/session";
import { rows } from "@/lib/errors";
import { rpc } from "@/lib/supabase/server";

export interface NotificationRow { id: string; title: string; body: string; link: string | null; read_at: string | null; created_at: string }

export const listNotifications = (actor: Actor, limit = 50) =>
  rows<NotificationRow[]>(actor.db.from("notifications").select("*").eq("user_id", actor.id).order("created_at", { ascending: false }).limit(limit));
export async function unreadCount(actor: Actor): Promise<number> {
  const { count } = await actor.db.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", actor.id).is("read_at", null);
  return count ?? 0;
}
export const markRead = (actor: Actor, id: string | null) => rpc("mark_notifications_read", { p_actor: actor.id, p_id: id });
