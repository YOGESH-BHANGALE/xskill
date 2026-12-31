import { NotificationLink } from "@/components/dashboard/notification-link";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { NotificationRow } from "@/services/notifications";
import { T } from "@/lib/i18n/text";

export function NotificationList({ items, compact, empty }: { items: NotificationRow[]; compact?: boolean; empty: string }) {
  if (items.length === 0) return <p className="px-5 py-8 text-sm text-muted-foreground"><T>{empty}</T></p>;
  return (
    <ul className="divide-y">
      {items.map((n) => {
        const body = (
          <>
            <span aria-hidden className={cn("mt-2 size-2 shrink-0 rounded-full", n.read_at ? "bg-transparent" : "bg-primary")} />
            <span className="min-w-0 flex-1 basis-4/5 sm:basis-0"><span className="block font-medium text-ink"><T>{n.title}</T>{!n.read_at && <span className="sr-only"><T> (unread)</T></span>}</span>{n.body && <span className="block text-sm text-muted-foreground"><T>{n.body}</T></span>}</span>
            <time dateTime={n.created_at} className="shrink-0 pl-5 text-sm text-muted-foreground sm:pl-0"><T>{formatDateTime(n.created_at)}</T></time>
          </>
        );
        const cls = cn("flex flex-wrap gap-x-3 gap-y-1 px-5 sm:flex-nowrap", compact ? "py-3" : "py-4");
        return <li key={n.id}>{n.link ? <NotificationLink id={n.id} unread={!n.read_at} href={n.link} className={cn(cls, "transition-colors hover:bg-surface")}>{body}</NotificationLink> : <div className={cls}><T>{body}</T></div>}</li>;
      })}
    </ul>
  );
}
