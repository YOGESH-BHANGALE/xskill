import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { T } from "@/lib/i18n/text";

export const Container = ({ children, className }: { children: ReactNode; className?: string }) => <div className={cn("mx-auto w-full max-w-6xl px-4 sm:px-6", className)}>{children}</div>;

export function PageHero({ title, lead, children }: { title: string; lead: string; children?: ReactNode }) {
  return (
    <section className="bg-ink text-white">
      <Container className="py-16 sm:py-20">
        <h1 className="max-w-3xl text-4xl leading-[1.1] font-semibold tracking-tight text-white sm:text-5xl"><T>{title}</T></h1>
        <p className="mt-5 max-w-2xl text-lg text-white/75"><T>{lead}</T></p>
        {children}
      </Container>
    </section>
  );
}

export function Section({ title, lead, children, tone = "plain", id }: { title: string; lead?: string; children: ReactNode; tone?: "plain" | "soft"; id?: string }) {
  return (
    <section id={id} className={cn("scroll-mt-16 py-16 sm:py-24", tone === "soft" && "bg-surface")}>
      <Container>
        <h2 className="max-w-2xl text-3xl leading-tight font-semibold tracking-tight"><T>{title}</T></h2>
        {lead && <p className="mt-3 max-w-2xl text-lg text-muted-foreground"><T>{lead}</T></p>}
        <div className="mt-10">{children}</div>
      </Container>
    </section>
  );
}

/** A ruled list of points. Reads as a document rather than a grid of identical cards. */
export function PointList({ items, columns = 2 }: { items: { icon: LucideIcon; title: string; body: ReactNode; id?: string }[]; columns?: 2 | 3 }) {
  return (
    <ul className={cn("grid gap-x-12", columns === 2 ? "md:grid-cols-2" : "md:grid-cols-2 lg:grid-cols-3")}>
      {items.map((i) => (
        <li key={i.title} id={i.id} className="flex scroll-mt-20 gap-4 border-t py-6">
          <i.icon className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
          <div>
            <h3 className="font-semibold"><T>{i.title}</T></h3>
            <p className="mt-1.5 text-muted-foreground"><T>{i.body}</T></p>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function ClosingCta({ title, body, primary, secondary }: { title: string; body: string; primary: { href: string; label: string }; secondary?: { href: string; label: string } }) {
  return (
    <section className="border-t py-16 sm:py-20">
      <Container className="flex flex-col gap-8 md:flex-row md:items-center md:justify-between">
        <div className="max-w-xl">
          <h2 className="text-2xl font-semibold tracking-tight"><T>{title}</T></h2>
          <p className="mt-2 text-muted-foreground"><T>{body}</T></p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button asChild size="lg"><Link href={primary.href}><T>{primary.label}</T></Link></Button>
          {secondary && <Button asChild size="lg" variant="outline"><Link href={secondary.href}><T>{secondary.label}</T></Link></Button>}
        </div>
      </Container>
    </section>
  );
}
