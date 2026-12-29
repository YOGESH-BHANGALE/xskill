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

export const metadata: Metadata = { title: "Access requests" };
const STATE = { pending: ["info", Hourglass, "Waiting"], approved: ["good", CircleCheck, "Approved"], declined: ["quiet", CircleX, "Declined"] } as const;

export default async function RequestsPage() {
  const actor = await requirePageActor("recruiter");
  await requirePageOrg(actor);
  const list = await listOutgoingRequests(actor);
  const t = translator("en");
  return (
    <>
      <PageHeader title="Access requests" lead="What you asked candidates for, and what they answered. They may share fewer details than you asked for." />
      {list.length === 0 ? <EmptyState icon={KeyRound} title="No requests" action={<Button asChild><Link href="/employer/discover">Discover candidates</Link></Button>}>Open a card to ask for identity details.</EmptyState> : (
        <ul className="divide-y rounded-lg border">
          {list.map((r) => {
            const [tone, icon, label] = STATE[r.status];
            return (
              <li key={r.id} className="flex flex-wrap items-start justify-between gap-4 px-5 py-4">
                <div className="min-w-0 max-w-prose">
                  <p className="font-medium text-ink">{r.fields.map((f) => t(`identity.${f}`)).join(", ")}</p>
                  <p className="mt-0.5 text-sm break-words">{r.message}</p>
                  <p className="mt-1 text-sm text-muted-foreground">Asked {formatDate(r.created_at)}{r.responded_at && `, answered ${formatDate(r.responded_at)}`}</p>
                </div>
                <div className="flex items-center gap-3"><Status tone={tone} icon={icon}>{label}</Status><Button asChild size="sm" variant="outline"><Link href={`/employer/cards/${r.card_id}`}>Open card</Link></Button></div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
