import { ArrowRight, BadgeCheck, EyeOff, Hand, Search, UserCheck, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { ClosingCta, Container, PointList, Section } from "@/components/marketing/blocks";
import { SimpleExampleCard } from "@/components/marketing/example-card";
import { Faq } from "@/components/marketing/faq";
import { JourneySteps } from "@/components/marketing/journey-steps";
import { Settle } from "@/components/marketing/reveal";
import { Button } from "@/components/ui/button";
import { getExampleCard } from "@/lib/example";
import { visitorLocale } from "@/lib/i18n/server";
import { T } from "@/lib/i18n/text";

const CHOICES: { href: string; icon: LucideIcon; title: string; body: string; strong?: boolean }[] = [
  { href: "/register", icon: BadgeCheck, title: "I want to show my skills", body: "Make a card from my own work", strong: true },
  { href: "/register?role=recruiter", icon: Search, title: "I want to check or find people", body: "Search by skill and see the proof" },
];
const QUESTIONS = [
  ["Do I need my own project to try it?", "No. There are ready-made demo sessions, clearly labelled as invented. You can also connect GitHub for public repositories you own. Rings is not connected yet."],
  ["What does Xskill read from my work?", "Only the kinds of events you agree to, such as test results or the size of a change. Your code, file names and messages are never stored."],
  ["Can an employer see my name or college?", "Not unless you grant it to that employer, field by field. You can set an end date or switch it off at any time. College is never used in search or ranking."],
  ["Does a valid card prove who did the work?", "No. It proves that nobody has changed the card since it was signed. It cannot prove who was at the keyboard, and every card says so."],
] as const;

export default async function HomePage() {
  const example = await getExampleCard();
  const marathi = (await visitorLocale()) === "mr";
  return (
    <>
      <section className="bg-linear-to-b from-primary-soft via-mint to-background">
        <Container className="grid items-center gap-12 pt-12 pb-16 lg:grid-cols-[1.15fr_1fr] lg:gap-16 lg:pt-20 lg:pb-24">
          <div>
            <h1 className="text-[2.6rem] leading-[1.08] font-semibold tracking-[-0.03em] sm:text-6xl"><T>Show what you can really do.</T></h1>
            <p className="mt-5 max-w-xl text-lg text-muted-foreground sm:text-xl"><T>Xskill turns your real work into a skill card. You share a link, and an employer sees the proof, not just a claim.</T></p>
            <ul className="mt-8 grid max-w-xl gap-3">
              {CHOICES.map((c) => (
                <li key={c.href}>
                  <Link href={c.href} className={`group flex items-center gap-4 rounded-xl border p-4 shadow-soft transition hover:-translate-y-0.5 hover:shadow-record focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none sm:p-5 ${c.strong ? "border-primary bg-primary text-white" : "bg-card text-ink"}`}>
                    <span className={`grid size-12 shrink-0 place-items-center rounded-lg ${c.strong ? "bg-white/15" : "bg-primary-soft text-primary"}`}><c.icon className="size-6" aria-hidden /></span>
                    <span className="min-w-0 flex-1"><span className="block text-lg leading-snug font-semibold"><T>{c.title}</T></span><span className={`block text-sm sm:text-base ${c.strong ? "text-white/90" : "text-muted-foreground"}`}><T>{c.body}</T></span></span>
                    <ArrowRight className="size-5 shrink-0 transition-transform group-hover:translate-x-1" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-5 text-muted-foreground"><T>Have a card link? </T><Link href="/verify" className="font-medium text-primary underline underline-offset-4"><T>Check it here</T></Link></p>
          </div>
          <Settle>
            <SimpleExampleCard example={example} marathi={marathi} />
            <p className="mt-4 text-center text-sm text-muted-foreground"><T>An example made from an invented session.</T></p>
          </Settle>
        </Container>
      </section>

      <Section title="How it works" lead="Three steps. You decide at every one of them.">
        <JourneySteps />
        <Button asChild variant="link" className="mt-6 h-auto px-0 text-base"><Link href="/how-it-works"><T>See it in more detail</T><ArrowRight aria-hidden /></Link></Button>
      </Section>

      <Section tone="soft" title="Safe for you, clear for employers">
        <PointList columns={3} items={[
          { icon: Hand, title: "Nothing without your yes", body: "Nothing is read until you agree, and nothing is signed until you approve it." },
          { icon: EyeOff, title: "Your name stays hidden", body: "A card shows the work, not your name, email or college. You choose who sees more." },
          { icon: UserCheck, title: "No guessing", body: "If the proof is missing or looks unusual, the card says so and a person can look at it." },
        ]} />
      </Section>

      <Section title="Questions people ask"><Faq items={QUESTIONS} /></Section>
      <ClosingCta title="Make your first skill card" body="Try it with a demo session first. You do not need any work of your own." primary={{ href: "/register", label: "Get started" }} secondary={{ href: "/demo", label: "Live demo" }} />
    </>
  );
}
