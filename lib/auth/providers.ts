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

/**
 * An account made with an email address needs a confirmation email, so that form stays
 * closed until EMAIL_SIGNUP says a mail service works. Without Google it is the only way in.
 */
export const emailSignupOpen = async (): Promise<boolean> => env().EMAIL_SIGNUP === "true" || !(await googleReady());
