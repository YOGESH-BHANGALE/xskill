"use client";

import type { CardEvidence } from "@/types/domain";
import { useTr } from "@/lib/i18n/text";

interface Node { id: string; col: number; label: string; sub?: string; tone: string }
const COLS = ["Skill", "Claim", "Evidence", "Test result", "Signed card"];
const [W, NODE_W, NODE_H, GAP, TOP] = [800, 144, 50, 12, 34];
const x = (col: number) => col * ((W - NODE_W) / (COLS.length - 1));
const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
/** At most two lines, broken between words. */
function wrap(s: string, n: number): string[] {
  if (s.length <= n) return [s];
  const at = s.lastIndexOf(" ", n);
  return at > 0 ? [s.slice(0, at), cut(s.slice(at + 1), n)] : [cut(s, n)];
}

/** Shows why a skill is claimed: skill, claim, events, test results, signed record. */
export function EvidenceGraph({ skills, title, evidence, signed }: { skills: string[]; title: string; evidence: CardEvidence[]; signed: { version: number; hash: string } | null }) {
  const tr = useTr();
  const seen = new Set<string>();
  const events = [...evidence].sort((a, b) => a.seq - b.seq).filter((e) => !seen.has(e.eventId) && seen.add(e.eventId)).slice(0, 10);
  const tests = events.filter((e) => e.result);
  const nodes: Node[] = [
    ...skills.map((s) => ({ id: `s:${s}`, col: 0, label: tr(s), tone: "var(--cyan)" })),
    { id: "claim", col: 1, label: tr(title), tone: "var(--ink)" },
    ...events.map((e) => ({ id: `e:${e.eventId}`, col: 2, label: e.eventId, sub: tr(e.type.replaceAll("_", " ")), tone: e.role === "flagged" ? "var(--gold)" : "var(--muted-foreground)" })),
    ...tests.map((e) => ({ id: `t:${e.eventId}`, col: 3, label: tr(`${e.testId} ${e.result === "pass" ? "passed" : "failed"}`), sub: tr(`from ${e.eventId}`), tone: e.result === "pass" ? "var(--primary)" : "var(--destructive)" })),
    { id: "card", col: 4, label: tr(signed ? `Version ${signed.version}` : "Not signed"), sub: signed ? signed.hash.slice(0, 12) : undefined, tone: signed ? "var(--primary)" : "var(--input)" },
  ];
  const rows = Math.max(...COLS.map((_, c) => nodes.filter((n) => n.col === c).length));
  const height = TOP + rows * (NODE_H + GAP);
  const at = new Map<string, { x: number; y: number }>();
  COLS.forEach((_, c) => {
    const list = nodes.filter((n) => n.col === c);
    const start = TOP + (height - TOP - list.length * (NODE_H + GAP)) / 2;
    list.forEach((n, i) => at.set(n.id, { x: x(c), y: start + i * (NODE_H + GAP) }));
  });
  const withResult = new Set(tests.map((t) => t.eventId));
  const edges: [string, string][] = [
    ...skills.map((s): [string, string] => [`s:${s}`, "claim"]),
    ...events.map((e): [string, string] => ["claim", `e:${e.eventId}`]),
    ...tests.map((e): [string, string] => [`e:${e.eventId}`, `t:${e.eventId}`]),
    ...events.map((e): [string, string] => [withResult.has(e.eventId) ? `t:${e.eventId}` : `e:${e.eventId}`, "card"]),
  ];
  return (
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Evidence graph, scrollable">
      <svg viewBox={`0 0 ${W} ${height}`} className="h-auto w-full min-w-[590px]" role="img" data-no-translate aria-label={`${tr(title)}: ${skills.map(tr).join(", ")}. ${tr("Supported by")} ${events.map((e) => e.eventId).join(", ")}. ${tr(signed ? `Signed as version ${signed.version}.` : "Not signed.")}`}>
        {COLS.map((c, i) => <text key={c} x={x(i)} y={14} fontSize={14} fill="var(--muted-foreground)">{tr(c)}</text>)}
        {edges.map(([a, b], i) => {
          const [p, q] = [at.get(a)!, at.get(b)!];
          const [x1, y1, x2, y2] = [p.x + NODE_W, p.y + NODE_H / 2, q.x, q.y + NODE_H / 2];
          const mid = (x1 + x2) / 2;
          return <path key={i} d={`M${x1} ${y1} C${mid} ${y1} ${mid} ${y2} ${x2} ${y2}`} fill="none" stroke="var(--input)" />;
        })}
        {nodes.map((n) => {
          const p = at.get(n.id)!;
          const lines = n.sub ? [cut(n.label, 16)] : wrap(n.label, 16);
          return (
            <g key={n.id} transform={`translate(${p.x} ${p.y})`}>
              <title>{n.sub ? `${n.label}, ${n.sub}` : n.label}</title>
              <rect width={NODE_W} height={NODE_H} rx={5} fill="var(--background)" stroke="var(--border)" />
              <rect width={3} height={NODE_H} rx={1.5} fill={n.tone} />
              {lines.map((line, i) => <text key={line} x={13} y={(n.sub || lines.length > 1 ? 21 : 30) + i * 17} fontSize={14} fontWeight={550} fill="var(--ink)">{line}</text>)}
              {n.sub && <text x={13} y={39} fontSize={12} fill="var(--muted-foreground)" fontFamily="var(--font-mono)">{cut(n.sub, 17)}</text>}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
