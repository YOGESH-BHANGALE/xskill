import { createServerClient } from "@supabase/ssr";
import { fetchWithTimeout, isOutage } from "@/lib/supabase/reach";
import { NextResponse, type NextRequest } from "next/server";

const APP = /^\/(dashboard|employer|reviewer|admin|onboarding|verify|login|register|forgot-password|reset-password)(\/|$)/;
const PRIVATE = /^\/(dashboard|employer|reviewer|admin|onboarding)(\/|$)/;

function contentSecurityPolicy(nonce: string | null) {
  const dev = process.env.NODE_ENV === "development";
  // Every page renders per request, so each one gets its own nonce. Only
  // responses that are not pages go without.
  const script = nonce ? `'self' 'nonce-${nonce}' 'strict-dynamic'` : "'self'";
  return [
    "default-src 'self'",
    `script-src ${script}${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src 'self'${dev ? " ws:" : ""}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

/**
 * Refreshes the session cookie and sends signed-out visitors to the login page.
 * This is a convenience only: every page, route handler and database policy
 * checks access again.
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const nonce = pathname.startsWith("/api/") ? null : btoa(crypto.randomUUID());
  const csp = contentSecurityPolicy(nonce);
  const forward = () => {
    const headers = new Headers(request.headers);
    if (nonce) {
      headers.set("x-nonce", nonce);
      headers.set("content-security-policy", csp);
    }
    return NextResponse.next({ request: { headers } });
  };
  let response = forward();

  const hasSession = request.cookies.getAll().some((c) => c.name.startsWith("sb-"));
  let signedIn = false;
  if (hasSession && (APP.test(pathname) || pathname.startsWith("/api"))) {
    const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      global: { fetch: fetchWithTimeout },
      cookieOptions: { httpOnly: true, sameSite: "lax", path: "/", secure: process.env.NEXT_PUBLIC_SITE_URL?.startsWith("https://") ?? false },
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list) => {
          for (const { name, value } of list) request.cookies.set(name, value);
          response = forward();
          for (const { name, value, options } of list) response.cookies.set(name, value, options);
        },
      },
    });
    const { data, error } = await supabase.auth.getUser();
    signedIn = !!data.user || isOutage(error); // the page checks again and shows the error
  }
  if (PRIVATE.test(pathname) && !signedIn) {
    const url = new URL("/login", request.url);
    url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = { matcher: ["/((?!_next/static|_next/image|icon.svg|robots.txt).*)"] };
