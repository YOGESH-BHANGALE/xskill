import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { VerifyLookup } from "@/components/forms/verify-lookup";
import { More } from "@/components/shared/more";
import { T } from "@/lib/i18n/text";

export const metadata: Metadata = { title: "Verify a card", description: "Check the signature and status of an Xskill card." };

export default async function VerifyPage() {
  await connection(); // rendered per request so the script nonce matches
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-4xl font-semibold tracking-tight"><T>Check a skill card</T></h1>
      <p className="mt-3 text-lg text-muted-foreground"><T>Paste the link you were given, or scan the QR code on the card. You do not need an account.</T></p>
      <div className="mt-8 rounded-xl border bg-card p-6 shadow-record sm:p-8"><VerifyLookup /></div>
      <More title="What gets checked" className="mt-6">
        <ul className="list-disc space-y-3 pl-5 text-muted-foreground"><li><T>The content is hashed again and compared with the hash stored at signing.</T></li><li><T>The signature is checked with the issuer&apos;s public key.</T></li><li><T>The card is checked for revocation, expiry and open reviews.</T></li></ul>
        <p className="mt-5 text-muted-foreground"><T>You can also do this yourself with the </T><a href="/api/keys" className="font-medium text-primary underline underline-offset-4"><T>public keys</T></a><T>. See </T><Link href="/security" className="font-medium text-primary underline underline-offset-4"><T>how signing works</T></Link>.</p>
      </More>
    </div>
  );
}
