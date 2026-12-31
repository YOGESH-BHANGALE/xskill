"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { parse } from "@/lib/api/handler";
import { env, isDemoMode } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { clientKey, hashSubject, rateLimit } from "@/lib/security/rate-limit";
import { rpc, serviceClient, userClient } from "@/lib/supabase/server";
import { changePasswordSchema, forgotSchema, loginSchema, registerSchema, resetSchema } from "@/lib/validation/schemas";
import { readSetting } from "@/services/ai/settings";
import { DEMO_ACCOUNTS } from "@/services/demo-accounts";
import { isOutage } from "@/lib/supabase/reach";
import { endReset, mayReset } from "./recovery";
import { emailSignupOpen, googleReady } from "./providers";
import { getActor, homeFor, requireActor } from "./session";
import { safeNext } from "./safe-next";

export interface FormResult {
  error?: string;
  fields?: Record<string, string[]>;
  notice?: string;
}

const BUSY = "The sign-in service is busy or not reachable. Try again in a minute.";
const NO_MAIL = ["email_address_not_authorized", "over_email_send_rate_limit"];

/** Expected problems become a message. Next.js redirects pass through untouched. */
async function guard(work: () => Promise<FormResult>): Promise<FormResult> {
  try {
    return await work();
  } catch (e) {
    if (e instanceof AppError) return { error: e.message, fields: e.fields };
    if (typeof e === "object" && e && "digest" in e) throw e;
    console.error("[auth]", e);
    return { error: "Something went wrong on our side. Try again." };
  }
}

const rememberLocale = async (value: string) => (await cookies()).set("locale", value, { path: "/", maxAge: 31_536_000, sameSite: "lax" });

/** Where to go after signing in: the page that was asked for, or the person's own area. */
async function landing(next?: string) {
  const asked = safeNext(next);
  const actor = await getActor();
  if (actor) await rememberLocale(actor.locale); // the account's language wins over the visitor's
  if (asked !== "/home") return asked;
  if (!actor) throw new AppError(403, "forbidden", "This account is suspended. Contact the administrator.");
  return homeFor(actor);
}

export async function login(input: unknown, next?: string): Promise<FormResult> {
  return guard(async () => {
    const { email, password } = parse(loginSchema, input);
    await rateLimit("login-ip", clientKey(await headers()), 30, 600);
    await rateLimit("login-account", hashSubject(email.toLowerCase()), 10, 600);
    const { error } = await (await userClient()).auth.signInWithPassword({ email, password });
    if (isOutage(error)) return { error: BUSY };
    // One message for every other cause, so this form does not reveal who has an account.
    if (error) return { error: "That email and password do not match an account, or the email is not confirmed yet." };
    redirect(await landing(next));
  });
}

/** Google confirms who the person is and returns them to /auth/callback. */
export async function googleLogin(next?: string): Promise<FormResult> {
  return guard(async () => {
    if (!(await googleReady())) return { error: "Google sign-in is not available at the moment." };
    await rateLimit("login-ip", clientKey(await headers()), 30, 600);
    const back = new URL("/auth/callback", env().NEXT_PUBLIC_SITE_URL);
    back.searchParams.set("via", "google");
    back.searchParams.set("next", safeNext(next));
    const { data, error } = await (await userClient()).auth.signInWithOAuth({
      provider: "google", options: { redirectTo: back.href, skipBrowserRedirect: true, queryParams: { prompt: "select_account" } },
    });
    if (error || !data.url) return { error: "Google sign-in is not available at the moment." };
    redirect(data.url);
  });
}

export async function demoLogin(key: string): Promise<FormResult> {
  return guard(async () => {
    const account = Object.hasOwn(DEMO_ACCOUNTS, key) ? DEMO_ACCOUNTS[key as keyof typeof DEMO_ACCOUNTS] : null;
    if (!isDemoMode() || !env().DEMO_PASSWORD || !account) return { error: "Demo accounts are not available here." };
    await rateLimit("demo-login", clientKey(await headers()), 40, 600);
    const { error } = await (await userClient()).auth.signInWithPassword({ email: account.email, password: env().DEMO_PASSWORD! });
    if (error) return { error: "The demo accounts have not been created yet. Run npm run seed:demo." };
    redirect(await landing());
  });
}

export async function register(input: unknown): Promise<FormResult> {
  return guard(async () => {
    const { fullName, email, password, role } = parse(registerSchema, input);
    await rateLimit("register", clientKey(await headers()), 10, 3600);
    const platform = await readSetting("platform", { registrationOpen: true });
    if (!platform.registrationOpen) return { error: "Registration is closed at the moment." };
    if (!(await emailSignupOpen())) return { error: "Use Continue with Google to create an account." };
    const locale = (await cookies()).get("locale")?.value;
    const { data, error } = await (await userClient()).auth.signUp({
      email, password,
      options: { emailRedirectTo: `${env().NEXT_PUBLIC_SITE_URL}/auth/callback`, data: { full_name: fullName, requested_role: role, locale } },
    });
    if (error && (NO_MAIL.includes(error.code ?? "") || isOutage(error))) {
      console.error("[auth] sign-up email", error.code ?? error.status);
      return { error: "We could not send the confirmation email. Continue with Google instead, or try again later." };
    }
    if (error) return { error: error.code === "weak_password" ? "Choose a longer or less common password." : "The account could not be created. If you already have one, sign in or reset your password." };
    if (!data.session) return { notice: "Check your email for a link to confirm your account." };
    redirect("/onboarding");
  });
}

export async function forgotPassword(input: unknown): Promise<FormResult> {
  return guard(async () => {
    const { email } = parse(forgotSchema, input);
    await rateLimit("forgot", clientKey(await headers()), 8, 3600);
    const { error } = await (await userClient()).auth.resetPasswordForEmail(email, { redirectTo: `${env().NEXT_PUBLIC_SITE_URL}/auth/callback?next=/reset-password` });
    if (error) console.error("[auth] reset email", error.code);
    return { notice: "If an account exists for that address, a reset link is on its way. It works for one hour. If nothing arrives, you can sign in with Google using the same address." };
  });
}

export async function resetPassword(input: unknown): Promise<FormResult> {
  return guard(async () => {
    const { password } = parse(resetSchema, input);
    const actor = await requireActor();
    if (!(await mayReset(actor.id))) return { error: "The password could not be changed. Request a new link." };
    const { error } = await actor.db.auth.updateUser({ password });
    if (error) return { error: error.code === "same_password" ? "Choose a password you have not used here before." : "The password could not be changed. Request a new link." };
    await endReset();
    await actor.db.auth.signOut({ scope: "others" }); // anyone else holding a session is signed out
    redirect(homeFor(actor));
  });
}

/** Asks for the current password, so an unlocked browser is not enough to take over an account. */
export async function changePassword(input: unknown): Promise<FormResult> {
  return guard(async () => {
    const { current, password } = parse(changePasswordSchema, input);
    const actor = await requireActor();
    await rateLimit("change-password", hashSubject(actor.id), 8, 600);
    const check = await actor.db.auth.signInWithPassword({ email: actor.email, password: current });
    if (isOutage(check.error)) return { error: BUSY };
    if (check.error) return { error: "The current password is not correct." };
    const { error } = await actor.db.auth.updateUser({ password });
    if (error) return { error: error.code === "same_password" ? "Choose a password you have not used here before." : "The password could not be changed. Try again." };
    await actor.db.auth.signOut({ scope: "others" });
    return {};
  });
}

export async function signOut(scope: "local" | "global" = "local") {
  await (await userClient()).auth.signOut({ scope: scope === "global" ? "global" : "local" });
  redirect("/login");
}

export async function setLocale(locale: string) {
  const value = locale === "mr" ? "mr" : "en";
  await rememberLocale(value);
  const actor = await getActor();
  if (actor) await serviceClient().from("profiles").update({ locale: value }).eq("id", actor.id);
}

export async function chooseRole(role: string): Promise<FormResult> {
  return guard(async () => {
    const actor = await requireActor();
    // People who arrive through Google have an account but have not registered here yet.
    if (!(await readSetting("platform", { registrationOpen: true })).registrationOpen) return { error: "Registration is closed at the moment." };
    if ((await cookies()).get("locale")?.value === "mr") await serviceClient().from("profiles").update({ locale: "mr" }).eq("id", actor.id);
    await rpc("choose_role", { p_actor: actor.id, p_role: role === "recruiter" ? "recruiter" : "candidate" });
    return {};
  });
}

export async function finishOnboarding() {
  const actor = await requireActor();
  await rpc("finish_onboarding", { p_actor: actor.id });
  redirect(actor.roles.includes("recruiter") ? "/employer" : "/dashboard/sessions");
}
