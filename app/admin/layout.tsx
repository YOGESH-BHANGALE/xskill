import type { Metadata } from "next";
import { AppShell } from "@/components/layout/app-shell";
import { requirePageActor } from "@/lib/auth/session";

export const metadata: Metadata = { title: { default: "Administration", template: "%s | Xskill" }, robots: { index: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AppShell actor={await requirePageActor("admin")} role="admin">{children}</AppShell>;
}
