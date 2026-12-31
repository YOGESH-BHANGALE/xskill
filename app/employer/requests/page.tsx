import { CircleCheck, CircleX, Hourglass, KeyRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, PageHeader } from "@/components/shared/page";
import { Status } from "@/components/shared/status";
import { Button } from "@/components/ui/button";
import { requirePageActor } from "@/lib/auth/session";
import { formatDate } from "@/lib/format";
import { translator } from "@/lib/i18n/dictionaries";
import { requirePageOrg } from "@/services/employer";
import { listOutgoingRequests } from "@/services/permissions/service";
import { T } from "@/lib/i18n/text";

export const metadata: Metadata = { title: "My requests" };
const STATE = { pending: ["info", Hourglass, "Waiting"], approved: ["good", CircleCheck, "Approved"], declined: ["quiet", CircleX, "Declined"] } as const;
const CLOSED = ["quiet", CircleX, "Closed"] as const;

export default async function RequestsPage() {
  const actor = await requirePageActor("recruiter");
  await requirePageOrg(actor);
  const list = await listOutgoingRequests(actor);
  const t = translator("en");
  return (
    <>
      <PageHeader title="My requests" lead="What you asked candidates to share, and what they answered. They may share less than you asked for." />
      {list.length === 0 ? <EmptyState icon={KeyRound} title="No requests yet" action={<Button asChild><Link href="/employer/discover"><T>Find people</T></Link></Button>}><T>Found a card you like? Open it and ask for the name or email.</T></EmptyState> : (
        <ul className="divide-y overflow-hidden rounded-lg border bg-card">
          {list.map((r) => {
            const [tone, icon, label] = r.status === "pending" && !r.title ? CLOSED : STATE[r.status];
            return (
              <li key={r.id} className="flex flex-wrap items-start justify-between gap-4 px-5 py-4">
                <div className="min-w-0 max-w-prose">
                  <p className="font-medium text-ink"><T>{r.title ?? "Card no longer available to you"}</T></p>
                  <p className="mt-0.5 text-sm"><T>{r.fields.map((f) => t(`identity.${f}`)).join(", ")}</T></p>
                  <p className="mt-0.5 text-sm break-words">{r.message}</p>
                  <p className="mt-1 text-sm text-muted-foreground"><T>{`Asked ${formatDate(r.created_at)}${r.responded_at ? `, answered ${formatDate(r.responded_at)}` : ""}`}</T></p>
                </div>
                <div className="flex items-center gap-3"><Status tone={tone} icon={icon}><T>{label}</T></Status>{r.title && <Button asChild size="sm" variant="outline"><Link href={`/employer/cards/${r.card_id}`} aria-label={`Open card: ${r.title}`}><T>Open card</T></Link></Button>}</div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
