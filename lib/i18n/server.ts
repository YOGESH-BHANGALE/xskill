import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import type { Locale } from "@/types/domain";
import { marathi } from "./marathi";
import type { Messages } from "./translate";

/** The language chosen in this browser. Signing in copies the account's choice into the same cookie. */
export const visitorLocale = cache(async (): Promise<Locale> => ((await cookies()).get("locale")?.value === "mr" ? "mr" : "en"));
export const messagesFor = (locale: Locale): Messages | null => (locale === "mr" ? marathi : null);
