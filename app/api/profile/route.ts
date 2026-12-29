import { cookies } from "next/headers";
import { route } from "@/lib/api/handler";
import { rpc, userClient } from "@/lib/supabase/server";
import { profileSchema } from "@/lib/validation/schemas";

export const POST = route({ auth: "any", body: profileSchema }, async ({ actor, body }) => {
  const { headline, locale, ...identity } = body;
  await rpc("save_profile", { p_actor: actor.id, p_headline: headline, p_locale: locale, p_identity: identity });
  (await cookies()).set("locale", locale, { path: "/", maxAge: 31_536_000, sameSite: "lax" });
});
/** Permanent erasure. The database function removes the login as well. */
export const DELETE = route({ auth: "any" }, async ({ actor }) => {
  await rpc("erase_account", { p_actor: actor.id });
  await (await userClient()).auth.signOut({ scope: "local" });
});
