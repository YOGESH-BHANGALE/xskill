import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { AccountMenu, LanguageMenu, MobileNav, NavLinks, NotificationBell } from "@/components/layout/app-nav";
import { LiveRefresh } from "@/components/layout/live-refresh";
import { Logo } from "@/components/shared/logo";
import { DemoTag } from "@/components/shared/status";
import type { Actor } from "@/lib/auth/session";
import { LocaleProvider } from "@/lib/i18n/client";
import { messagesFor } from "@/lib/i18n/server";
import { unreadCount } from "@/services/notifications";
import type { Role } from "@/types/domain";
import { T } from "@/lib/i18n/text";

const BELL: Partial<Record<Role, string>> = { candidate: "/dashboard/notifications", recruiter: "/employer/notifications" };

async function Bell({ actor, href }: { actor: Actor; href: string }) {
  return <NotificationBell href={href} unread={await unreadCount(actor)} />;
}

/** Shared frame for all four signed-in areas. */
export function AppShell({ actor, role, children }: { actor: Actor; role: Role; children: ReactNode }) {
  const locale = actor.locale;
  const bell = BELL[role];
  return (
    <LocaleProvider locale={locale} messages={messagesFor(locale)}>
      <LiveRefresh />
      <div className="flex min-h-dvh bg-surface" lang={locale}>
        <a href="#main" className="sr-only z-50 bg-white px-4 py-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2"><T>Skip to content</T></a>
        <aside className="no-print sticky top-0 hidden h-dvh w-60 shrink-0 flex-col overflow-y-auto border-r bg-background px-3 py-5 lg:flex">
          <Link href="/" className="mb-7 rounded-sm px-3" aria-label="Xskill home"><Logo /></Link>
          <NavLinks role={role} />
        </aside>
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="no-print sticky top-0 z-30 flex h-14 items-center gap-1 border-b bg-background px-3 sm:px-6">
            <MobileNav role={role} />
            {actor.isDemo && <DemoTag />}
            <div className="ml-auto flex items-center gap-1">
              <LanguageMenu />
              {bell && <Suspense fallback={<NotificationBell href={bell} unread={0} />}><Bell actor={actor} href={bell} /></Suspense>}
              <AccountMenu handle={actor.handle} email={actor.email} roles={actor.roles} current={role} />
            </div>
          </header>
          <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 lg:px-8"><div className="page-enter">{children}</div></main>
        </div>
      </div>
    </LocaleProvider>
  );
}
