"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { api } from "@/lib/api/client";

/** Opening a notification marks it as read. The page still opens if that fails. */
export function NotificationLink({ id, unread, href, className, children }: { id: string; unread: boolean; href: string; className: string; children: ReactNode }) {
  const router = useRouter();
  const read = () => { if (unread) void api("/api/notifications", { body: { id } }).then(() => router.refresh(), () => undefined); };
  return <Link href={href} className={className} onClick={read}>{children}</Link>;
}
