import { MONTHS } from "@/lib/format";
import { agentText } from "./agents";
import { appText } from "./app";
import { employerText } from "./employer";
import { flowText } from "./flow";
import { publicText } from "./public";

/** Sent to the browser only for readers who chose Marathi. */
export const marathi: Record<string, string> = { ...Object.fromEntries(MONTHS.en.map((m, i) => [m, MONTHS.mr[i]!])), ...publicText, ...appText, ...employerText, ...flowText, ...agentText };
