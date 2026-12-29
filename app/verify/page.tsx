import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { VerifyLookup } from "@/components/forms/verify-lookup";

export const metadata: Metadata = { title: "Verify a card", description: "Check the signature and status of an Xskill card." };

export default async function VerifyPage() {
  await connection(); // rendered per request so the script nonce matches
  return (
    <div className="grid gap-12 lg:grid-cols-2">
      <div><h1 className="text-3xl font-semibold tracking-tight">Verify a skill card</h1><p className="mt-3 mb-8 max-w-md text-lg text-muted-foreground">Paste the link you were given, or scan the QR code on the card. You do not need an account.</p><VerifyLookup /></div>
      <div className="border-t pt-8 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-12">
        <h2 className="font-semibold">What gets checked</h2>
        <ul className="mt-3 space-y-3 text-muted-foreground"><li>The content is hashed again and compared with the hash stored at signing.</li><li>The signature is checked with the issuer&apos;s public key.</li><li>The card is checked for revocation, expiry and open reviews.</li></ul>
        <p className="mt-6 text-muted-foreground">You can also do this yourself with the <a href="/api/keys" className="font-medium text-primary underline underline-offset-4">public keys</a>. See <Link href="/security" className="font-medium text-primary underline underline-offset-4">how signing works</Link>.</p>
      </div>
    </div>
  );
}
