import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { GoogleLogin, RegisterForm, SignInHint } from "@/components/forms/auth-forms";
import { emailSignupOpen, googleReady } from "@/lib/auth/providers";
import { getActor, homeFor } from "@/lib/auth/session";
import { T } from "@/lib/i18n/text";

export const metadata: Metadata = { title: "Create an account" };

export default async function RegisterPage({ searchParams }: PageProps<"/register">) {
  const actor = await getActor();
  if (actor) redirect(homeFor(actor));
  const [google, email] = await Promise.all([googleReady(), emailSignupOpen()]);
  return (
    <>
      <h1 className="mb-6 text-2xl font-semibold tracking-tight"><T>Create your account</T></h1>
      {!email && <p className="mb-6 text-muted-foreground"><T>Use your Google account. After that you choose whether to show your skills or find people.</T></p>}
      {google && <GoogleLogin only={!email} />}
      {email ? <RegisterForm role={(await searchParams).role === "recruiter" ? "recruiter" : "candidate"} /> : <SignInHint />}
    </>
  );
}
