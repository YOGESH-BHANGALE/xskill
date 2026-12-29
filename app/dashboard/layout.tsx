import type { Metadata } from "next";
import { AppShell } from "@/components/layout/app-shell";
import { requirePageActor } from "@/lib/auth/session";

export const metadata: Metadata = { title: { default: "Dashboard", template: "%s | Xskill" }, robots: { index: false } };

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  return <AppShell actor={await requirePageActor("candidate")} role="candidate">{children}</AppShell>;
}
