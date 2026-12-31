import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ResetForm } from "@/components/forms/auth-forms";
import { mayReset } from "@/lib/auth/recovery";
import { getActor } from "@/lib/auth/session";
import { T } from "@/lib/i18n/text";

export const metadata: Metadata = { title: "Choose a new password" };

export default async function ResetPasswordPage() {
  const actor = await getActor();
  if (!actor || !(await mayReset(actor.id))) redirect("/forgot-password");
  return (
    <>
      <h1 className="mb-6 text-2xl font-semibold tracking-tight"><T>Choose a new password</T></h1>
      <ResetForm />
    </>
  );
}
