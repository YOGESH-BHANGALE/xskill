import type { Metadata } from "next";
import { NotificationsPage } from "@/components/dashboard/notifications-page";
import { requirePageActor } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Notifications" };

export default async function Page() {
  return <NotificationsPage actor={await requirePageActor("candidate")} translated />;
}
