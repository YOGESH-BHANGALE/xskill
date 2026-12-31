import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DemoLogins, GoogleLogin, LoginForm } from "@/components/forms/auth-forms";
import { getActor, homeFor } from "@/lib/auth/session";
import { googleReady } from "@/lib/auth/providers";
import { isDemoMode } from "@/lib/env";
import { DEMO_ACCOUNTS, type DemoKey } from "@/services/demo-accounts";
import { T } from "@/lib/i18n/text";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next, error } = await searchParams;
  const actor = await getActor();
  if (actor) redirect(homeFor(actor));
  return (
    <>
      <h1 className="mb-6 text-2xl font-semibold tracking-tight"><T>Sign in to Xskill</T></h1>
      {error === "google" && <p role="alert" className="mb-5 rounded-md border border-destructive/25 bg-destructive-soft px-3 py-2.5 text-sm text-destructive"><T>Google sign-in was not completed. Try again.</T></p>}
      {(await googleReady()) && <GoogleLogin next={typeof next === "string" ? next : undefined} />}
      <LoginForm next={typeof next === "string" ? next : undefined} linkError={error === "link"} />
      {isDemoMode() && (
        <section className="mt-10 border-t pt-6">
          <h2 className="text-sm font-semibold"><T>Demo accounts</T></h2>
          <p className="mt-1 mb-3 text-sm text-muted-foreground"><T>Synthetic people and data. Select one to sign in.</T></p>
          <DemoLogins accounts={(Object.keys(DEMO_ACCOUNTS) as DemoKey[]).map((key) => ({ key, label: DEMO_ACCOUNTS[key].label, about: DEMO_ACCOUNTS[key].about }))} />
        </section>
      )}
    </>
  );
}
