import type { Metadata } from "next";
import Link from "next/link";
import { ClosingCta, PageHero, Section } from "@/components/marketing/blocks";
import { OutcomeTable } from "@/components/marketing/outcomes";
import { ProcessDiagram } from "@/components/marketing/process";
import { T } from "@/lib/i18n/text";

export const metadata: Metadata = { title: "How it works", description: "From a work session to a signed skill card, step by step." };

const AGENTS = [
  ["Evidence", "Finds the events that relate to the task and names what is missing. It can only choose from events that exist."],
  ["Authenticity", "Looks for replayed, copied, evenly timed or padded activity. Each flag gives a reason, its uncertainty and a possible innocent explanation."],
  ["Investigator", "An AI model, when one is switched on. It chooses which parts of the record to look at, says what it saw and words one small question for the candidate. It cannot change the result."],
  ["Skill", "Puts the claim into plain English and Marathi. AI wording is refused if it adds a number, ID or outcome that is not in the evidence."],
  ["Validation", "Applies fixed rules: is there a test, did it fail, was there an edit, did the same test pass, is the order right."],
] as const;

export default function HowItWorksPage() {
  return (
    <>
      <PageHero title="From a work session to a card you can check" lead="Candidates stay in control at two points: before anything is read, and before anything is signed." />
      <Section title="The eight steps"><ProcessDiagram /></Section>
      <Section tone="soft" title="Five agents, one rule" lead="Software can describe evidence. It can never create it.">
        <dl className="divide-y border-y">
          {AGENTS.map(([name, body]) => <div key={name} className="grid gap-x-8 gap-y-1 py-5 md:grid-cols-[180px_1fr]"><dt className="font-semibold text-ink"><T>{name}</T></dt><dd className="max-w-2xl text-muted-foreground"><T>{body}</T></dd></div>)}
        </dl>
        <p className="mt-6 max-w-2xl text-muted-foreground"><T>The agents run as one LangGraph workflow. It pauses, and stays paused, until a person answers: the candidate for a missing item or an approval, or a reviewer for an unusual pattern.</T></p>
        <Link href="/accuracy" className="mt-4 inline-block font-medium text-primary underline underline-offset-4"><T>See what the checks get right and wrong</T></Link>
      </Section>
      <Section title="What can come out"><OutcomeTable /></Section>
      <Section tone="soft" title="What verification proves, and what it does not">
        <div className="grid gap-8 md:grid-cols-2">
          <div className="border-t-2 border-primary pt-5"><h3 className="font-semibold"><T>It proves</T></h3><p className="mt-2 text-muted-foreground"><T>The record was signed with the issuer&apos;s key, and no field has changed since. The listed events were present in the session when it was processed.</T></p></div>
          <div className="border-t-2 border-gold pt-5"><h3 className="font-semibold"><T>It does not prove</T></h3><p className="mt-2 text-muted-foreground"><T>Who was at the keyboard, that every underlying event was honest, or that the person will perform the same way on a different task.</T></p></div>
        </div>
      </Section>
      <ClosingCta title="Watch the check fail" body="Change one field of a signed card in the live demo." primary={{ href: "/demo", label: "Open the live demo" }} secondary={{ href: "/register", label: "Get Started" }} />
    </>
  );
}
