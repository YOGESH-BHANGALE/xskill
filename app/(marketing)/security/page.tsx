import { ClipboardCheck, Database, FileSignature, Fingerprint, History, KeyRound, Link2Off, Split, Trash2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ClosingCta, PageHero, PointList, Section } from "@/components/marketing/blocks";
import { T } from "@/lib/i18n/text";

export const metadata: Metadata = { title: "Security and privacy", description: "How Xskill limits what it collects, separates identity, and makes records tamper-evident." };

const KEPT = [
  ["Test run", "Test ID, pass or fail, duration", "Output, stack traces"],
  ["Code edit", "Lines added and removed, source or test", "The code, file names, paths"],
  ["Error", "Error code", "Message text, customer data"],
  ["Command", "Kind of command, exit code", "Arguments, environment"],
  ["Commit", "Number of files", "Message, author"],
] as const;

export default function SecurityPage() {
  return (
    <>
      <PageHero title="Built so that trust is not required" lead="You should not have to take our word for what is stored, who can see it, or whether a record was changed." />
      <Section title="What is collected" lead="Collection starts only after consent, and works from a fixed list. Anything not on the list is dropped before storage.">
        <div className="overflow-x-auto rounded-lg border bg-card" tabIndex={0} role="region" aria-label="Table, scrollable">
          <table className="w-full min-w-[560px] text-left">
            <thead className="border-b bg-surface text-sm text-muted-foreground"><tr><th className="px-5 py-3 font-medium"><T>Event</T></th><th className="px-5 py-3 font-medium"><T>Stored</T></th><th className="px-5 py-3 font-medium"><T>Never stored</T></th></tr></thead>
            <tbody className="divide-y">{KEPT.map(([a, b, c]) => <tr key={a}><th scope="row" className="px-5 py-3.5 font-medium text-ink"><T>{a}</T></th><td className="px-5 py-3.5"><T>{b}</T></td><td className="px-5 py-3.5 text-muted-foreground"><T>{c}</T></td></tr>)}</tbody>
          </table>
        </div>
      </Section>
      <Section tone="soft" title="How it is protected">
        <PointList items={[
          { icon: ClipboardCheck, title: "Consent-based collection", body: "The consent answer is stored with its purpose, event types and the version of the notice shown. The database refuses events outside it." },
          { icon: Split, title: "Separated identity", body: "Names and contact details live in one restricted table. Cards use a random reference that differs from card to card." },
          { icon: Database, title: "Row Level Security", body: "PostgreSQL checks each row against the signed-in user. Signed-in users can read their own data and cannot write to any table directly." },
          { icon: KeyRound, title: "Employer permissions", body: "One database function can return identity fields. It checks the employer, the card, the fields and the expiry, and logs the view." },
          { icon: FileSignature, title: "Signed records", body: "Cards are canonicalised (RFC 8785), hashed with SHA-256 and signed with Ed25519. The private key stays on the server." },
          { icon: Fingerprint, title: "Tamper-evident", body: <><T>Signed versions cannot be updated or deleted. If someone bypassed that, the signature check would fail. </T><Link href="/demo#tamper" className="font-medium text-primary underline underline-offset-4"><T>Try it</T></Link>.</> },
          { icon: History, title: "Audit history", body: "Consent, signing, sharing, identity views, reviews and role changes are written to a log that cannot be edited." },
          { icon: Link2Off, title: "Revocable sharing", body: "Links hold a random token, can expire, and can be revoked one by one. Employer access ends as soon as you end it." },
        ]} />
      </Section>
      <Section title="Retention and deletion" lead="You do not need to ask us.">
        <PointList items={[
          { icon: Trash2, title: "Delete a session", body: "Its events, claims and unsigned drafts are removed at once. A card you already signed stays valid until you revoke it, because it holds only event references." },
          { icon: Trash2, title: "Delete your account", body: "Identity, sessions and evidence are erased. Signed cards are revoked and detached from you, so an old link shows as revoked and says nothing about who held it." },
        ]} />
      </Section>
      <Section tone="soft" title="What a signature cannot do">
        <p className="max-w-2xl text-lg text-muted-foreground"><T>A valid signature proves that the record has not been altered since signing. It does not independently prove authorship, honesty or the truth of every underlying event. Cards carry their own limitations for that reason.</T></p>
      </Section>
      <ClosingCta title="Check a signature yourself" body="Public keys are published, so verification does not depend on this website." primary={{ href: "/verify", label: "Verify a card" }} secondary={{ href: "/demo", label: "Live demo" }} />
    </>
  );
}
