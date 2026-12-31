import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { env } from "@/lib/env";

const NAME = "xskill-recovery";
const LIFETIME_S = 3600;
const sign = (userId: string, until: number) => createHmac("sha256", env().SHARE_LINK_SECRET).update(`recovery:${userId}:${until}`).digest("hex");

/** Set only when someone arrives through a reset email. Being signed in is not enough to set a new password. */
export async function allowReset(userId: string) {
  const until = Date.now() + LIFETIME_S * 1000;
  (await cookies()).set(NAME, `${until}.${sign(userId, until)}`, { httpOnly: true, sameSite: "lax", path: "/", maxAge: LIFETIME_S, secure: env().NEXT_PUBLIC_SITE_URL.startsWith("https://") });
}
export async function mayReset(userId: string): Promise<boolean> {
  const [until, signature] = ((await cookies()).get(NAME)?.value ?? "").split(".");
  if (!until || !signature || !(Number(until) > Date.now())) return false;
  const expected = Buffer.from(sign(userId, Number(until)));
  return expected.length === signature.length && timingSafeEqual(expected, Buffer.from(signature));
}
export const endReset = async () => void (await cookies()).delete(NAME);
