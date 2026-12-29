"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { MONTHS } from "@/lib/format";
import { T, useTr } from "@/lib/i18n/text";

export interface DailyPoint { day: string; valid: number; other: number }
const SERIES = [{ key: "valid", name: "Valid", color: "var(--chart-good)" }, { key: "other", name: "Any other result", color: "var(--chart-other)" }] as const;
const short = (d: string) => `${Number(d.slice(8))} ${MONTHS.en[Number(d.slice(5, 7)) - 1]}`;

/** Checks per day. The same numbers are available as a table. */
export function VerificationChart({ data }: { data: DailyPoint[] }) {
  const tr = useTr();
  if (data.every((d) => d.valid + d.other === 0)) return <p className="grid h-56 place-items-center text-sm text-muted-foreground"><T>No checks in the last 14 days.</T></p>;
  return (
    <figure>
      <ul className="mb-3 flex gap-5 text-sm text-muted-foreground">
        {SERIES.map((s) => <li key={s.key} className="flex items-center gap-2"><span aria-hidden className="size-2.5 rounded-xs" style={{ background: s.color }} /><T>{s.name}</T></li>)}
      </ul>
      <div className="h-52 overflow-hidden" aria-hidden>
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 480, height: 208 }}>
          <BarChart data={data} margin={{ top: 4, right: 0, bottom: 0, left: -24 }} accessibilityLayer={false}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey="day" tickFormatter={(d: string) => tr(short(d))} tickLine={false} axisLine={{ stroke: "var(--input)" }} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} minTickGap={24} />
            <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
            <Tooltip cursor={{ fill: "var(--surface)" }} content={({ active, payload, label }) => active && payload?.length ? (
              <div className="rounded-md border bg-popover px-3 py-2 text-sm shadow-md">
                <p className="font-medium text-ink"><T>{short(String(label))}</T></p>
                {payload.map((p) => <p key={String(p.dataKey)} className="flex items-center gap-2 text-muted-foreground"><span className="size-2 rounded-xs" style={{ background: p.color }} />{p.name}<span className="ml-auto pl-4 font-medium text-ink">{String(p.value)}</span></p>)}
              </div>
            ) : null} />
            {SERIES.map((s, i) => <Bar key={s.key} dataKey={s.key} name={tr(s.name)} stackId="a" fill={s.color} stroke="var(--background)" strokeWidth={2} maxBarSize={24} radius={i === 1 ? [4, 4, 0, 0] : 0} isAnimationActive={false} />)}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <details className="mt-2 text-sm">
        <summary className="w-fit cursor-pointer text-muted-foreground hover:text-foreground"><T>Show as table</T></summary>
        <table className="mt-2 w-full text-left">
          <caption className="sr-only"><T>Checks per day</T></caption>
          <thead className="text-muted-foreground"><tr><th className="py-1 font-medium"><T>Day</T></th><th className="py-1 font-medium"><T>Valid</T></th><th className="py-1 font-medium"><T>Other</T></th></tr></thead>
          <tbody>{data.filter((d) => d.valid + d.other > 0).map((d) => <tr key={d.day} className="border-t"><td className="py-1"><T>{short(d.day)}</T></td><td>{d.valid}</td><td>{d.other}</td></tr>)}</tbody>
        </table>
      </details>
    </figure>
  );
}
