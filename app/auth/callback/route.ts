import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/auth/safe-next";
import { env } from "@/lib/env";
import { userClient } from "@/lib/supabase/server";

/** Exchanges the one-time code from an email link or from Google for a session. */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const to = (path: string) => NextResponse.redirect(new URL(path, env().NEXT_PUBLIC_SITE_URL));
  const failed = request.nextUrl.searchParams.get("via") === "google" ? "/login?error=google" : "/login?error=link";
  if (!code) return to(failed);
  const { error } = await (await userClient()).auth.exchangeCodeForSession(code);
  return to(error ? failed : safeNext(request.nextUrl.searchParams.get("next")));
}
