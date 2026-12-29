import "server-only";
import { createHmac } from "node:crypto";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { rpc } from "@/lib/supabase/server";

/** Counts in PostgreSQL so the limit holds across serverless instances. */
export async function rateLimit(name: string, subject: string, limit: number, windowSeconds: number): Promise<void> {
  const allowed = await rpc<boolean>("consume_rate_limit", { p_bucket: `${name}:${subject}`, p_limit: limit, p_window_seconds: windowSeconds });
  if (!allowed) throw new AppError(429, "rate_limited", "Too many attempts. Wait a few minutes and try again.");
}

/** A keyed hash, so stored counters do not contain IP addresses. */
export function clientKey(headers: Headers): string {
  const ip = headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip") || "local";
  return hashSubject(ip);
}
export const hashSubject = (value: string) => createHmac("sha256", env().SHARE_LINK_SECRET).update(`rl:${value}`).digest("hex").slice(0, 24);
