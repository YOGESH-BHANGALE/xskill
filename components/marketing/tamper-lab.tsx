"use client";

import { Check, LoaderCircle, RotateCcw, X } from "lucide-react";
import { useEffect, useState } from "react";
import { SkillRecord } from "@/components/cards/skill-record";
import { ResultStatus, Status } from "@/components/shared/status";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api, ApiError } from "@/lib/api/client";
import type { SignatureCheck, SignedRecord } from "@/lib/crypto/signing";
import type { CardPayload } from "@/types/domain";
import { T } from "@/lib/i18n/text";

type Edit = "result" | "limits" | "review";
const EDITS: { id: Edit; label: string; path: string }[] = [
  { id: "result", label: "Turn the failed test into a pass", path: "evidence[].result" },
  { id: "limits", label: "Delete the limitations", path: "limitations" },
  { id: "review", label: "Claim that a person reviewed it", path: "humanReviewed" },
];

export function TamperLab({ record }: { record: SignedRecord }) {
  const original = record.payload as unknown as CardPayload;
  const [claim, setClaim] = useState(original.claim);
  const [edits, setEdits] = useState<Edit[]>([]);
  const [rehash, setRehash] = useState(false);
  const [state, setState] = useState<{ key: string; check?: SignatureCheck; error?: string }>({ key: "" });

  const payload: CardPayload = {
    ...original, claim,
    evidence: edits.includes("result") ? original.evidence.map((e) => (e.result === "fail" ? { ...e, result: "pass" as const } : e)) : original.evidence,
    limitations: edits.includes("limits") ? [] : original.limitations,
    humanReviewed: edits.includes("review") ? true : original.humanReviewed,
  };
  const key = JSON.stringify([payload, rehash]);
  const changed = [...(claim !== original.claim ? ["claim"] : []), ...EDITS.filter((e) => edits.includes(e.id)).map((e) => e.path)];

  useEffect(() => {
    let stale = false;
    const timer = setTimeout(async () => {
      const [body] = JSON.parse(key) as [CardPayload, boolean];
      const verify = (payloadHash: string) => api<SignatureCheck>("/api/verify/record", { body: { ...record, payload: body, payloadHash } });
      try {
        let check = await verify(record.payloadHash);
        // A careful forger would also replace the hash. The signature still fails.
        if (rehash && !check.hashMatches) check = await verify(check.computedHash);
        if (!stale) setState({ key, check });
      } catch (e) {
        if (!stale) setState({ key, error: e instanceof ApiError ? e.message : "The check could not run." });
      }
    }, 250);
    return () => { stale = true; clearTimeout(timer); };
  }, [key, record, rehash]);

  const current = state.key === key ? state : null;
  const check = current?.check;
  const reset = () => { setClaim(original.claim); setEdits([]); setRehash(false); };
  return (
    <div className="grid gap-8 lg:grid-cols-[340px_minmax(0,1fr)]">
      <div className="space-y-6">
        <div className="space-y-1.5"><Label htmlFor="lab-claim"><T>Claim</T></Label><Textarea id="lab-claim" rows={4} maxLength={600} value={claim} onChange={(e) => setClaim(e.target.value)} /></div>
        <fieldset className="space-y-3">
          <legend className="mb-2 text-sm font-medium"><T>Or change something else</T></legend>
          {EDITS.map((e) => <label key={e.id} className="flex cursor-pointer items-center gap-3 text-sm"><Checkbox checked={edits.includes(e.id)} onCheckedChange={(on) => setEdits((c) => (on === true ? [...c, e.id] : c.filter((x) => x !== e.id)))} aria-label={e.label} /><T>{e.label}</T></label>)}
        </fieldset>
        <label className="flex cursor-pointer gap-3 border-t pt-5 text-sm"><Checkbox className="mt-0.5" checked={rehash} onCheckedChange={(on) => setRehash(on === true)} aria-label="Also replace the stored hash" /><span><span className="font-medium text-ink"><T>Also replace the stored hash</T></span><span className="block text-muted-foreground"><T>What a careful forger would try.</T></span></span></label>
        <Button variant="outline" onClick={reset} disabled={changed.length === 0 && !rehash}><RotateCcw aria-hidden /><T>Restore the signed record</T></Button>
      </div>
      <div className="min-w-0 space-y-5">
        <div aria-live="polite" data-testid="lab-result">
          <SkillRecord title={payload.title} claim={payload.claim} evidence={payload.evidence} issuer={original.issuer} verified={!!check?.valid} version={payload.version} issuedAt={payload.issuedAt} hash={record.payloadHash} identity="Hidden" limitations={payload.limitations} synthetic headingLevel="h3"
            status={check ? <ResultStatus result={check.valid ? "valid" : "invalid_signature"} /> : current?.error ? <Status tone="quiet" icon={X}><T>Not checked</T></Status> : <Status tone="quiet" icon={LoaderCircle}><T>Checking</T></Status>} />
        </div>
        {current?.error && <p role="alert" className="text-sm text-destructive"><T>{current.error}</T></p>}
        {check && (
          <div className="rounded-lg border p-5 text-sm">
            <ul className="space-y-2">
              {([[check.hashMatches, "Content matches the stored hash", "Content does not match the stored hash"], [check.signatureMatches, "Signature matches the content", "Signature does not match the content"], [check.keyTrusted, "Issuer key is trusted", "Issuer key is not registered"]] as const).map(([ok, yes, no]) => (
                <li key={yes} className="flex gap-2.5">{ok ? <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden /> : <X className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />}<T>{ok ? yes : no}</T></li>
              ))}
            </ul>
            <dl className="mt-4 space-y-3 border-t pt-4">
              <div><dt className="text-muted-foreground"><T>Hash when signed</T></dt><dd className="font-mono text-xs leading-5 break-all">{record.payloadHash}</dd></div>
              <div><dt className="text-muted-foreground"><T>Hash of what is shown now</T></dt><dd className="font-mono text-xs leading-5 break-all">{check.computedHash}</dd></div>
              {changed.length > 0 && <div><dt className="text-muted-foreground"><T>Changed fields</T></dt><dd className="font-mono text-xs leading-5">{changed.join(", ")}</dd></div>}
            </dl>
          </div>
        )}
      </div>
    </div>
  );
}
