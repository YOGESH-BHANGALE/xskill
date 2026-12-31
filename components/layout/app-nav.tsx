"use client";

import { Bell, Check, ChevronDown, Languages, LogOut, Menu, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { AREAS, NAV, type NavItem } from "@/components/layout/nav-config";
import { Logo } from "@/components/shared/logo";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { setLocale, signOut } from "@/lib/auth/actions";
import { useTranslator } from "@/lib/i18n/client";
import type { MessageKey } from "@/lib/i18n/dictionaries";
import { cn } from "@/lib/utils";
import type { Role } from "@/types/domain";
import { T } from "@/lib/i18n/text";

function useText() {
  const { t } = useTranslator();
  return (x: { key: MessageKey } | { label: string }) => ("key" in x ? t(x.key) : x.label);
}

export function NavLinks({ role, onNavigate }: { role: Role; onNavigate?: () => void }) {
  const path = usePathname();
  const text = useText();
  const isActive = (item: NavItem) => (item.exact ? path === item.href : path === item.href || path.startsWith(`${item.href}/`));
  return (
    <nav aria-label={AREAS[role].label} className="space-y-5">
      {NAV[role].map((g, i) => {
        const list = (
          <ul className="space-y-1">
            {g.items.map((item) => {
              const active = isActive(item);
              return (
                <li key={item.href}>
                  <Link href={item.href} onClick={onNavigate} aria-current={active ? "page" : undefined}
                    className={cn("flex items-center gap-3 rounded-md px-3 text-muted-foreground transition-colors hover:bg-surface hover:text-ink focus-visible:outline-2 focus-visible:outline-primary", g.title ? "py-2 text-sm" : "py-2.5 text-[0.95rem] font-medium", active && "bg-primary-soft font-semibold text-primary hover:bg-primary-soft hover:text-primary")}>
                    <item.icon className={cn("shrink-0", g.title ? "size-4" : "size-5")} aria-hidden />
                    <T>{text(item)}</T>
                  </Link>
                </li>
              );
            })}
          </ul>
        );
        if (g.folded && g.title) return (
          <details key={i} open={g.items.some(isActive)} className="group/nav border-t pt-3">
            <summary className="flex cursor-pointer list-none items-center justify-between rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-surface hover:text-ink focus-visible:outline-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden"><T>{text(g.title)}</T><ChevronDown className="size-4 transition-transform group-open/nav:rotate-180" aria-hidden /></summary>
            <div className="mt-1">{list}</div>
          </details>
        );
        return <div key={i}>{g.title && <p className="mb-1.5 px-3 text-xs text-muted-foreground"><T>{text(g.title)}</T></p>}{list}</div>;
      })}
    </nav>
  );
}

export function MobileNav({ role }: { role: Role }) {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild><Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open menu"><Menu className="size-5" /></Button></SheetTrigger>
      <SheetContent side="left" className="overflow-y-auto">
        <SheetHeader><SheetTitle><Logo /></SheetTitle></SheetHeader>
        <div className="px-3 pb-8"><NavLinks role={role} onNavigate={() => setOpen(false)} /></div>
      </SheetContent>
    </Sheet>
  );
}

export function LanguageMenu({ className }: { className?: string }) {
  const { locale, t } = useTranslator();
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" disabled={pending} className={className} aria-label={`${t("common.language")}: ${locale === "mr" ? "मराठी" : "English"}`}><Languages aria-hidden /><span lang={locale}>{locale === "mr" ? "मराठी" : "English"}</span></Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {([["en", "English"], ["mr", "मराठी"]] as const).map(([value, label]) => (
          <DropdownMenuItem key={value} lang={value} onSelect={() => start(async () => { await setLocale(value); router.refresh(); })}>
            {label}{locale === value && <Check className="ml-auto" aria-hidden />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function AccountMenu({ handle, email, roles, current }: { handle: string; email: string; roles: Role[]; current: Role }) {
  const { t } = useTranslator();
  const others = roles.filter((r) => r !== current);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild><Button variant="ghost" aria-label={`Account ${handle}`}><UserRound aria-hidden /><span className="hidden font-mono text-xs sm:inline">{handle}</span></Button></DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="font-normal"><span className="block text-sm break-all">{email}</span><span className="block text-xs text-muted-foreground"><T>{AREAS[current].label}</T></span></DropdownMenuLabel>
        {others.length > 0 && <DropdownMenuSeparator />}
        {others.map((r) => <DropdownMenuItem key={r} asChild><Link href={AREAS[r].href}><T>{`Switch to ${AREAS[r].label.toLowerCase()} area`}</T></Link></DropdownMenuItem>)}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void signOut()}><LogOut aria-hidden />{t("common.signOut")}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function NotificationBell({ href, unread }: { href: string; unread: number }) {
  const router = useRouter();
  // Coming back to the tab picks up new notifications without constant polling.
  useEffect(() => {
    let last = Date.now();
    const onFocus = () => {
      if (Date.now() - last < 30_000) return;
      last = Date.now();
      router.refresh();
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [router]);
  return (
    <Button asChild variant="ghost" size="icon" className="relative">
      <Link href={href} aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}>
        <Bell aria-hidden />
        {unread > 0 && <span aria-hidden className="absolute top-1 right-1 grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] leading-none font-semibold text-white">{unread > 9 ? "9+" : unread}</span>}
      </Link>
    </Button>
  );
}
