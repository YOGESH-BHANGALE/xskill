import "server-only";
import { env } from "@/lib/env";

/**
 * Asks Supabase whether Google sign-in is switched on, so the button never leads
 * nowhere. Turning it on or off there takes effect here within a minute.
 */
export async function googleReady(): Promise<boolean> {
  try {
    const res = await fetch(`${env().NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: env().NEXT_PUBLIC_SUPABASE_ANON_KEY }, next: { revalidate: 60 }, signal: AbortSignal.timeout(3000),
    });
    return res.ok && ((await res.json()) as { external?: { google?: boolean } }).external?.google === true;
  } catch {
    return false;
  }
}
