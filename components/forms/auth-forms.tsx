"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useState, useTransition } from "react";
import { useForm, type FieldValues, type Path, type UseFormReturn } from "react-hook-form";
import type { z } from "zod";
import { Field } from "@/components/forms/field";
import { PendingButton } from "@/components/shared/pending-button";
import { Input } from "@/components/ui/input";
import { demoLogin, forgotPassword, login, register as registerAccount, resetPassword, type FormResult } from "@/lib/auth/actions";
import { cn } from "@/lib/utils";
import { forgotSchema, loginSchema, registerSchema, resetSchema } from "@/lib/validation/schemas";
import type { DemoKey } from "@/services/demo-accounts";
import { T } from "@/lib/i18n/text";

function useFormAction<T extends FieldValues>(form: UseFormReturn<T>, action: (values: T) => Promise<FormResult>) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<FormResult>({});
  const submit = form.handleSubmit((values) =>
    start(async () => {
      const r = (await action(values)) ?? {};
      setResult(r);
      for (const [name, messages] of Object.entries(r.fields ?? {})) form.setError(name as Path<T>, { message: messages[0] });
    }),
  );
  return { pending, result, submit };
}
export function FormMessage({ result }: { result: FormResult }) {
  if (result.error) return <p role="alert" className="rounded-md border border-destructive/25 bg-destructive-soft px-3 py-2.5 text-sm text-destructive"><T>{result.error}</T></p>;
  if (result.notice) return <p role="status" className="rounded-md border border-primary/25 bg-primary-soft px-3 py-2.5 text-sm text-primary"><T>{result.notice}</T></p>;
  return null;
}
const link = "font-medium text-primary underline-offset-4 hover:underline";

export function LoginForm({ next, linkError }: { next?: string; linkError: boolean }) {
  const form = useForm<z.infer<typeof loginSchema>>({ resolver: zodResolver(loginSchema), defaultValues: { email: "", password: "" } });
  const { pending, result, submit } = useFormAction(form, (v) => login(v, next));
  const e = form.formState.errors;
  return (
    <form method="post" onSubmit={submit} noValidate className="space-y-5">
      <FormMessage result={result.error ? result : linkError ? { error: "That link has expired or was already used. Request a new one." } : {}} />
      <Field id="email" label="Email" error={e.email?.message}>{(p) => <Input {...p} type="email" autoComplete="email" {...form.register("email")} />}</Field>
      <Field id="password" label="Password" error={e.password?.message}>{(p) => <Input {...p} type="password" autoComplete="current-password" {...form.register("password")} />}</Field>
      <PendingButton type="submit" size="lg" className="w-full" pending={pending}><T>Sign in</T></PendingButton>
      <p className="flex justify-between text-sm"><Link href="/forgot-password" className={link}><T>Forgot password</T></Link><Link href="/register" className={link}><T>Create an account</T></Link></p>
    </form>
  );
}

export function RegisterForm({ role }: { role: "candidate" | "recruiter" }) {
  const form = useForm<z.infer<typeof registerSchema>>({ resolver: zodResolver(registerSchema), defaultValues: { fullName: "", email: "", password: "", role } });
  const { pending, result, submit } = useFormAction(form, registerAccount);
  const e = form.formState.errors;
  return (
    <form method="post" onSubmit={submit} noValidate className="space-y-5">
      <FormMessage result={result} />
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium"><T>I want to</T></legend>
        <div className="grid grid-cols-2 gap-2">
          {([["candidate", "Show my skills", "Candidate"], ["recruiter", "Find and verify", "Recruiter"]] as const).map(([value, label, sub]) => (
            <label key={value} className="cursor-pointer rounded-md border border-input px-3 py-2.5 has-checked:border-primary has-checked:bg-primary-soft has-focus-visible:ring-3 has-focus-visible:ring-ring/50">
              <input type="radio" value={value} className="sr-only" {...form.register("role")} />
              <span className="block text-sm font-medium text-ink"><T>{label}</T></span>
              <span className="block text-sm text-muted-foreground"><T>{sub}</T></span>
            </label>
          ))}
        </div>
      </fieldset>
      <Field id="fullName" label="Full name" hint="Stored privately. It never appears on a skill card." error={e.fullName?.message}>{(p) => <Input {...p} autoComplete="name" {...form.register("fullName")} />}</Field>
      <Field id="email" label="Email" error={e.email?.message}>{(p) => <Input {...p} type="email" autoComplete="email" {...form.register("email")} />}</Field>
      <Field id="password" label="Password" hint="At least 10 characters." error={e.password?.message}>{(p) => <Input {...p} type="password" autoComplete="new-password" {...form.register("password")} />}</Field>
      <PendingButton type="submit" size="lg" className="w-full" pending={pending}><T>Create account</T></PendingButton>
      <p className="text-sm text-muted-foreground"><T>Already registered? </T><Link href="/login" className={link}><T>Sign in</T></Link></p>
    </form>
  );
}

export function ForgotForm() {
  const form = useForm<z.infer<typeof forgotSchema>>({ resolver: zodResolver(forgotSchema), defaultValues: { email: "" } });
  const { pending, result, submit } = useFormAction(form, forgotPassword);
  return (
    <form method="post" onSubmit={submit} noValidate className="space-y-5">
      <FormMessage result={result} />
      <Field id="email" label="Email" error={form.formState.errors.email?.message}>{(p) => <Input {...p} type="email" autoComplete="email" {...form.register("email")} />}</Field>
      <PendingButton type="submit" size="lg" className="w-full" pending={pending}><T>Send reset link</T></PendingButton>
      <p className="text-sm"><Link href="/login" className={link}><T>Back to sign in</T></Link></p>
    </form>
  );
}

export function ResetForm() {
  const form = useForm<z.infer<typeof resetSchema>>({ resolver: zodResolver(resetSchema), defaultValues: { password: "", confirm: "" } });
  const { pending, result, submit } = useFormAction(form, resetPassword);
  const e = form.formState.errors;
  return (
    <form method="post" onSubmit={submit} noValidate className="space-y-5">
      <FormMessage result={result} />
      <Field id="password" label="New password" hint="At least 10 characters." error={e.password?.message}>{(p) => <Input {...p} type="password" autoComplete="new-password" {...form.register("password")} />}</Field>
      <Field id="confirm" label="Repeat new password" error={e.confirm?.message}>{(p) => <Input {...p} type="password" autoComplete="new-password" {...form.register("confirm")} />}</Field>
      <PendingButton type="submit" size="lg" className="w-full" pending={pending}><T>Change password</T></PendingButton>
    </form>
  );
}

export function DemoLogins({ accounts, className }: { accounts: { key: DemoKey; label: string; about: string }[]; className?: string }) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<FormResult>({});
  const [active, setActive] = useState<string>();
  return (
    <div className={className}>
      <FormMessage result={result} />
      <ul className="divide-y rounded-lg border bg-card">
        {accounts.map((a) => (
          <li key={a.key}>
            <button type="button" disabled={pending} data-demo={a.label}
              onClick={() => { setActive(a.key); start(async () => setResult((await demoLogin(a.key)) ?? {})); }}
              className={cn("flex w-full items-baseline justify-between gap-4 px-4 py-2.5 text-left text-sm transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary disabled:opacity-60", pending && active === a.key && "bg-surface")}>
              <span className="font-medium whitespace-nowrap text-ink"><span className="sr-only"><T>Sign in as </T></span><T>{a.label}</T></span>
              <span className="text-right text-muted-foreground"><T>{pending && active === a.key ? "Signing in" : a.about}</T></span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
