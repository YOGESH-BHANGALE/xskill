import { Bell, Building2, ClipboardList, Columns2, FileCheck2, Fingerprint, FolderClock, Gauge, Gavel, History, Inbox, KeyRound, LayoutDashboard, ListTree, Plug, ScrollText, Search, Settings, Share2, ShieldCheck, Sparkles, Tags, UserRound, UserSearch, Users, type LucideIcon } from "lucide-react";
import type { MessageKey } from "@/lib/i18n/dictionaries";
import type { Role } from "@/types/domain";

/** `key` entries are translated; `label` entries are English only. */
export type NavItem = { href: string; icon: LucideIcon; exact?: boolean } & ({ key: MessageKey } | { label: string });
export interface NavGroup { title: { key: MessageKey } | { label: string } | null; items: NavItem[] }

export const NAV: Record<Role, NavGroup[]> = {
  candidate: [
    { title: { key: "nav.group.work" }, items: [
      { href: "/dashboard", key: "nav.overview", icon: LayoutDashboard, exact: true },
      { href: "/dashboard/sessions", key: "nav.sessions", icon: FolderClock },
      { href: "/dashboard/evidence", key: "nav.evidence", icon: ListTree },
      { href: "/dashboard/skills", key: "nav.skills", icon: Tags },
      { href: "/dashboard/cards", key: "nav.cards", icon: FileCheck2 },
    ] },
    { title: { key: "nav.group.control" }, items: [
      { href: "/dashboard/sharing", key: "nav.sharing", icon: Share2 },
      { href: "/dashboard/reviews", key: "nav.reviews", icon: Gavel },
      { href: "/dashboard/privacy", key: "nav.privacy", icon: Fingerprint },
    ] },
    { title: { key: "nav.group.account" }, items: [
      { href: "/dashboard/notifications", key: "nav.notifications", icon: Bell },
      { href: "/dashboard/profile", key: "nav.profile", icon: UserRound },
      { href: "/dashboard/settings", key: "nav.settings", icon: Settings },
    ] },
  ],
  recruiter: [
    { title: { label: "Find" }, items: [
      { href: "/employer", label: "Overview", icon: LayoutDashboard, exact: true },
      { href: "/employer/discover", label: "Discover candidates", icon: Users },
      { href: "/employer/skills", label: "Skill search", icon: Search },
      { href: "/employer/verified", label: "Verified cards", icon: ShieldCheck },
      { href: "/employer/compare", label: "Compare cards", icon: Columns2 },
    ] },
    { title: { label: "Access" }, items: [
      { href: "/employer/shared", label: "Shared cards", icon: Inbox },
      { href: "/employer/requests", label: "Access requests", icon: KeyRound },
      { href: "/employer/history", label: "Verification history", icon: History },
    ] },
    { title: { label: "Account" }, items: [
      { href: "/employer/notifications", label: "Notifications", icon: Bell },
      { href: "/employer/organisation", label: "Organisation profile", icon: Building2 },
      { href: "/employer/settings", label: "Settings", icon: Settings },
    ] },
  ],
  reviewer: [
    { title: { label: "Review" }, items: [
      { href: "/reviewer", label: "Pending cases", icon: ClipboardList, exact: true },
      { href: "/reviewer/appeals", label: "Appeal queue", icon: Gavel },
      { href: "/reviewer/history", label: "Review history", icon: History },
    ] },
    { title: { label: "Account" }, items: [{ href: "/reviewer/settings", label: "Settings", icon: Settings }] },
  ],
  admin: [
    { title: { label: "Overview" }, items: [
      { href: "/admin", label: "Overview", icon: Gauge, exact: true },
      { href: "/admin/verifications", label: "Verification statistics", icon: ShieldCheck },
      { href: "/admin/reviews", label: "Review analytics", icon: Gavel },
      { href: "/admin/audit", label: "Audit log", icon: ScrollText },
    ] },
    { title: { label: "People" }, items: [
      { href: "/admin/users", label: "Users and roles", icon: Users },
      { href: "/admin/reviewers", label: "Reviewers", icon: UserSearch },
      { href: "/admin/organisations", label: "Organisations", icon: Building2 },
    ] },
    { title: { label: "Platform" }, items: [
      { href: "/admin/categories", label: "Skill categories", icon: Tags },
      { href: "/admin/sources", label: "Session sources", icon: Plug },
      { href: "/admin/ai", label: "AI providers", icon: Sparkles },
      { href: "/admin/keys", label: "Signing keys", icon: KeyRound },
      { href: "/admin/settings", label: "System settings", icon: Settings },
    ] },
  ],
};
export const AREAS: Record<Role, { href: string; label: string }> = {
  candidate: { href: "/dashboard", label: "Candidate" },
  recruiter: { href: "/employer", label: "Employer" },
  reviewer: { href: "/reviewer", label: "Reviewer" },
  admin: { href: "/admin", label: "Administration" },
};
