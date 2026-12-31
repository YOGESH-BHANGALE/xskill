import { SearchX } from "lucide-react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { PrintButton } from "@/components/cards/print-button";
import { VerificationView } from "@/components/cards/verification-view";
import { Panel } from "@/components/shared/page";
import { Button } from "@/components/ui/button";
import { getActor } from "@/lib/auth/session";
import { AppError } from "@/lib/errors";
import { isUuid } from "@/lib/ids";
import { clientKey, rateLimit } from "@/lib/security/rate-limit";
import { skillNames } from "@/lib/skill-names";
import { userClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { verifyCard } from "@/services/verification/service";
import { openableCards } from "@/services/permissions/service";
import { T } from "@/lib/i18n/text";

export const metadata: Metadata = { title: "Card verification", robots: { index: false, follow: false } };

function Message({ title, body }: { title: string; body: string }) {
  return <div className="flex max-w-lg flex-col items-start gap-4 py-10"><SearchX className="size-9 text-muted-foreground" aria-hidden /><h1 className="text-2xl font-semibold tracking-tight"><T>{title}</T></h1><p className="text-muted-foreground"><T>{body}</T></p><Button asChild variant="outline"><Link href="/verify"><T>Check another card</T></Link></Button></div>;
}

export default async function VerifyCardPage({ params, searchParams }: PageProps<"/verify/[cardId]">) {
  const [{ cardId }, { t }] = await Promise.all([params, searchParams]);
  try {
    await rateLimit("verify", clientKey(await headers()), 60, 60);
  } catch (e) {
    if (e instanceof AppError && e.status === 429) return <Message title="Too many checks" body="Wait a minute, then load this page again." />;
    throw e;
  }
  const actor = await getActor();
  const v = isUuid(cardId) ? await verifyCard({ cardId, token: typeof t === "string" ? t : null, viewerId: actor?.id ?? null }) : null;
  // The same answer for a wrong ID, a revoked link and a card the viewer may not see.
  if (!v) return <Message title="No card is available at this address" body="The link may be incomplete, expired or revoked. Ask the candidate for a new one. This says nothing about the candidate or their skills." />;
  const shared = v.card.viewerHasGrant && v.card.sharedFields.length > 0;
  const recruiter = actor?.roles.includes("recruiter");
  const inWorkspace = actor && recruiter ? (await openableCards(actor, [cardId])).has(cardId) : false;
  return (
    <div className={cn(!recruiter && "mx-auto max-w-3xl")}>
      <div className="no-print mb-4 flex justify-end"><PrintButton /></div>
      <VerificationView v={v} identity={shared ? "Shared with your organisation" : "Hidden"} skillNames={await skillNames(await userClient())}>
        {recruiter && <Panel title="Your organisation"><p className="mb-4 text-sm text-muted-foreground"><T>{shared ? "The candidate shared identity details with you." : "The candidate has not shared identity details with you."}</T></p>{inWorkspace ? <Button asChild className="w-full"><Link href={`/employer/cards/${cardId}`}><T>Open in workspace</T></Link></Button> : <p className="text-sm"><T>To keep this card in your workspace or ask for a name, ask the candidate to give your organisation access.</T></p>}</Panel>}
      </VerificationView>
    </div>
  );
}
