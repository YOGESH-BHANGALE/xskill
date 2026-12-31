import type { Metadata } from "next";
import { ActionButton } from "@/components/dashboard/action-button";
import { ConfirmAction } from "@/components/shared/confirm-action";
import { PageHeader } from "@/components/shared/page";
import { Button } from "@/components/ui/button";
import { requirePageActor } from "@/lib/auth/session";
import { getSigner, listTrustedKeys } from "@/lib/crypto/issuer";
import { formatDate } from "@/lib/format";
import { T } from "@/lib/i18n/text";

export const metadata: Metadata = { title: "Signing keys" };
const STATUS = { active: "Active", retired: "Retired. Old signatures stay valid.", revoked: "Revoked. Every signature made with it fails." };

export default async function KeysPage() {
  await requirePageActor("admin");
  const keys = await listTrustedKeys();
  const current = getSigner().keyId;
  const body = (keyId: string, status: string) => ({ action: "set_key_status", keyId, status });
  return (
    <>
      <PageHeader title="Signing keys" lead="Public keys only. The private key stays in the server environment and cannot be read here." actions={!keys.some((k) => k.keyId === current) && <ActionButton path="/api/admin" body={{ action: "register_key" }} success="Key registered"><T>Register current key</T></ActionButton>} />
      <ul className="divide-y overflow-hidden rounded-lg border bg-card">
        {keys.map((k) => (
          <li key={k.keyId} className="flex flex-wrap items-start justify-between gap-4 px-5 py-5">
            <div className="min-w-0 flex-1 basis-80 space-y-1"><h2 className="font-mono text-sm font-semibold break-all">{k.keyId}{k.keyId === current && <span className="ml-2 font-sans font-normal text-muted-foreground"><T>in use</T></span>}</h2><p className="text-sm"><T>{STATUS[k.status]}</T></p><p className="text-sm text-muted-foreground"><T>{`${k.issuerName}, added ${formatDate(k.createdAt)}`}</T></p><p className="font-mono text-xs break-all text-muted-foreground">{k.publicKey}</p></div>
            <div className="flex gap-2">
              {k.status === "active" && k.keyId !== current && <ActionButton size="sm" variant="outline" path="/api/admin" body={body(k.keyId, "retired")} success="Key retired"><T>Retire</T></ActionButton>}
              {k.status !== "revoked" && <ConfirmAction trigger={<Button size="sm" variant="destructive"><T>Revoke</T></Button>} title="Revoke this key?" description="Every card signed with it will immediately show an invalid signature. Do this only if the private key may have leaked. If this is the key in use, no card can be signed until a new one is set up." confirm="Revoke key" path="/api/admin" body={body(k.keyId, "revoked")} success="Key revoked" />}
            </div>
          </li>
        ))}
        {keys.length === 0 && <li className="px-5 py-8 text-muted-foreground"><T>No keys registered. Cards cannot be verified until the current key is registered.</T></li>}
      </ul>
    </>
  );
}
