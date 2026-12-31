import { Bell } from "lucide-react";
import { ActionButton } from "@/components/dashboard/action-button";
import { NotificationList } from "@/components/dashboard/notification-list";
import { EmptyState, PageHeader } from "@/components/shared/page";
import type { Actor } from "@/lib/auth/session";
import { translator } from "@/lib/i18n/dictionaries";
import { listNotifications } from "@/services/notifications";
import { T } from "@/lib/i18n/text";

export async function NotificationsPage({ actor, translated }: { actor: Actor; translated: boolean }) {
  const t = translator(translated ? actor.locale : "en");
  const items = await listNotifications(actor);
  return (
    <>
      <PageHeader title={t("nav.notifications")} actions={items.some((n) => !n.read_at) && <ActionButton variant="outline" path="/api/notifications" body={{ id: null }} success="Marked as read"><T>Mark all as read</T></ActionButton>} />
      {items.length ? <div className="rounded-lg border bg-card"><NotificationList items={items} empty="" /></div> : <EmptyState icon={Bell} title="Nothing new"><T>Decisions, requests and signed cards appear here.</T></EmptyState>}
    </>
  );
}
