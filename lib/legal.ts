import "server-only";
import { env } from "@/lib/env";

/** Who runs this installation. Shown on the legal pages, never guessed. */
export function operator() {
  let e: ReturnType<typeof env> | null = null;
  try { e = env(); } catch { /* `next build` runs without production settings */ }
  return { name: e?.OPERATOR_NAME ?? null, contact: e?.OPERATOR_CONTACT ?? null };
}
