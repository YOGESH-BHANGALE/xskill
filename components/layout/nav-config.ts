import { Bell, Building2, ClipboardList, Columns2, FileCheck2, Fingerprint, FolderOpen, Gauge, Gavel, History, Inbox, KeyRound, LayoutDashboard, ListTree, Plug, ScrollText, Search, Settings, Share2, ShieldCheck, Sparkles, Tags, UserRound, UserSearch, Users, type LucideIcon } from "lucide-react";
import type { MessageKey } from "@/lib/i18n/dictionaries";
import type { Role } from "@/types/domain";

/** `key` entries are translated; `label` entries are English only. */
export type NavItem = { href: string; icon: LucideIcon; exact?: boolean } & ({ key: MessageKey } | { label: string });
export interface NavGroup { title: { key: MessageKey } | { label: string } | null; items: NavItem[]; /** Closed until opened, or until one of its pages is showing. */ folded?: boolean }

export const NAV: Record<Role, NavGroup[]> = {
  candidate: [
    { title: null, items: [
      { href: "/dashboard", key: "nav.overview", icon: LayoutDashboard, exact: true },
      { href: "/dashboard/sessions", key: "nav.sessions", icon: FolderOpen },
      { href: "/dashboard/cards", key: "nav.cards", icon: FileCheck2 },
      { href: "/dashboard/sharing", key: "nav.sharing", icon: Share2 },
    ] },
    { title: { key: "nav.group.more" }, folded: true, items: [
      { href: "/dashboard/skills", key: "nav.skills", icon: Tags },
      { href: "/dashboard/evidence", key: "nav.evidence", icon: ListTree },
      { href: "/dashboard/reviews", key: "nav.reviews", icon: Gavel },
      { href: "/dashboard/privacy", key: "nav.privacy", icon: Fingerprint },
      { href: "/dashboard/notifications", key: "nav.notifications", icon: Bell },
      { href: "/dashboard/profile", key: "nav.profile", icon: UserRound },
      { href: "/dashboard/settings", key: "nav.settings", icon: Settings },
    ] },
  ],
  recruiter: [
    { title: null, items: [
      { href: "/employer", label: "Overview", icon: LayoutDashboard, exact: true },
      { href: "/employer/discover", label: "Find people", icon: Search },
      { href: "/employer/shared", label: "Shared with me", icon: Inbox },
      { href: "/employer/requests", label: "My requests", icon: KeyRound },
    ] },
    { title: { key: "nav.group.more" }, folded: true, items: [
      { href: "/employer/skills", label: "Skill search", icon: Tags },
      { href: "/employer/verified", label: "Verified cards", icon: ShieldCheck },
      { href: "/employer/compare", label: "Compare cards", icon: Columns2 },
      { href: "/employer/history", label: "Verification history", icon: History },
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
