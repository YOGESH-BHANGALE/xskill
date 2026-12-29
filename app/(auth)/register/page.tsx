import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/forms/auth-forms";
import { getActor, homeFor } from "@/lib/auth/session";
import { T } from "@/lib/i18n/text";

export const metadata: Metadata = { title: "Create an account" };

export default async function RegisterPage({ searchParams }: PageProps<"/register">) {
  const actor = await getActor();
  if (actor) redirect(homeFor(actor));
  return (
    <>
      <h1 className="mb-6 text-2xl font-semibold tracking-tight"><T>Create your account</T></h1>
      <RegisterForm role={(await searchParams).role === "recruiter" ? "recruiter" : "candidate"} />
    </>
  );
}
