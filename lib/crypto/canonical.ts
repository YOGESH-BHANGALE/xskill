import { createHash } from "node:crypto";
import canonicalize from "canonicalize";

/**
 * RFC 8785 (JCS) canonical JSON. Two objects with the same content always give
 * the same bytes, whatever order PostgreSQL's jsonb returns the keys in.
 */
export function canonicalJson(value: unknown): string {
  const text = canonicalize(value);
  if (text === undefined) throw new TypeError("Value cannot be represented as canonical JSON.");
  return text;
}

export const sha256Hex = (input: string | Uint8Array) => createHash("sha256").update(input).digest("hex");
