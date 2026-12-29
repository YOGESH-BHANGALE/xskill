import "server-only";
import { cookies } from "next/headers";
import { getActor } from "@/lib/auth/session";
import type { Locale } from "@/types/domain";
import { translator } from "./dictionaries";

export async function getLocale(): Promise<Locale> {
  const actor = await getActor();
  if (actor) return actor.locale;
  return (await cookies()).get("locale")?.value === "mr" ? "mr" : "en";
}
export async function getTranslator() {
  const locale = await getLocale();
  return { locale, t: translator(locale) };
}
