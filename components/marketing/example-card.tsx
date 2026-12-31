import { Check, EyeOff, Pencil, X } from "lucide-react";
import { DemoTag, ResultStatus } from "@/components/shared/status";
import { T } from "@/lib/i18n/text";
import type { ExampleCard } from "@/lib/example";
import { cn } from "@/lib/utils";

/** The example card without IDs and hashes, for readers who have not seen one before. The steps come from its real content. */
export function SimpleExampleCard({ example: { payload, check }, marathi }: { example: ExampleCard; marathi: boolean }) {
  const failed = payload.evidence.find((e) => e.result === "fail");
  const passed = payload.evidence.some((e) => e.result === "pass" && e.testId === failed?.testId);
  const steps = [
    ...(failed ? [{ icon: X, text: "A test failed", tone: "border-destructive/30 bg-destructive-soft text-destructive" }] : []),
    ...(payload.evidence.some((e) => e.type === "code_edit") ? [{ icon: Pencil, text: "They changed the code", tone: "border-input bg-background text-ink" }] : []),
    ...(passed ? [{ icon: Check, text: "The same test passed", tone: "border-primary bg-primary text-white" }] : []),
  ];
  return (
    <article className="rounded-xl border bg-card p-6 shadow-record sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium text-muted-foreground"><T>Skill card</T></p>
        <DemoTag />
      </div>
      <h2 className="mt-4 text-2xl leading-tight font-semibold tracking-tight"><T>{payload.title}</T></h2>
      <p lang={marathi ? "mr" : "en"} className="mt-2 text-muted-foreground">{marathi ? payload.summary.mr : payload.claim}</p>
      <ol aria-label="What happened" className="mt-6 space-y-3">
        {steps.map((s, i) => (
          <li key={s.text} className="relative flex items-center gap-3 font-medium text-ink">
            {i < steps.length - 1 && <span aria-hidden className="absolute top-8 left-[15px] h-3 w-0.5 bg-input" />}
            <span className={cn("grid size-8 shrink-0 place-items-center rounded-full border", s.tone)}><s.icon className="size-4" aria-hidden /></span>
            <T>{s.text}</T>
          </li>
        ))}
      </ol>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t pt-5">
        <ResultStatus result={check.valid ? "valid" : "invalid_signature"} />
        <span className="flex items-center gap-1.5 text-sm text-muted-foreground"><EyeOff className="size-4" aria-hidden /><T>Name hidden</T></span>
      </div>
    </article>
  );
}
