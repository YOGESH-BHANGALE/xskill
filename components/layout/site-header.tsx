"use client";

import { Menu } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { LanguageMenu } from "@/components/layout/app-nav";
import { Logo } from "@/components/shared/logo";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { T } from "@/lib/i18n/text";

export const SITE_LINKS = [
  { href: "/how-it-works", label: "How it works" },
  { href: "/candidates", label: "For candidates" },
  { href: "/recruiters", label: "For recruiters" },
  { href: "/demo", label: "Live demo" },
];

export function SiteHeader() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  return (
    <header className="no-print sticky top-0 z-40 border-b bg-background/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-4 sm:px-6">
        <Link href="/" aria-label="Xskill home" className="flex rounded-sm"><Logo /></Link>
        <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
          {SITE_LINKS.map((l) => (
            <Link key={l.href} href={l.href} aria-current={path === l.href ? "page" : undefined}
              className={cn("rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-ink", path === l.href && "text-ink underline decoration-primary decoration-2 underline-offset-8")}>
              <T>{l.label}</T>
            </Link>
          ))}
        </nav>
        <div className="hidden items-center gap-2 lg:flex">
          <LanguageMenu />
          <Button asChild variant="ghost"><Link href="/login"><T>Sign in</T></Link></Button>
          <Button asChild><Link href="/register"><T>Get started</T></Link></Button>
        </div>
        <div className="flex items-center gap-1 lg:hidden">
          <LanguageMenu />
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild><Button variant="ghost" size="icon" aria-label="Open menu"><Menu className="size-5" /></Button></SheetTrigger>
            <SheetContent side="right">
              <SheetHeader><SheetTitle><Logo /></SheetTitle></SheetHeader>
              <nav aria-label="Main" className="flex flex-col px-4">
                {SITE_LINKS.map((l) => <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="border-b py-3.5 text-base font-medium"><T>{l.label}</T></Link>)}
              </nav>
              <div className="mt-auto grid gap-2 p-4">
                <Button asChild variant="outline" size="lg"><Link href="/login" onClick={() => setOpen(false)}><T>Sign in</T></Link></Button>
                <Button asChild size="lg"><Link href="/register" onClick={() => setOpen(false)}><T>Get started</T></Link></Button>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
