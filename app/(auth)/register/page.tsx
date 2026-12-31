import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { GoogleLogin, RegisterForm } from "@/components/forms/auth-forms";
import { googleReady } from "@/lib/auth/providers";
import { getActor, homeFor } from "@/lib/auth/session";
import { T } from "@/lib/i18n/text";

export const metadata: Metadata = { title: "Create an account" };

export default async function RegisterPage({ searchParams }: PageProps<"/register">) {
  const actor = await getActor();
  if (actor) redirect(homeFor(actor));
  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight"><T>Create your account</T></h1>
      <p className="mt-2 mb-7 text-muted-foreground"><T>Then we take you to the first step.</T></p>
      {(await googleReady()) && <GoogleLogin />}
      <RegisterForm role={(await searchParams).role === "recruiter" ? "recruiter" : "candidate"} />
    </>
  );
}
