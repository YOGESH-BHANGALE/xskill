import { JOURNEY } from "@/components/shared/journey";
import { T } from "@/lib/i18n/text";

/** The three steps, drawn large for people who are new here. */
export function JourneySteps() {
  return (
    <ol className="grid gap-5 md:grid-cols-3">
      {JOURNEY.map((s, i) => (
        <li key={s.title} className="relative rounded-xl border bg-card p-6 shadow-soft sm:p-7">
          <div className="flex items-center justify-between">
            <span className="grid size-12 place-items-center rounded-lg bg-primary-soft text-primary"><s.icon className="size-6" aria-hidden /></span>
            <span aria-hidden className="text-4xl font-semibold tracking-tight text-primary/25">{i + 1}</span>
          </div>
          <h3 className="mt-5 text-lg font-semibold"><T>{s.title}</T></h3>
          <p className="mt-1.5 text-muted-foreground"><T>{s.body}</T></p>
        </li>
      ))}
    </ol>
  );
}
