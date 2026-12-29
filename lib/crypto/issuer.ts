import "server-only";
import { env } from "@/lib/env";
import { rows } from "@/lib/errors";
import { serviceClient } from "@/lib/supabase/server";
import { LocalSigner, type Signer, type TrustedKey } from "./signing";

let signer: Signer | undefined;
/** Swap this for a managed key service in production. Nothing else needs to change. */
export function getSigner(): Signer {
  return (signer ??= new LocalSigner(env().SIGNING_PRIVATE_KEY));
}

interface KeyRow {
  key_id: string;
  public_key: string;
  status: TrustedKey["status"];
  issuer_name: string;
  created_at: string;
}
export async function listTrustedKeys(): Promise<(TrustedKey & { createdAt: string })[]> {
  const list = await rows<KeyRow[]>(serviceClient().from("signing_public_keys").select("*").order("created_at", { ascending: false }));
  return list.map((k) => ({ keyId: k.key_id, publicKey: k.public_key, status: k.status, issuerName: k.issuer_name, createdAt: k.created_at }));
}
export async function findTrustedKey(keyId: string): Promise<TrustedKey | null> {
  const k = await rows<KeyRow | null>(serviceClient().from("signing_public_keys").select("*").eq("key_id", keyId).maybeSingle());
  return k && { keyId: k.key_id, publicKey: k.public_key, status: k.status, issuerName: k.issuer_name };
}
