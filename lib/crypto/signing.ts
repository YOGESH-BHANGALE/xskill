import { createPrivateKey, createPublicKey, sign, verify, type KeyObject } from "node:crypto";
import { canonicalJson, sha256Hex } from "./canonical";

/**
 * Everything the application needs from a signer. LocalSigner keeps the key in
 * process memory. A managed key service (AWS KMS, Google Cloud KMS, Vault) can
 * implement the same interface without the key ever reaching this process.
 */
export interface Signer {
  readonly keyId: string;
  /** Base64 SPKI DER. */
  readonly publicKey: string;
  sign(message: Uint8Array): Promise<Uint8Array>;
}

/** The key ID is derived from the key, so an ID cannot be re-pointed at a different key unnoticed. */
export function keyIdFor(publicKeyBase64: string): string {
  return `xsk-${sha256Hex(Buffer.from(publicKeyBase64, "base64")).slice(0, 16)}`;
}

export class LocalSigner implements Signer {
  readonly keyId: string;
  readonly publicKey: string;
  readonly #key: KeyObject; // private field: never serialised, never logged

  constructor(privateKeyBase64: string) {
    this.#key = createPrivateKey({ key: Buffer.from(privateKeyBase64, "base64"), format: "der", type: "pkcs8" });
    if (this.#key.asymmetricKeyType !== "ed25519") throw new Error("SIGNING_PRIVATE_KEY must be an Ed25519 key.");
    this.publicKey = createPublicKey(this.#key).export({ type: "spki", format: "der" }).toString("base64");
    this.keyId = keyIdFor(this.publicKey);
  }

  async sign(message: Uint8Array) {
    return sign(null, message, this.#key);
  }
}

export interface SignedRecord {
  payload: unknown;
  payloadHash: string;
  signature: string;
  keyId: string;
}

export async function signPayload(payload: unknown, signer: Signer): Promise<SignedRecord> {
  const canonical = canonicalJson(payload);
  const signature = await signer.sign(Buffer.from(canonical, "utf8"));
  return {
    payload,
    payloadHash: sha256Hex(canonical),
    signature: Buffer.from(signature).toString("base64"),
    keyId: signer.keyId,
  };
}

export interface TrustedKey {
  keyId: string;
  publicKey: string;
  status: "active" | "retired" | "revoked";
  issuerName: string;
}

export interface SignatureCheck {
  valid: boolean;
  /** Each step on its own, so the page can say what failed and not only that something did. */
  keyTrusted: boolean;
  hashMatches: boolean;
  signatureMatches: boolean;
  computedHash: string;
}

/**
 * Pure and deterministic: no database, no network, no AI.
 * A retired key still verifies what it signed. A revoked key verifies nothing.
 */
export function verifySignedRecord(record: SignedRecord, key: TrustedKey | null): SignatureCheck {
  const canonical = canonicalJson(record.payload);
  const computedHash = sha256Hex(canonical);
  const hashMatches = computedHash === record.payloadHash;
  const namedKey = (record.payload as { keyId?: unknown } | null)?.keyId;
  const keyTrusted =
    key !== null &&
    key.status !== "revoked" &&
    key.keyId === record.keyId &&
    namedKey === record.keyId &&
    keyIdFor(key.publicKey) === key.keyId;

  let signatureMatches = false;
  if (key) {
    try {
      const publicKey = createPublicKey({ key: Buffer.from(key.publicKey, "base64"), format: "der", type: "spki" });
      signatureMatches =
        publicKey.asymmetricKeyType === "ed25519" &&
        verify(null, Buffer.from(canonical, "utf8"), publicKey, Buffer.from(record.signature, "base64"));
    } catch {
      signatureMatches = false; // malformed key or signature is a failed check, not a crash
    }
  }
  return { valid: keyTrusted && hashMatches && signatureMatches, keyTrusted, hashMatches, signatureMatches, computedHash };
}
