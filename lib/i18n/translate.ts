export type Messages = Record<string, string>;
interface Compiled { exact: Messages; patterns: { test: RegExp; out: string; weight: number }[] }
const cache = new WeakMap<Messages, Compiled>();

function compile(messages: Messages): Compiled {
  const known = cache.get(messages);
  if (known) return known;
  const patterns = Object.entries(messages).filter(([k]) => k.includes("{0}")).map(([key, out]) => {
    const fixed = key.split(/\{\d\}/);
    const source = fixed.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join(key === "{0} of {1}" ? "(\\d+)" : "(.+?)"); // a bare "of" is in many sentences that people write
    return { test: new RegExp(`^${source}$`), out, weight: fixed.join("").length };
  }).sort((a, b) => b.weight - a.weight); // the most specific sentence wins
  const compiled = { exact: messages, patterns };
  cache.set(messages, compiled);
  return compiled;
}

const DATE = /^(\d{1,2}) ([A-Z][a-z]{2})( \d{4}(?:, \d{2}:\d{2} UTC)?)?$/;
const LISTS = ["; ", " · ", ", "];

/** Null means there is no translation. */
function find(messages: Messages, core: string): string | null {
  const { exact, patterns } = compile(messages);
  if (Object.hasOwn(exact, core)) return exact[core]!;
  if (!/[A-Za-z]/.test(core)) return null;
  const date = DATE.exec(core);
  if (date && Object.hasOwn(exact, date[2]!)) return `${date[1]} ${exact[date[2]!]}${date[3] ?? ""}`;
  for (const p of patterns) {
    const m = p.test.exec(core);
    if (m) return p.out.replace(/\{(\d)\}/g, (_, n: string) => { const part = m[Number(n) + 1] ?? ""; return find(messages, part) ?? part; });
  }
  for (const mark of LISTS) {
    const parts = core.split(mark);
    if (parts.length < 2) continue;
    const known = parts.map((p) => find(messages, p));
    if (known.every((k) => k !== null)) return known.join(mark);
  }
  return null;
}

/**
 * Looks up an English sentence. Keys may hold {0}, {1} for the parts that vary,
 * such as counts and test IDs, which are copied over unchanged unless they have
 * a translation themselves. A sentence without a translation stays in English,
 * so nothing is ever hidden.
 */
export function translate(messages: Messages | null, text: string): string {
  if (!messages) return text;
  const whole = /^(\s*)([\s\S]*?)(\s*)$/.exec(text)!;
  const found = find(messages, whole[2]!);
  if (found !== null) return whole[1]! + found + whole[3]!;
  // Text that continues a sentence, such as ", opened 3 May 2026".
  const rest = /^([\s.,;·]+)([\s\S]*?)(\s*)$/.exec(text);
  const more = rest && find(messages, rest[2]!);
  return more ? rest[1]! + more + rest[3]! : text;
}
