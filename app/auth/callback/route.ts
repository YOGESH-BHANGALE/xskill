import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/auth/safe-next";
import { env } from "@/lib/env";
import { allowReset } from "@/lib/auth/recovery";
import { userClient } from "@/lib/supabase/server";

/** Exchanges the one-time code from an email link or from Google for a session. */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const to = (path: string) => NextResponse.redirect(new URL(path, env().NEXT_PUBLIC_SITE_URL));
  const failed = request.nextUrl.searchParams.get("via") === "google" ? "/login?error=google" : "/login?error=link";
  const next = safeNext(request.nextUrl.searchParams.get("next"));
  const { auth } = await userClient();
  // Links with a token work on any device. Links with a code work only in the browser that asked for them.
  const token = request.nextUrl.searchParams.get("token_hash");
  const type = request.nextUrl.searchParams.get("type");
  if (token && (type === "email" || type === "recovery")) {
    const { data, error } = await auth.verifyOtp({ token_hash: token, type });
    if (error || !data.user) return to(failed);
    if (type === "recovery") await allowReset(data.user.id);
    return to(type === "recovery" ? "/reset-password" : next);
  }
  if (!code) return to(failed);
  const { data, error } = await auth.exchangeCodeForSession(code);
  if (error) return to(failed);
  if ((data as { redirectType?: string | null }).redirectType === "recovery") await allowReset(data.user.id);
  return to(next);
}
