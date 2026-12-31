import Link from "next/link";
import { LanguageMenu } from "@/components/layout/app-nav";
import { JOURNEY } from "@/components/shared/journey";
import { Logo } from "@/components/shared/logo";
import { T } from "@/lib/i18n/text";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <div className="flex flex-col px-4 py-6 sm:px-10">
        <div className="flex items-center justify-between gap-4">
          <Link href="/" aria-label="Xskill home" className="flex w-fit rounded-sm"><Logo /></Link>
          <LanguageMenu />
        </div>
        <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-12">{children}</main>
      </div>
      <aside className="hidden flex-col justify-center border-l bg-linear-to-br from-primary-soft to-mint px-14 lg:flex">
        <p className="max-w-md text-3xl leading-tight font-semibold tracking-tight text-ink"><T>Three steps to your first skill card</T></p>
        <ol className="mt-8 max-w-md space-y-4">
          {JOURNEY.map((s) => (
            <li key={s.title} className="flex gap-4 rounded-xl border bg-card p-5 shadow-soft">
              <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary"><s.icon className="size-5" aria-hidden /></span>
              <div><p className="font-semibold text-ink"><T>{s.title}</T></p><p className="mt-0.5 text-sm text-muted-foreground"><T>{s.body}</T></p></div>
            </li>
          ))}
        </ol>
      </aside>
    </div>
  );
}
