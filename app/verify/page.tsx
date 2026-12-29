import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { VerifyLookup } from "@/components/forms/verify-lookup";
import { T } from "@/lib/i18n/text";

export const metadata: Metadata = { title: "Verify a card", description: "Check the signature and status of an Xskill card." };

export default async function VerifyPage() {
  await connection(); // rendered per request so the script nonce matches
  return (
    <div className="grid gap-12 lg:grid-cols-2">
      <div><h1 className="text-3xl font-semibold tracking-tight"><T>Verify a skill card</T></h1><p className="mt-3 mb-8 max-w-md text-lg text-muted-foreground"><T>Paste the link you were given, or scan the QR code on the card. You do not need an account.</T></p><VerifyLookup /></div>
      <div className="border-t pt-8 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-12">
        <h2 className="font-semibold"><T>What gets checked</T></h2>
        <ul className="mt-3 space-y-3 text-muted-foreground"><li><T>The content is hashed again and compared with the hash stored at signing.</T></li><li><T>The signature is checked with the issuer&apos;s public key.</T></li><li><T>The card is checked for revocation, expiry and open reviews.</T></li></ul>
        <p className="mt-6 text-muted-foreground"><T>You can also do this yourself with the </T><a href="/api/keys" className="font-medium text-primary underline underline-offset-4"><T>public keys</T></a><T>. See </T><Link href="/security" className="font-medium text-primary underline underline-offset-4"><T>how signing works</T></Link>.</p>
      </div>
    </div>
  );
}
