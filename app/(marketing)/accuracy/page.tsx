import { Check, X } from "lucide-react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { runEvaluation, type Evaluation } from "@/agents/evaluation";
import { ClosingCta, PageHero, Section } from "@/components/marketing/blocks";
import { DemoTag, OutcomeStatus } from "@/components/shared/status";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { translator, type Translate } from "@/lib/i18n/dictionaries";
import { visitorLocale } from "@/lib/i18n/server";
import { T } from "@/lib/i18n/text";

export const metadata: Metadata = { title: "Accuracy test", description: "What the checks get right and wrong on 22 hand-made sessions." };

function Results({ e, t }: { e: Evaluation; t: Translate }) {
  const facts: [string, string][] = [
    ["Correct decisions", `${e.correct} of ${e.results.length}`],
    ["Genuine work flagged by mistake", `${e.falseFlags} of ${e.genuine}`],
    ["Fakes accepted", `${e.fakesAccepted} of ${e.fakes}`],
    ["Correct if only time counted", `${e.timeOnlyCorrect} of ${e.results.length}`],
  ];
  return (
    <>
      <dl className="grid grid-cols-2 gap-x-8 gap-y-6 border-y py-6 lg:grid-cols-4">
        {facts.map(([label, value]) => <div key={label} className="flex flex-col-reverse justify-end"><dt className="mt-1 text-sm text-muted-foreground"><T>{label}</T></dt><dd className="text-2xl font-semibold tracking-tight text-ink"><T>{value}</T></dd></div>)}
      </dl>
      <div className="mt-8 overflow-x-auto rounded-lg border bg-card *:data-[slot=table-container]:overflow-visible" tabIndex={0} role="region" aria-label="Table, scrollable">
        <Table>
          <TableHeader><TableRow><TableHead><T>Session</T></TableHead><TableHead><T>Length</T></TableHead><TableHead><T>Expected</T></TableHead><TableHead><T>Result</T></TableHead><TableHead><T>Correct</T></TableHead></TableRow></TableHeader>
          <TableBody>
            {e.results.map((r) => (
              <TableRow key={r.name}>
                <TableCell className="min-w-56 whitespace-normal"><span className="block font-medium text-ink"><T>{r.name}</T></span><span className="block text-sm text-muted-foreground"><T>{r.about}</T></span></TableCell>
                <TableCell><T>{`${r.minutes} min`}</T></TableCell>
                <TableCell><OutcomeStatus outcome={r.expected} t={t} /></TableCell>
                <TableCell><OutcomeStatus outcome={r.got} t={t} /></TableCell>
                <TableCell>{r.correct ? <span className="inline-flex items-center gap-1.5 text-primary"><Check className="size-4" aria-hidden /><T>Yes</T></span> : <span className="inline-flex items-center gap-1.5 text-destructive"><X className="size-4" aria-hidden /><T>No</T></span>}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  );
}

export default async function AccuracyPage() {
  await connection();
  const [{ logic, streams }, t] = [await runEvaluation(), translator(await visitorLocale())];
  return (
    <>
      <PageHero title="Where the checks are right, and where they fail" lead="The real checks run on 22 hand-made sessions whose right answer is known. No AI model takes part in these decisions.">
        <div className="mt-6"><DemoTag /></div>
      </PageHero>
      <Section title="Twelve logic cases" lead="Real fixes, incomplete records and fakes. The last figure shows why time spent is not evidence."><Results e={logic} t={t} /></Section>
      <Section tone="soft" title="Ten event streams" lead="A second set with changed tests, scripts, pasted code and an impossible order."><Results e={streams} t={t} /></Section>
      <Section title="How to read this">
        <div className="max-w-2xl space-y-4 text-muted-foreground">
          <p><T>These cases were written by the people who wrote the rules. They show how the logic behaves. They are not an accuracy figure for real candidates.</T></p>
          <p><T>A made-up log without any mistake in it is accepted today. Only test results signed by the test runner itself would stop that, and Xskill does not have those yet. This is why every card lists what it does not prove.</T></p>
        </div>
      </Section>
      <ClosingCta title="Watch the check fail" body="Change one field of a signed card in the live demo." primary={{ href: "/demo", label: "Open the live demo" }} secondary={{ href: "/how-it-works", label: "How it works" }} />
    </>
  );
}
