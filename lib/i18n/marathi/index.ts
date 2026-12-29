import { MONTHS } from "@/lib/format";
import { appText } from "./app";
import { publicText } from "./public";

/** Sent to the browser only for readers who chose Marathi. */
export const marathi: Record<string, string> = { ...Object.fromEntries(MONTHS.en.map((m, i) => [m, MONTHS.mr[i]!])), ...publicText, ...appText };
