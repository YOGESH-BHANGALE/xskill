import { route } from "@/lib/api/handler";
import { rows } from "@/lib/errors";

/**
 * A small stamp that changes when something new concerns this person. Row level
 * security limits both queries to what they may see. The sign-in cookie is
 * HttpOnly, so the page asks the server instead of opening a database channel.
 */
export const GET = route({ auth: "any" }, async ({ actor }) => {
  const [notice, review] = await Promise.all([
    rows<{ id: string; read_at: string | null } | null>(actor.db.from("notifications").select("id, read_at").eq("user_id", actor.id).order("created_at", { ascending: false }).limit(1).maybeSingle()),
    rows<{ id: string; updated_at: string } | null>(actor.db.from("review_cases").select("id, updated_at").order("updated_at", { ascending: false }).limit(1).maybeSingle()),
  ]);
  return { stamp: [notice?.id, notice?.read_at, review?.id, review?.updated_at].map((v) => v ?? "-").join("|") };
});
