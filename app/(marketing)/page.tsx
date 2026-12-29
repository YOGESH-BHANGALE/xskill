import { ArrowRight, Building2, EyeOff, FileSearch, Gavel, History, ListFilter, Lock, MessageSquareText, QrCode, ScanSearch, UserCheck } from "lucide-react";
import Link from "next/link";
import { EvidenceGraph } from "@/components/cards/evidence-graph";
import { SkillRecord } from "@/components/cards/skill-record";
import { ClosingCta, Container, PointList, Section } from "@/components/marketing/blocks";
import { OutcomeTable } from "@/components/marketing/outcomes";
import { ProcessDiagram } from "@/components/marketing/process";
import { Settle } from "@/components/marketing/reveal";
import { ResultStatus } from "@/components/shared/status";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { getExampleCard } from "@/lib/example";

const FAQ = [
  ["Does a valid signature prove that the person did the work?", "No. It proves that the record has not changed since the issuer signed it. The evidence shows what happened in a session. It does not independently prove who was at the keyboard, and every card says so."],
  ["What does Xskill read from my session?", "Only the event types you tick on the consent form, such as test results or edit sizes. Code, file names, commit messages and error text are never stored."],
  ["Does AI decide whether my skill is verified?", "No. Fixed rules check the evidence, and a person looks at anything the rules cannot settle. AI may help phrase the summary. Wording that mentions something outside the evidence is refused."],
  ["What happens if I am flagged by mistake?", "A flag is a question, not a verdict. You see the exact reason and events, you can add context, and a reviewer decides. If you disagree, a different reviewer handles your appeal."],
  ["Can an employer see my name or college?", "Not unless you grant it to that employer, field by field. You can set an end date or switch it off at any time. College is never used in search or ranking."],
  ["Is Xskill connected to Rings or other live tools?", "Not yet. This release runs on clearly labelled synthetic sessions. The connection point for Rings is ready, but no live link exists and the product does not claim one."],
] as const;

export default async function HomePage() {
  const { payload, record, check } = await getExampleCard();
  const status = <ResultStatus result={check.valid ? "valid" : "invalid_signature"} />;
  return (
    <>
      <section className="bg-ink text-white">
        <Container className="grid items-center gap-12 pt-14 pb-20 lg:grid-cols-[1fr_1.05fr] lg:pt-20 lg:pb-28">
          <div>
            <h1 className="text-[2.6rem] leading-[1.06] font-semibold tracking-[-0.03em] text-white sm:text-6xl">Your Skills Should Be Proven, Not Just Claimed.</h1>
            <p className="mt-6 max-w-lg text-lg text-white/75">Xskill turns evidence from a real work session into a signed skill card. A recruiter can check it in under a minute, and your name stays private until you share it.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg" className="bg-[#2fb984] text-ink hover:bg-[#48c896]"><Link href="/register">Get Started<ArrowRight aria-hidden /></Link></Button>
              <Button asChild size="lg" variant="outline" className="border-white/30 bg-transparent text-white hover:bg-white/10 hover:text-white"><Link href="/how-it-works">See How It Works</Link></Button>
            </div>
          </div>
          <Settle>
            <SkillRecord title={payload.title} claim={payload.claim} evidence={payload.evidence} issuer={payload.issuer} status={status} verified={check.valid} version={payload.version} issuedAt={payload.issuedAt} hash={record.payloadHash} identity="Hidden" synthetic />
          </Settle>
        </Container>
      </section>

      <Section title="How Xskill works" lead="Eight steps from a work session to a card someone else can check."><ProcessDiagram /></Section>

      <Section tone="soft" title="Built for the person doing the work" lead="You decide what is read, what is claimed and who sees it.">
        <PointList items={[
          { icon: FileSearch, title: "Show the work, not a title", body: "A card points to what happened: the test that failed, the change you made, the test that passed." },
          { icon: Lock, title: "Private by default", body: "Your name, email and college are stored apart from your cards and never appear on them." },
          { icon: MessageSquareText, title: "You approve every word", body: "Read the draft in English or Marathi. Reject it or ask for a correction before anything is signed." },
          { icon: Gavel, title: "A person, when it matters", body: "Unusual patterns go to a reviewer. You see why, you can respond, and you can appeal." },
        ]} />
      </Section>

      <Section title="Built for the person hiring" lead="Search by skill, then look at the evidence yourself.">
        <PointList items={[
          { icon: ListFilter, title: "Skill first", body: "Results are ordered by skill match and evidence. College and reputation are not in the index." },
          { icon: QrCode, title: "One scan to verify", body: "A link or QR code repeats the signature check each time it is opened. No account needed." },
          { icon: ScanSearch, title: "See why a skill is claimed", body: "Every claim lists its events, test results and checks, and what is still unknown." },
          { icon: Building2, title: "Ask before you know", body: "Request a name or email when you want to talk. The candidate chooses which fields you get." },
        ]} />
      </Section>

      <Section tone="soft" title="Privacy is part of the design" lead="It is enforced in the database, not only on the screen.">
        <PointList columns={3} items={[
          { icon: UserCheck, title: "Consent comes first", body: "No event is fetched until consent is stored. If you decline, zero events are collected." },
          { icon: EyeOff, title: "Per-employer access", body: "Employer A can see your email while Employer B sees only the card." },
          { icon: History, title: "A record of every look", body: "The privacy centre lists which employer viewed which details, and when." },
        ]} />
        <Button asChild variant="link" className="mt-4 h-auto px-0 text-base"><Link href="/security">Read the security model<ArrowRight aria-hidden /></Link></Button>
      </Section>

      <Section title="Three possible outcomes" lead="Incomplete or unusual evidence is never presented as verified."><OutcomeTable /></Section>

      <Section tone="soft" title="What a recruiter sees" lead="The full example card, with its limits, and the path from skill to signature.">
        <SkillRecord title={payload.title} claim={payload.claim} evidence={payload.evidence} issuer={payload.issuer} status={status} verified={check.valid} version={payload.version} issuedAt={payload.issuedAt} hash={record.payloadHash} identity="Hidden" limitations={payload.limitations} synthetic headingLevel="h3" />
        <div className="mt-6 rounded-lg border bg-card p-5">
          <EvidenceGraph skills={["API Debugging", "Retry Handling"]} title={payload.title} evidence={payload.evidence} signed={{ version: payload.version, hash: record.payloadHash }} />
        </div>
        <p className="mt-4 text-sm text-muted-foreground">This card was built from an invented session by the same code the product uses, then signed with a temporary key and checked. <Link href="/demo" className="font-medium text-primary underline underline-offset-4">Try changing one field</Link> to see the check fail.</p>
      </Section>

      <Section title="Questions people ask">
        <Accordion type="single" collapsible className="max-w-3xl">
          {FAQ.map(([q, a]) => (
            <AccordionItem key={q} value={q}>
              <AccordionTrigger className="py-4 text-base">{q}</AccordionTrigger>
              <AccordionContent className="max-w-prose pb-5 text-base text-muted-foreground">{a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </Section>
      <ClosingCta title="Make your first skill card" body="Start with a synthetic session and see the whole process in a few minutes." primary={{ href: "/register", label: "Get Started" }} secondary={{ href: "/verify", label: "Verify a card" }} />
    </>
  );
}
