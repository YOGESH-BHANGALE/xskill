import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { T } from "@/lib/i18n/text";

export const Container = ({ children, className }: { children: ReactNode; className?: string }) => <div className={cn("mx-auto w-full max-w-6xl px-4 sm:px-6", className)}>{children}</div>;

export function PageHero({ title, lead, children }: { title: string; lead: string; children?: ReactNode }) {
  return (
    <section className="bg-linear-to-b from-primary-soft to-mint">
      <Container className="py-14 sm:py-20">
        <h1 className="max-w-3xl text-4xl leading-[1.1] font-semibold tracking-tight sm:text-5xl"><T>{title}</T></h1>
        <p className="mt-5 max-w-2xl text-lg text-muted-foreground"><T>{lead}</T></p>
        {children}
      </Container>
    </section>
  );
}

export function Section({ title, lead, children, tone = "plain", id }: { title: string; lead?: string; children: ReactNode; tone?: "plain" | "soft"; id?: string }) {
  return (
    <section id={id} className={cn("scroll-mt-16 py-14 sm:py-20", tone === "soft" && "bg-surface")}>
      <Container>
        <h2 className="max-w-2xl text-3xl leading-tight font-semibold tracking-tight"><T>{title}</T></h2>
        {lead && <p className="mt-3 max-w-2xl text-lg text-muted-foreground"><T>{lead}</T></p>}
        <div className="mt-10">{children}</div>
      </Container>
    </section>
  );
}

/** A list of points with an icon each. Reads as a document rather than a grid of identical boxes. */
export function PointList({ items, columns = 2 }: { items: { icon: LucideIcon; title: string; body: ReactNode; id?: string }[]; columns?: 2 | 3 }) {
  return (
    <ul className={cn("grid gap-x-12 gap-y-10", columns === 2 ? "md:grid-cols-2" : "md:grid-cols-2 lg:grid-cols-3")}>
      {items.map((i) => (
        <li key={i.title} id={i.id} className="flex scroll-mt-24 gap-4">
          <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary"><i.icon className="size-5" aria-hidden /></span>
          <div>
            <h3 className="text-lg leading-snug font-semibold"><T>{i.title}</T></h3>
            <p className="mt-1.5 text-muted-foreground"><T>{i.body}</T></p>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function ClosingCta({ title, body, primary, secondary }: { title: string; body: string; primary: { href: string; label: string }; secondary?: { href: string; label: string } }) {
  return (
    <section className="pt-10 pb-16 sm:pb-24">
      <Container>
        <div className="flex flex-col gap-8 rounded-xl bg-linear-to-br from-[#0a7350] to-[#0b4f4a] px-6 py-10 sm:px-12 sm:py-14 md:flex-row md:items-center md:justify-between">
          <div className="max-w-xl">
            <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl"><T>{title}</T></h2>
            <p className="mt-2 text-lg text-white/90"><T>{body}</T></p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button asChild size="lg" className="bg-white text-ink hover:bg-white/90"><Link href={primary.href}><T>{primary.label}</T></Link></Button>
            {secondary && <Button asChild size="lg" variant="outline" className="border-white/50 bg-transparent text-white hover:bg-white/10 hover:text-white"><Link href={secondary.href}><T>{secondary.label}</T></Link></Button>}
          </div>
        </div>
      </Container>
    </section>
  );
}
