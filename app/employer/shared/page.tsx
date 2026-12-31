import { Inbox } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, PageHeader } from "@/components/shared/page";
import { DemoTag } from "@/components/shared/status";
import { Button } from "@/components/ui/button";
import { requirePageActor } from "@/lib/auth/session";
import { formatDate } from "@/lib/format";
import { translator } from "@/lib/i18n/dictionaries";
import { requirePageOrg } from "@/services/employer";
import { listSharedCards } from "@/services/permissions/service";
import { T } from "@/lib/i18n/text";

export const metadata: Metadata = { title: "Shared with me" };

export default async function SharedPage() {
  const actor = await requirePageActor("recruiter");
  const org = await requirePageOrg(actor);
  const cards = org.status === "suspended" ? [] : await listSharedCards(actor);
  const t = translator("en");
  return (
    <>
      <PageHeader title="Shared with me" lead="Cards that candidates opened for your organisation, and what each one lets you see." />
      {cards.length === 0 ? <EmptyState icon={Inbox} title="Nothing shared yet" action={<Button asChild><Link href="/employer/discover"><T>Find people</T></Link></Button>}><T>When a candidate gives you access, the card appears here. You can find a card and ask.</T></EmptyState> : (
        <ul className="divide-y overflow-hidden rounded-lg border bg-card shadow-soft">
          {cards.map((c) => (
            <li key={c.grant_id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-5">
              <div className="min-w-0 flex-1 basis-64">
                <p className="flex flex-wrap items-center gap-2 font-semibold text-ink"><T>{c.title ?? "Access ended"}</T>{c.title && c.is_demo && <DemoTag />}</p>
                {c.handle && <p className="mt-1 font-mono text-xs text-muted-foreground">{c.handle}</p>}
                {!c.ended_at && <p className="mt-1.5 text-sm"><span className="text-muted-foreground"><T>Identity details</T>: </span><T>{c.identity_fields.length ? c.identity_fields.map((f) => t(`identity.${f}`)).join(", ") : "Not shared"}</T></p>}
                <p className="mt-0.5 text-sm text-muted-foreground"><T>{c.ended_at ? `Ended ${formatDate(c.ended_at)}` : c.expires_at ? `Until ${formatDate(c.expires_at)}` : "No end date"}</T></p>
              </div>
              {c.card_id && <Button asChild><Link href={`/employer/cards/${c.card_id}`} aria-label={`Open card: ${c.title}`}><T>Open card</T></Link></Button>}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
