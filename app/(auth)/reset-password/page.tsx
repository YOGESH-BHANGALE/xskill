import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ResetForm } from "@/components/forms/auth-forms";
import { getActor } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Choose a new password" };

export default async function ResetPasswordPage() {
  if (!(await getActor())) redirect("/forgot-password");
  return (
    <>
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Choose a new password</h1>
      <ResetForm />
    </>
  );
}
