import type { Metadata } from "next";
import { Ban, PenLine, Printer } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ApprovalActions } from "@/components/cards/approval-actions";
import { EvidenceGraph } from "@/components/cards/evidence-graph";
import { ListingSwitch } from "@/components/cards/listing-switch";
import { ShareLinkForm } from "@/components/cards/share-link-form";
import { ShareLinkItem } from "@/components/cards/share-link-item";
import { SignatureDetails } from "@/components/cards/signature-details";
import { SkillRecord } from "@/components/cards/skill-record";
import { Completeness } from "@/components/evidence/completeness";
import { SummaryText } from "@/components/evidence/summary-text";
import { NoteDialog } from "@/components/forms/note-dialog";
import { Journey } from "@/components/shared/journey";
import { More } from "@/components/shared/more";
import { PageHeader, Panel } from "@/components/shared/page";
import { CardStatus, OutcomeStatus, RESULTS, ResultStatus } from "@/components/shared/status";
import { Button } from "@/components/ui/button";
import { requirePageActor } from "@/lib/auth/session";
import { formatDate, formatDateTime } from "@/lib/format";
import { translator } from "@/lib/i18n/dictionaries";
import { isUuid, orNotFound } from "@/lib/ids";
import { qrDataUrl } from "@/lib/qr";
import { cn } from "@/lib/utils";
import { checkVersion } from "@/services/cards/check";
import { getCard, shareUrl } from "@/services/cards/service";
import { getClaim, listSkillCatalogue } from "@/services/evidence/queries";
import { listCandidateCases } from "@/services/reviews/service";
import { messagesFor } from "@/lib/i18n/server";
import { translate } from "@/lib/i18n/translate";
import { T } from "@/lib/i18n/text";

export const metadata: Metadata = { title: "Skill card" };

export default async function CardPage({ params, searchParams }: PageProps<"/dashboard/cards/[id]">) {
  const [{ id }, { v }] = await Promise.all([params, searchParams]);
  const actor = await requirePageActor("candidate");
  const t = translator(actor.locale);
  if (!isUuid(id)) notFound();
  const card = await orNotFound(getCard(actor, id));
  const versions = card.skill_card_versions;
  const row = versions.find((x) => String(x.version) === v) ?? versions[0];
  if (!row) notFound();
  const tr = (text: string) => translate(messagesFor(actor.locale), text);
  const now = new Date();
  const live = card.card_share_links.filter((l) => !l.revoked_at && (!l.expires_at || new Date(l.expires_at) > now));
  const [claim, cases, catalogue, links] = await Promise.all([
    card.claim_id ? getClaim(actor, card.claim_id) : null,
    listCandidateCases(actor),
    listSkillCatalogue(actor.db),
    Promise.all(live.map(async (l) => { const url = shareUrl(id, l.id); return { ...l, url, qr: await qrDataUrl(url) }; })),
  ]);
  const review = cases.find((c) => c.claim_id === card.claim_id && ["open", "awaiting_context", "appealed"].includes(c.status));
  const check = await checkVersion(card, row, claim && { outcome: claim.outcome, underReview: !!review });
  const content = row.content;
  const signed = row.status === "signed";
  const revoked = card.status === "revoked";
  const active = !revoked && (row.status === "draft" || row.status === "approved") && row.version === versions[0]!.version;
  const skillName = (slug: string) => catalogue.find((s) => s.slug === slug)?.name ?? slug;

  return (
    <>
      <PageHeader back={{ href: "/dashboard/cards", label: t("cards.title") }} title={card.title}
        actions={signed && <Button asChild variant="outline"><Link href={`/dashboard/cards/${id}/print?v=${row.version}`}><Printer aria-hidden /><T>Print view</T></Link></Button>} />
      <Journey current={signed ? (links.length > 0 ? 3 : 2) : 1} className="mb-8 max-w-xl" />
      <div className="space-y-6">
        {active && (
          <section aria-label="Your approval" className="rounded-lg border border-cyan/30 bg-cyan-soft p-5 sm:p-6">
            <h2 className="text-xl font-semibold tracking-tight"><T>{row.status === "draft" ? "Read your card. Is it right?" : "Approved. Now sign it"}</T></h2>
            <p className="mt-1 mb-4 text-sm text-foreground">
              <T>{content.outcome !== "supported" ? "The claim is not supported by its evidence yet, so this draft cannot be approved." : row.status === "draft" ? "If everything below is correct, approve and sign it. After signing, this version can never be changed." : "Signing fixes every field shown here. A later correction becomes a new version."}</T>
              <T>{row.version > 1 && row.change_note && ` Reason for this version: ${row.change_note}`}</T>
            </p>
            <div className="flex flex-wrap items-center gap-3"><ApprovalActions cardId={id} version={row.version} status={row.status as "draft" | "approved"} canApprove={content.outcome === "supported"} />{content.outcome !== "supported" && claim && <Button asChild variant="outline"><Link href={`/dashboard/sessions/${claim.session_id}`}><T>See what is missing</T></Link></Button>}</div>
          </section>
        )}
        {card.status === "signed" && (
          <section aria-label="Share your card" className="rounded-lg border border-cyan/30 bg-cyan-soft p-5 sm:p-6">
            <h2 className="text-xl font-semibold tracking-tight"><T>Share your card</T></h2>
            <p className="mt-1 mb-5"><T>Make a link and send it to anyone. They see the card, not your name.</T></p>
            <ShareLinkForm key={links.length} cardId={id} initialLabel={tr(`Link ${links.length + 1}`)} />
            {links.length > 0 && <ul className="mt-6 divide-y border-t pt-5">{links.map((l) => <ShareLinkItem key={l.id} id={l.id} label={l.label} url={l.url} qr={l.qr} detail={l.expires_at ? `Works until ${formatDate(l.expires_at, actor.locale)}` : "No end date"} />)}</ul>}
          </section>
        )}
        <SkillRecord
          title={content.title} claim={content.claim} evidence={content.evidence} issuer={check.signature?.issuer ?? null} verified={check.result === "valid"}
          status={signed ? <ResultStatus result={check.result} /> : <CardStatus status={row.status} t={t} />} version={row.version} issuedAt={row.signed_at} hash={row.payload_hash}
          identity="Hidden" limitations={content.limitations} synthetic={card.is_demo} summary={<SummaryText en={content.summary.en} mr={content.summary.mr} />}
        />
        {signed && check.result !== "valid" && <p className="rounded-md bg-surface px-4 py-3 text-sm"><T>{RESULTS[check.result].detail}</T></p>}
        {revoked && <Panel title="Revoked"><p className="text-sm text-muted-foreground"><T>{card.revoked_at && formatDateTime(card.revoked_at, actor.locale)}</T>{card.revoked_reason && `. ${card.revoked_reason}`}</p></Panel>}
        {card.status !== "signed" && links.length > 0 && <Panel title="Share links"><ul className="divide-y">{links.map((l) => <ShareLinkItem key={l.id} id={l.id} label={l.label} url={l.url} qr={l.qr} detail={revoked ? "Shows the card as revoked" : "Shows the card as not verified"} />)}</ul></Panel>}
        {card.status === "signed" && (
          <Panel title="Employers on Xskill">
            <ListingSwitch cardId={id} listed={card.is_listed} />
            <Button asChild variant="outline" className="mt-5"><Link href={`/dashboard/sharing?card=${id}`}><T>Give one employer access</T></Link></Button>
          </Panel>
        )}
        <div className="space-y-3">
          <More title="How this skill was checked" hint="The path from skill to evidence, and each rule.">
            <div className="mb-6 flex justify-end"><OutcomeStatus outcome={content.outcome} t={t} /></div>
            <EvidenceGraph skills={content.skillSlugs.map(skillName)} title={content.title} evidence={content.evidence} signed={signed && check.signature?.valid ? { version: row.version, hash: row.payload_hash! } : null} />
            <h3 className="mt-7 mb-3 text-sm font-semibold">{t("claim.why")}</h3>
            <Completeness checks={claim && !signed ? claim.checks : content.checks} />{content.humanReviewed && <p className="mt-4 text-sm text-muted-foreground"><T>A reviewer has assessed this claim.</T></p>}
          </More>
          {signed && check.signature && <More title="Signature" hint={`Checked ${formatDateTime(check.checkedAt)}`}><SignatureDetails check={check.signature} record={{ payloadHash: row.payload_hash!, signature: row.signature!, keyId: row.key_id! }} /></More>}
          <More title="Versions" open={versions.length > 1}>
          <ol className="space-y-2">
            {versions.map((x) => (
              <li key={x.id}>
                <Link href={`/dashboard/cards/${id}?v=${x.version}`} aria-current={x.id === row.id ? "page" : undefined} className={cn("flex items-center justify-between gap-3 rounded-md border px-3 py-2.5 text-sm hover:bg-surface", x.id === row.id && "border-ink")}>
                  <span><span className="block font-medium text-ink"><T>{`Version ${x.version}`}</T></span><span className="block text-muted-foreground"><T>{formatDate(x.signed_at ?? x.created_at, actor.locale)}</T></span></span><CardStatus status={x.status} t={t} />
                </Link>
              </li>
            ))}
          </ol>
          </More>
          {!revoked && (
            <More title="Change or withdraw" hint="Ask for a correction, or cancel the card.">
            <div className="space-y-3">
              {review ? <p className="text-sm text-muted-foreground"><T>This claim is under review. </T><Link href={`/dashboard/reviews/${review.id}`} className="font-medium text-primary underline-offset-4 hover:underline"><T>Open the case</T></Link></p>
                : card.claim_id && <NoteDialog trigger={<Button variant="outline" className="w-full"><PenLine aria-hidden /><T>Request a correction</T></Button>} title="What should be corrected?" description="A reviewer compares your note with the evidence. An accepted correction becomes a new version for you to approve." label="Your note" field="note" path={`/api/cards/${id}/correction`} confirm="Send to a reviewer" success="Correction requested" min={10} max={600} />}
              {card.status === "signed" && <NoteDialog trigger={<Button variant="destructive" className="w-full"><Ban aria-hidden /><T>Revoke card</T></Button>} title="Revoke this card?" description="Every link and employer will see it as revoked. This cannot be undone. The signed record itself is kept." label="Reason, only visible to you" field="reason" path={`/api/cards/${id}/revoke`} confirm="Revoke card" success="Card revoked" max={300} destructive />}
            </div>
            </More>
          )}
        </div>
      </div>
    </>
  );
}
