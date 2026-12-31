import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/cards/print-button";
import { SkillRecord } from "@/components/cards/skill-record";
import { Completeness } from "@/components/evidence/completeness";
import { RESULTS, ResultStatus } from "@/components/shared/status";
import { requirePageActor } from "@/lib/auth/session";
import { formatDate, formatDateTime, formatTime } from "@/lib/format";
import { isUuid, orNotFound } from "@/lib/ids";
import { qrDataUrl } from "@/lib/qr";
import { checkVersion } from "@/services/cards/check";
import { getCard, shareUrl } from "@/services/cards/service";
import { getClaim } from "@/services/evidence/queries";
import { listCandidateCases } from "@/services/reviews/service";
import { T } from "@/lib/i18n/text";

export const metadata: Metadata = { title: "Print a skill card" };

export default async function PrintCardPage({ params, searchParams }: PageProps<"/dashboard/cards/[id]/print">) {
  const [{ id }, { v }] = await Promise.all([params, searchParams]);
  const actor = await requirePageActor("candidate");
  if (!isUuid(id)) notFound();
  const card = await orNotFound(getCard(actor, id));
  const row = card.skill_card_versions.find((x) => x.status === "signed" && (v === undefined || String(x.version) === v));
  if (!row) notFound(); // only signed versions can be printed as cards
  const [claim, cases] = await Promise.all([card.claim_id ? getClaim(actor, card.claim_id) : null, listCandidateCases(actor)]);
  const check = await checkVersion(card, row, claim && { outcome: claim.outcome, underReview: cases.some((c) => c.claim_id === claim.id && ["open", "awaiting_context", "appealed"].includes(c.status)) });
  const link = card.card_share_links.find((l) => !l.revoked_at && (!l.expires_at || new Date(l.expires_at) > new Date()));
  const qr = link ? await qrDataUrl(shareUrl(id, link.id)) : null;
  const c = row.content;
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="no-print flex justify-end"><PrintButton /></div>
      <SkillRecord title={c.title} claim={c.claim} evidence={c.evidence} issuer={check.signature?.issuer ?? null} status={<ResultStatus result={check.result} />} verified={check.result === "valid"} version={row.version} issuedAt={row.signed_at} hash={row.payload_hash} identity="Hidden" limitations={c.limitations} synthetic={card.is_demo} headingLevel="h2" />
      <section className="rounded-lg border p-5"><h2 className="mb-4 text-sm font-semibold"><T>Checks</T></h2><Completeness checks={c.checks} /></section>
      <table className="w-full text-left text-sm">
        <caption className="mb-2 text-left font-semibold text-ink"><T>Evidence events</T></caption>
        <thead className="border-b text-muted-foreground"><tr><th className="py-1.5 font-medium"><T>Event ID</T></th><th className="font-medium"><T>Type</T></th><th className="font-medium"><T>Result</T></th><th className="font-medium"><T>Time (UTC)</T></th></tr></thead>
        <tbody>{c.evidence.map((e) => <tr key={e.eventId} className="border-b"><td className="py-1.5 font-mono text-xs">{e.eventId}</td><td><T>{e.type.replaceAll("_", " ")}</T></td><td><T>{e.result ? `${e.testId} ${e.result === "pass" ? "passed" : "failed"}` : "None"}</T></td><td className="font-mono text-xs"><T>{formatDate(e.occurredAt)}</T> {formatTime(e.occurredAt)}</td></tr>)}</tbody>
      </table>
      <section className="flex flex-wrap items-center gap-6 rounded-lg border p-5">
        {/* eslint-disable-next-line @next/next/no-img-element -- a data URL has nothing to optimise */}
        {qr && <img src={qr} alt="QR code that opens the verification page" width={120} height={120} />}
        <div className="min-w-0 flex-1 text-sm"><h2 className="font-semibold"><T>{`${RESULTS[check.result].label} at the time of printing`}</T></h2><p className="mt-1 text-muted-foreground"><T>{`Checked ${formatDateTime(check.checkedAt)}. ${RESULTS[check.result].detail} A printed page can be altered or go out of date. ${qr ? "Scan the code to check the current status." : "Ask the candidate for a link to check the current status."}`}</T></p></div>
      </section>
    </div>
  );
}
