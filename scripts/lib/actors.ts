import { createClient } from "@supabase/supabase-js";
import type { Actor } from "@/lib/auth/session";
import { env } from "@/lib/env";
import { serviceClient } from "@/lib/supabase/server";
import type { Role } from "@/types/domain";

/** Signs in with a password and returns the same Actor the web app would build. */
export async function signInActor(email: string, password: string): Promise<Actor> {
  const db = createClient(env().NEXT_PUBLIC_SUPABASE_URL, env().NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await db.auth.signInWithPassword({ email, password });
  if (error) throw error;
  const { data: p, error: e2 } = await db.from("profiles").select("handle, headline, locale, onboarded_at, is_demo").eq("id", data.user.id).single();
  if (e2) throw new Error(e2.message);
  const { data: r } = await db.from("user_roles").select("role");
  return {
    id: data.user.id, email, handle: p.handle, headline: p.headline, locale: p.locale, onboarded: !!p.onboarded_at, isDemo: p.is_demo, hasPassword: true,
    roles: (r ?? []).map((x) => x.role as Role), db: db as unknown as Actor["db"],
  };
}

export async function createUser(input: { email: string; password?: string; fullName: string; role: Role; demo?: boolean; orgId?: string }): Promise<string> {
  const admin = serviceClient();
  const { data, error } = await admin.auth.admin.createUser({
    email: input.email, password: input.password, email_confirm: true, user_metadata: { full_name: input.fullName, requested_role: input.role },
  });
  if (error) throw error;
  const id = data.user.id;
  const must = async (q: PromiseLike<{ error: { message: string } | null }>) => {
    const res = await q;
    if (res.error) throw new Error(res.error.message);
  };
  await must(admin.from("profiles").update({ is_demo: input.demo ?? false, onboarded_at: new Date().toISOString() }).eq("id", id));
  // The sign-up trigger ignores reviewer and admin requests, so scripts grant them explicitly.
  if (input.role === "reviewer" || input.role === "admin") await must(admin.from("user_roles").insert({ user_id: id, role: input.role }));
  if (input.orgId) await must(admin.from("employer_members").insert({ org_id: input.orgId, user_id: id, is_owner: true }));
  return id;
}
