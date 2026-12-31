import type { Metadata } from "next";
import Link from "next/link";
import { EvidenceGraph } from "@/components/cards/evidence-graph";
import { SkillRecord } from "@/components/cards/skill-record";
import { ClosingCta, PageHero, Section } from "@/components/marketing/blocks";
import { Faq } from "@/components/marketing/faq";
import { JourneySteps } from "@/components/marketing/journey-steps";
import { OutcomeTable } from "@/components/marketing/outcomes";
import { ProcessDiagram } from "@/components/marketing/process";
import { More } from "@/components/shared/more";
import { ResultStatus } from "@/components/shared/status";
import { getExampleCard } from "@/lib/example";
import { visitorLocale } from "@/lib/i18n/server";
import { T } from "@/lib/i18n/text";

export const metadata: Metadata = { title: "How it works", description: "From a work session to a signed skill card, step by step." };

const AGENTS = [
  ["Evidence", "Finds the events that relate to the task and names what is missing. It can only choose from events that exist."],
  ["Skill", "Puts the claim into plain English and Marathi. AI wording is refused if it adds a number, ID or outcome that is not in the evidence."],
  ["Authenticity", "Looks for replayed, evenly timed or padded activity. Each flag gives a reason, its uncertainty and a possible innocent explanation."],
  ["Validation", "Applies fixed rules: is there a test, did it fail, was there an edit, did the same test pass, is the order right."],
] as const;
const QUESTIONS = [
  ["Does AI decide whether my skill is verified?", "No. Fixed rules check the evidence, and a person looks at anything the rules cannot settle. AI may help phrase the summary. Wording that mentions something outside the evidence is refused."],
  ["What happens if I am flagged by mistake?", "A flag is a question, not a verdict. You see the exact reason and events, you can add context, and a reviewer decides. If you disagree, a different reviewer handles your appeal."],
] as const;

export default async function HowItWorksPage() {
  const { payload, record, check } = await getExampleCard();
  // The signed claim keeps its original wording. Marathi readers also get the stored Marathi summary.
  const marathi = (await visitorLocale()) === "mr" && <p className="mt-2 text-muted-foreground">{payload.summary.mr}</p>;
  return (
    <>
      <PageHero title="From your work to a card in three steps" lead="You stay in control twice: before anything is read, and before anything is signed." />
      <Section title="The three steps"><JourneySteps /></Section>
      <Section tone="soft" title="What can come out" lead="Incomplete or unusual evidence is never presented as verified."><OutcomeTable /></Section>
      <Section title="What verification proves, and what it does not">
        <div className="grid gap-5 md:grid-cols-2">
          <div className="rounded-xl border border-primary/25 bg-primary-soft p-6"><h3 className="font-semibold"><T>It proves</T></h3><p className="mt-2 text-foreground"><T>The record was signed with the issuer&apos;s key, and no field has changed since. The listed events were present in the session when it was processed.</T></p></div>
          <div className="rounded-xl border border-gold/25 bg-gold-soft p-6"><h3 className="font-semibold"><T>It does not prove</T></h3><p className="mt-2 text-foreground"><T>Who was at the keyboard, that every underlying event was honest, or that the person will perform the same way on a different task.</T></p></div>
        </div>
      </Section>
      <Section tone="soft" title="For the curious" lead="Open any part to see exactly what happens.">
        <div className="space-y-4">
          <More title="The eight steps" hint="Who does what, from first click to final check"><div className="pt-3 md:pb-10"><ProcessDiagram /></div></More>
          <More title="Four agents, one rule" hint="Software can describe evidence. It can never create it.">
            <dl className="divide-y">
              {AGENTS.map(([name, body]) => <div key={name} className="grid gap-x-8 gap-y-1 py-4 first:pt-0 last:pb-0 md:grid-cols-[180px_1fr]"><dt className="font-semibold text-ink"><T>{name}</T></dt><dd className="max-w-2xl text-muted-foreground"><T>{body}</T></dd></div>)}
            </dl>
          </More>
          <More title="A full example card" hint="With its limits, and the path from skill to signature">
            <SkillRecord title={payload.title} claim={payload.claim} summary={marathi} evidence={payload.evidence} issuer={payload.issuer} status={<ResultStatus result={check.valid ? "valid" : "invalid_signature"} />} verified={check.valid} version={payload.version} issuedAt={payload.issuedAt} hash={record.payloadHash} identity="Hidden" limitations={payload.limitations} synthetic headingLevel="h3" />
            <div className="mt-6"><EvidenceGraph skills={["API Debugging", "Retry Handling"]} title={payload.title} evidence={payload.evidence} signed={{ version: payload.version, hash: record.payloadHash }} /></div>
            <p className="mt-4 text-sm text-muted-foreground"><T>This card was built from an invented session by the same code the product uses, then signed with a temporary key and checked. </T><Link href="/demo" className="font-medium text-primary underline underline-offset-4"><T>Try changing one field</T></Link><T> to see the check fail.</T></p>
          </More>
        </div>
      </Section>
      <Section title="Questions people ask"><Faq items={QUESTIONS} /></Section>
      <ClosingCta title="Make your first skill card" body="Try it with a demo session first. You do not need any work of your own." primary={{ href: "/register", label: "Get started" }} secondary={{ href: "/demo", label: "Live demo" }} />
    </>
  );
}
