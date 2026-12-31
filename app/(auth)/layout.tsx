import Link from "next/link";
import { EvidenceTrack } from "@/components/cards/evidence-track";
import { LanguageMenu } from "@/components/layout/app-nav";
import { Logo } from "@/components/shared/logo";
import { getExampleCard } from "@/lib/example";
import { T } from "@/lib/i18n/text";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const { payload } = await getExampleCard();
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <div className="flex flex-col px-4 py-6 sm:px-10">
        <div className="flex items-center justify-between gap-4">
          <Link href="/" aria-label="Xskill home" className="w-fit rounded-sm"><Logo /></Link>
          <LanguageMenu />
        </div>
        <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-12">{children}</main>
      </div>
      <aside className="hidden flex-col justify-center bg-ink px-14 lg:flex">
        <p className="max-w-md text-3xl leading-tight font-semibold tracking-tight text-white"><T>A failing test, an edit, a passing test. That says more than a job title.</T></p>
        <div className="mt-10 rounded-lg bg-white p-6"><EvidenceTrack evidence={payload.evidence} /></div>
        <p className="mt-4 text-sm text-white/60"><T>Evidence from a synthetic session.</T></p>
      </aside>
    </div>
  );
}
