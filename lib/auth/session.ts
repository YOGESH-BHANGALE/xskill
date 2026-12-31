import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { AppError, forbidden, rows, unauthenticated } from "@/lib/errors";
import { isOutage } from "@/lib/supabase/reach";
import { userClient, type UserClient } from "@/lib/supabase/server";
import type { Locale, Role } from "@/types/domain";

export interface Actor {
  id: string;
  email: string;
  handle: string;
  headline: string | null;
  locale: Locale;
  roles: Role[];
  onboarded: boolean;
  isDemo: boolean;
  /** False for people who only ever signed in with Google. */
  hasPassword: boolean;
  /** User-scoped database client. */
  db: UserClient;
}

/**
 * Resolves who is calling, once per request. The token is checked with the auth
 * server and roles come from the database, never from the token or the client.
 */
export const getActor = cache(async (): Promise<Actor | null> => {
  const db = await userClient();
  const { data, error } = await db.auth.getUser();
  // An outage is not a sign-out: the page shows an error and a retry, not the login form.
  if (isOutage(error)) throw new AppError(503, "busy", "The service is not reachable right now. Try again in a moment.");
  if (error || !data.user) return null;
  const [profile, roles] = await Promise.all([
    rows<{ handle: string; headline: string | null; locale: Locale; status: string; onboarded_at: string | null; is_demo: boolean } | null>(
      db.from("profiles").select("handle, headline, locale, status, onboarded_at, is_demo").eq("id", data.user.id).maybeSingle(),
    ),
    rows<{ role: Role }[]>(db.from("user_roles").select("role").eq("user_id", data.user.id)),
  ]);
  if (!profile || profile.status !== "active") return null;
  return {
    id: data.user.id,
    email: data.user.email ?? "",
    handle: profile.handle,
    headline: profile.headline,
    locale: profile.locale,
    roles: roles.map((r) => r.role),
    onboarded: profile.onboarded_at !== null,
    isDemo: profile.is_demo,
    hasPassword: ((data.user.app_metadata.providers as string[] | undefined) ?? ["email"]).includes("email"),
    db,
  };
});

/** For route handlers and actions: throws a typed error. */
export async function requireActor(role?: Role): Promise<Actor> {
  const actor = await getActor();
  if (!actor) throw unauthenticated();
  if (role && !actor.roles.includes(role)) throw forbidden();
  return actor;
}

const HOME: Record<Role, string> = { admin: "/admin", reviewer: "/reviewer", recruiter: "/employer", candidate: "/dashboard" };

export function homeFor(actor: Pick<Actor, "roles" | "onboarded">): string {
  if (actor.roles.length === 0) return "/onboarding";
  const first = (["admin", "reviewer", "recruiter", "candidate"] as const).find((r) => actor.roles.includes(r))!;
  if (!actor.onboarded && (first === "candidate" || first === "recruiter")) return "/onboarding";
  return HOME[first];
}

/** For pages: redirects instead of throwing. */
export async function requirePageActor(role: Role): Promise<Actor> {
  const actor = await getActor();
  if (!actor) redirect("/login");
  if (!actor.roles.includes(role)) redirect(homeFor(actor));
  if (!actor.onboarded && (role === "candidate" || role === "recruiter")) redirect("/onboarding");
  return actor;
}
