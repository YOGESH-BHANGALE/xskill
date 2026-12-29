import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { T } from "@/lib/i18n/text";

export function PageHeader({ title, lead, actions, back }: { title: ReactNode; lead?: ReactNode; actions?: ReactNode; back?: { href: string; label: string } }) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0 max-w-2xl">
        {back && <Link href={back.href} className="no-print mb-2 inline-block text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"><T>{back.label}</T></Link>}
        <h1 className="text-2xl font-semibold tracking-tight break-words"><T>{title}</T></h1>
        {lead && <p className="mt-1.5 text-muted-foreground"><T>{lead}</T></p>}
      </div>
      {actions && <div className="no-print flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function Panel({ title, description, actions, children, className, bodyClassName, id }: {
  title?: ReactNode; description?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; bodyClassName?: string; id?: string;
}) {
  return (
    <section id={id} className={cn("min-w-0 scroll-mt-20 rounded-lg border bg-card", className)}>
      {title && (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b px-5 py-3.5">
          <div>
            <h2 className="text-sm font-semibold"><T>{title}</T></h2>
            {description && <p className="mt-0.5 text-sm text-muted-foreground"><T>{description}</T></p>}
          </div>
          {actions}
        </div>
      )}
      <div className={cn("p-5", bodyClassName)}>{children}</div>
    </section>
  );
}

export function EmptyState({ icon: Icon, title, children, action }: { icon: LucideIcon; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-4 rounded-lg border border-dashed border-input px-6 py-10 sm:flex-row sm:items-center">
      <span className="grid size-11 shrink-0 place-items-center rounded-md bg-surface text-muted-foreground"><Icon className="size-5" aria-hidden /></span>
      <div className="flex-1">
        <h2 className="font-semibold"><T>{title}</T></h2>
        {children && <p className="mt-1 max-w-prose text-sm text-muted-foreground">{children}</p>}
      </div>
      <T>{action}</T>
    </div>
  );
}

/** One ruled strip rather than a wall of separate boxes. */
export function StatStrip({ items }: { items: { label: string; value: string | number; href?: string }[] }) {
  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-3 xl:grid-cols-[repeat(auto-fit,minmax(0,1fr))]">
      {items.map((s) => (
        <div key={s.label} className={cn("relative bg-card px-5 py-4", s.href && "transition-colors hover:bg-surface")}>
          <dt className="text-sm text-muted-foreground"><T>{s.label}</T></dt>
          <dd className="mt-1 text-2xl font-semibold tracking-tight text-ink">
            {s.href ? <Link href={s.href} aria-label={`${s.label}: ${s.value}`} className="outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-primary"><T>{s.value}</T></Link> : <T>{s.value}</T>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function Definition({ items, className }: { items: { label: string; value: ReactNode }[]; className?: string }) {
  return (
    <dl className={cn("grid gap-x-8 gap-y-4 text-sm sm:grid-cols-2", className)}>
      {items.map((i) => (
        <div key={i.label} className="min-w-0">
          <dt className="text-muted-foreground"><T>{i.label}</T></dt>
          <dd className="mt-0.5 font-medium break-words text-ink"><T>{i.value}</T></dd>
        </div>
      ))}
    </dl>
  );
}

export function Pager({ page, total, size, href }: { page: number; total: number; size: number; href: (page: number) => string }) {
  const pages = Math.max(1, Math.ceil(total / size));
  if (pages === 1) return null;
  const link = "rounded-md border border-input px-3 py-1.5 text-sm font-medium hover:bg-surface";
  return (
    <nav aria-label="Pages" className="mt-4 flex items-center justify-between gap-4">
      <p className="text-sm text-muted-foreground"><T>{`Page ${page} of ${pages}`}</T></p>
      <div className="flex gap-2">
        {page > 1 && <Link className={link} href={href(page - 1)}><T>Previous</T></Link>}
        {page < pages && <Link className={link} href={href(page + 1)}><T>Next</T></Link>}
      </div>
    </nav>
  );
}
