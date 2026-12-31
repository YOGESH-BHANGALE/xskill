import { JOURNEY } from "@/components/shared/journey";
import { T } from "@/lib/i18n/text";

/** The three steps, for people who are new here. */
export function JourneySteps() {
  return (
    <ol className="grid gap-x-12 gap-y-8 md:grid-cols-3">
      {JOURNEY.map((s, i) => (
        <li key={s.title} className="border-t pt-6">
          <div className="flex items-center gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-full border border-input bg-background text-ink"><s.icon className="size-5" aria-hidden /></span>
            <span className="font-mono text-sm text-muted-foreground">{i + 1}</span>
          </div>
          <h3 className="mt-4 text-lg font-semibold"><T>{s.title}</T></h3>
          <p className="mt-1 text-muted-foreground"><T>{s.body}</T></p>
        </li>
      ))}
    </ol>
  );
}
