import { Check, X } from "lucide-react";
import { CopyButton } from "@/components/shared/copy-button";
import type { SignatureCheck } from "@/lib/crypto/signing";
import { T } from "@/lib/i18n/text";

function Hex({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-muted-foreground"><T>{label}</T></dt>
      <dd className="mt-1 flex items-start gap-2"><code className="min-w-0 flex-1 font-mono text-xs leading-5 break-all text-ink">{value}</code><span className="no-print"><CopyButton iconOnly value={value} label={`Copy ${label}`} /></span></dd>
    </div>
  );
}
/** Three separate checks, so a failure shows exactly what went wrong. */
export function SignatureDetails({ check, record }: { check: SignatureCheck; record: { payloadHash: string; signature: string; keyId: string } }) {
  const rows = [
    { ok: check.hashMatches, yes: "Content matches its SHA-256 hash", no: "Content does not match its SHA-256 hash" },
    { ok: check.signatureMatches, yes: "Ed25519 signature matches", no: "Ed25519 signature does not match" },
    { ok: check.keyTrusted, yes: "Signed with a trusted issuer key", no: "The signing key is unknown or revoked" },
  ];
  return (
    <div className="space-y-5 text-sm">
      <ul className="space-y-2">
        {rows.map((r) => <li key={r.yes} className="flex gap-2.5">{r.ok ? <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden /> : <X className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />}<span className={r.ok ? "" : "font-medium text-destructive"}><T>{r.ok ? r.yes : r.no}</T></span></li>)}
      </ul>
      <dl className="space-y-4 border-t pt-4"><Hex label="Payload hash" value={record.payloadHash} /><Hex label="Signature" value={record.signature} /><Hex label="Key ID" value={record.keyId} /></dl>
    </div>
  );
}
