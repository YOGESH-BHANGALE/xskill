import { Inbox } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, PageHeader } from "@/components/shared/page";
import { DemoTag } from "@/components/shared/status";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requirePageActor } from "@/lib/auth/session";
import { formatDate } from "@/lib/format";
import { translator } from "@/lib/i18n/dictionaries";
import { requirePageOrg } from "@/services/employer";
import { listSharedCards } from "@/services/permissions/service";
import { T } from "@/lib/i18n/text";

export const metadata: Metadata = { title: "Shared cards" };

export default async function SharedPage() {
  const actor = await requirePageActor("recruiter");
  const org = await requirePageOrg(actor);
  const cards = org.status === "suspended" ? [] : await listSharedCards(actor);
  const t = translator("en");
  return (
    <>
      <PageHeader title="Shared cards" lead="Cards that candidates shared with your organisation, and what each one lets you see." />
      {cards.length === 0 ? <EmptyState icon={Inbox} title="Nothing shared yet"><T>When a candidate gives you access, the card appears here.</T></EmptyState> : (
        <div className="rounded-lg border">
          <Table>
            <TableHeader><TableRow><TableHead><T>Card</T></TableHead><TableHead><T>Candidate</T></TableHead><TableHead><T>Identity details</T></TableHead><TableHead><T>Access</T></TableHead><TableHead><span className="sr-only"><T>Action</T></span></TableHead></TableRow></TableHeader>
            <TableBody>{cards.map((c) => (
              <TableRow key={c.grant_id}>
                <TableCell className="font-medium text-ink"><T>{c.title ?? "Access ended"}</T>{c.title && c.is_demo && <span className="ml-2 inline-block align-middle"><DemoTag /></span>}</TableCell>
                <TableCell className="font-mono text-xs">{c.handle ?? ""}</TableCell>
                <TableCell><T>{c.ended_at ? "" : c.identity_fields.length ? c.identity_fields.map((f) => t(`identity.${f}`)).join(", ") : "Not shared"}</T></TableCell>
                <TableCell><T>{c.ended_at ? `Ended ${formatDate(c.ended_at)}` : c.expires_at ? `Until ${formatDate(c.expires_at)}` : "No end date"}</T></TableCell>
                <TableCell className="text-right">{c.card_id && <Button asChild size="sm" variant="outline"><Link href={`/employer/cards/${c.card_id}`} aria-label={`Open ${c.title}`}><T>Open</T></Link></Button>}</TableCell>
              </TableRow>
            ))}</TableBody>
          </Table>
        </div>
      )}
    </>
  );
}
