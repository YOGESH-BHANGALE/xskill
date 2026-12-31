import "server-only";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { env } from "@/lib/env";
import { fetchWithTimeout } from "@/lib/supabase/reach";
import { fromDbError } from "@/lib/errors";

/**
 * Auth cookies are HttpOnly: sign-in happens on the server and no browser code
 * needs the token, so a script injection cannot read it.
 */
export const cookieOptions: CookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  path: "/",
  secure: process.env.NEXT_PUBLIC_SITE_URL?.startsWith("https://") ?? false,
};

/** Acts as the signed-in user. Row Level Security applies to everything it reads. */
export async function userClient() {
  const store = await cookies();
  return createServerClient(env().NEXT_PUBLIC_SUPABASE_URL, env().NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    global: { fetch: fetchWithTimeout },
    cookieOptions,
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          // Server Components cannot set cookies. proxy.ts refreshes them instead.
        }
      },
    },
  });
}
export type UserClient = Awaited<ReturnType<typeof userClient>>;

let admin: ReturnType<typeof createServiceClient> | undefined;
function createServiceClient() {
  return createClient(env().NEXT_PUBLIC_SUPABASE_URL, env().SUPABASE_SERVICE_ROLE_KEY, {
    global: { fetch: fetchWithTimeout },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
/** Bypasses RLS. Use only for the functions in migration 3 and for explicitly public data. */
export const serviceClient = () => (admin ??= createServiceClient());

/** Calls a server-only database function. The first argument is always a validated actor ID. */
export async function rpc<T = null>(name: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await serviceClient().rpc(name, args);
  if (error) throw fromDbError(error);
  return data as T;
}
