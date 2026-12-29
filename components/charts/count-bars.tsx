/** Horizontal bars for a few named counts. One colour, because length carries the meaning. */
export function CountBars({ items, empty }: { items: { label: string; value: number }[]; empty: string }) {
  const max = Math.max(...items.map((i) => i.value), 0);
  if (max === 0) return <p className="py-6 text-sm text-muted-foreground">{empty}</p>;
  return (
    <dl className="space-y-3.5">
      {items.map((i) => (
        <div key={i.label} className="grid grid-cols-[minmax(7rem,auto)_1fr] items-center gap-4 text-sm sm:grid-cols-[11rem_1fr]">
          <dt className="text-muted-foreground">{i.label}</dt>
          <dd className="flex items-center gap-2.5">
            {i.value > 0 && <span aria-hidden className="h-4 rounded-r-sm bg-chart-good" style={{ width: `${(i.value / max) * 85}%`, minWidth: 3 }} />}
            <span className="font-medium text-ink">{i.value}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}
