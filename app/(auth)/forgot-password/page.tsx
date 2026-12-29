import type { Metadata } from "next";
import { connection } from "next/server";
import { ForgotForm } from "@/components/forms/auth-forms";

export const metadata: Metadata = { title: "Reset your password" };

export default async function ForgotPasswordPage() {
  await connection(); // rendered per request so the script nonce matches
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Reset your password</h1>
      <p className="mt-2 mb-6 text-muted-foreground">Enter your email and we will send you a link.</p>
      <ForgotForm />
    </>
  );
}
