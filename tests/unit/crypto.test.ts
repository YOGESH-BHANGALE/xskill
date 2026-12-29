import { describe, expect, it } from "vitest";
import { canonicalJson, sha256Hex } from "@/lib/crypto/canonical";
import { keyIdFor, LocalSigner, signPayload, verifySignedRecord, type TrustedKey } from "@/lib/crypto/signing";
import { hashShareToken, shareToken } from "@/lib/security/share-token";
import { newSigningKey } from "../../scripts/local-stack/env.mjs";

const make = () => {
  const signer = new LocalSigner(newSigningKey().privateKey);
  const key: TrustedKey = { keyId: signer.keyId, publicKey: signer.publicKey, status: "active", issuerName: "Test" };
  return { signer, key };
};
const payloadFor = (keyId: string) => ({ claim: "Debugged an issue", version: 1, evidence: [{ eventId: "EVT-1", result: "pass" }], keyId });

describe("canonical JSON (RFC 8785)", () => {
  it("does not depend on key order or whitespace", () => {
    expect(canonicalJson({ b: 1, a: { d: [1, 2], c: null } })).toBe(canonicalJson(JSON.parse('{ "a": {"c":null, "d":[1,2]}, "b":1 }')));
  });
  it("matches the number and string example from RFC 8785 section 3.2", () => {
    const input = { numbers: [333333333.33333329, 1e30, 4.5, 2e-3, 0.000000000000000000000000001], string: '\u20ac$\u000F\u000aA\'\u0042\u0022\u005c\\\"\/', literals: [null, true, false] };
    expect(canonicalJson(input)).toBe('{"literals":[null,true,false],"numbers":[333333333.3333333,1e+30,4.5,0.002,1e-27],"string":"€$\\u000f\\nA\'B\\"\\\\\\\\\\"/"}');
  });
  it("keeps Marathi text intact", () => {
    expect(canonicalJson({ mr: "चाचणी" })).toBe('{"mr":"चाचणी"}');
  });
  it("refuses values JSON cannot represent", () => {
    expect(() => canonicalJson({ n: Number.NaN })).toThrow();
    expect(() => canonicalJson(undefined)).toThrow();
  });
});

describe("SHA-256", () => {
  it("matches published vectors", () => {
    expect(sha256Hex("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    expect(sha256Hex("")).toBe("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
  });
});

describe("Ed25519 signing", () => {
  it("verifies an untouched record even after a key-order round trip", async () => {
    const { signer, key } = make();
    const record = await signPayload(payloadFor(signer.keyId), signer);
    expect(Buffer.from(record.signature, "base64")).toHaveLength(64);
    const reordered = { ...record, payload: Object.fromEntries(Object.entries(record.payload as object).reverse()) };
    expect(verifySignedRecord(reordered, key)).toMatchObject({ valid: true, keyTrusted: true, hashMatches: true, signatureMatches: true });
  });
  it("fails when any single field changes", async () => {
    const { signer, key } = make();
    const record = await signPayload(payloadFor(signer.keyId), signer);
    for (const change of [{ claim: "Debugged an issue." }, { version: 2 }, { evidence: [{ eventId: "EVT-1", result: "fail" }] }, { extra: true }]) {
      expect(verifySignedRecord({ ...record, payload: { ...(record.payload as object), ...change } }, key)).toMatchObject({ valid: false, hashMatches: false, signatureMatches: false });
    }
  });
  it("still fails when the attacker also recomputes the hash", async () => {
    const { signer, key } = make();
    const record = await signPayload(payloadFor(signer.keyId), signer);
    const payload = { ...payloadFor(signer.keyId), claim: "Changed" };
    expect(verifySignedRecord({ ...record, payload, payloadHash: sha256Hex(canonicalJson(payload)) }, key)).toMatchObject({ valid: false, hashMatches: true, signatureMatches: false });
  });
  it("rejects a different key, a swapped registry entry, a revoked key and no key", async () => {
    const { signer, key } = make();
    const other = make();
    const record = await signPayload(payloadFor(signer.keyId), signer);
    expect(verifySignedRecord(record, other.key).valid).toBe(false);
    // Attacker signs their own record and points the known key ID at their public key.
    const forged = { ...(await signPayload(payloadFor(signer.keyId), other.signer)), keyId: signer.keyId };
    expect(verifySignedRecord(forged, { ...key, publicKey: other.key.publicKey })).toMatchObject({ valid: false, signatureMatches: true, keyTrusted: false });
    expect(verifySignedRecord(record, { ...key, status: "revoked" }).valid).toBe(false);
    expect(verifySignedRecord(record, null).valid).toBe(false);
  });
  it("keeps verifying after a key is retired", async () => {
    const { signer, key } = make();
    expect(verifySignedRecord(await signPayload(payloadFor(signer.keyId), signer), { ...key, status: "retired" }).valid).toBe(true);
  });
  it("treats malformed signatures as failed, not as errors", async () => {
    const { signer, key } = make();
    const record = await signPayload(payloadFor(signer.keyId), signer);
    expect(verifySignedRecord({ ...record, signature: "not base64!" }, key).valid).toBe(false);
    expect(verifySignedRecord(record, { ...key, publicKey: "AAAA" }).valid).toBe(false);
  });
  it("does not expose the private key on the signer", () => {
    const { signer } = make();
    expect(Object.keys(signer).sort()).toEqual(["keyId", "publicKey"]);
    expect(keyIdFor(signer.publicKey)).toBe(signer.keyId);
  });
});

describe("share tokens", () => {
  it("are stable per link, differ between links and secrets, and are stored hashed", () => {
    expect(shareToken("a", "s1")).toBe(shareToken("a", "s1"));
    expect(shareToken("a", "s1")).not.toBe(shareToken("b", "s1"));
    expect(shareToken("a", "s1")).not.toBe(shareToken("a", "s2"));
    expect(shareToken("a", "s1").length).toBeGreaterThanOrEqual(43);
    expect(hashShareToken(shareToken("a", "s1"))).toMatch(/^[0-9a-f]{64}$/);
  });
});
