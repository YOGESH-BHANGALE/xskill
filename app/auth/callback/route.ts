import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/auth/safe-next";
import { env } from "@/lib/env";
import { userClient } from "@/lib/supabase/server";

/** Exchanges the one-time code from a confirmation or reset email for a session. */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const to = (path: string) => NextResponse.redirect(new URL(path, env().NEXT_PUBLIC_SITE_URL));
  if (!code) return to("/login?error=link");
  const { error } = await (await userClient()).auth.exchangeCodeForSession(code);
  return to(error ? "/login?error=link" : safeNext(request.nextUrl.searchParams.get("next")));
}
