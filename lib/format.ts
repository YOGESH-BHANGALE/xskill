import type { Locale } from "@/types/domain";

// A fixed time zone keeps server and browser output identical and unambiguous.
const tz = "UTC";
const tag = (l: Locale) => (l === "mr" ? "mr-IN" : "en-GB");
export const formatDate = (v: string | Date, locale: Locale = "en") => new Intl.DateTimeFormat(tag(locale), { day: "numeric", month: "short", year: "numeric", timeZone: tz }).format(new Date(v));
export const formatDateTime = (v: string | Date, locale: Locale = "en") =>
  `${new Intl.DateTimeFormat(tag(locale), { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: tz }).format(new Date(v))} UTC`;
export const formatTime = (v: string) => new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23", timeZone: tz }).format(new Date(v));
export function formatDuration(from: string, to: string) {
  const min = Math.max(1, Math.round((Date.parse(to) - Date.parse(from)) / 60_000));
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`;
}
export const shortHash = (h: string, n = 8) => `${h.slice(0, n)}…${h.slice(-n)}`;
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const humanise = (s: string) => {
  const t = s.replace(/[._-]+/g, " ");
  return t.charAt(0).toUpperCase() + t.slice(1);
};
