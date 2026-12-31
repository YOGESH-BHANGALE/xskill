import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { runWorkflow } from "@/agents/workflow";
import { EvidenceTrack } from "@/components/cards/evidence-track";
import { Completeness } from "@/components/evidence/completeness";
import { FlagList, toFlagRow } from "@/components/evidence/flag-list";
import { DemoLogins } from "@/components/forms/auth-forms";
import { ClosingCta, PageHero, Section } from "@/components/marketing/blocks";
import { PrivacyDemo } from "@/components/marketing/privacy-demo";
import { TamperLab } from "@/components/marketing/tamper-lab";
import { DemoTag, OutcomeStatus } from "@/components/shared/status";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getDemoRecord } from "@/lib/example";
import { isDemoMode } from "@/lib/env";
import { translator } from "@/lib/i18n/dictionaries";
import { visitorLocale } from "@/lib/i18n/server";
import { DEMO_ACCOUNTS, type DemoKey } from "@/services/demo-accounts";
import { SCENARIOS, syntheticAdapter } from "@/services/sessions/adapters/synthetic";
import { EVENT_TYPES, type CardEvidence } from "@/types/domain";
import { T } from "@/lib/i18n/text";

export const metadata: Metadata = { title: "Live demo", description: "Change a signed card and watch verification fail. Compare three outcomes. See what each employer can see." };

const CASES = [{ ref: "demo-genuine", tab: "Complete evidence" }, { ref: "demo-missing", tab: "Missing result" }, { ref: "demo-suspicious", tab: "Repeated pattern" }, { ref: "demo-copied", tab: "Copied session" }];

export default async function DemoPage() {
  await connection();
  const locale = await visitorLocale();
  const t = translator(locale);
  const [record, results] = await Promise.all([
    getDemoRecord(),
    Promise.all(CASES.map(async (c) => {
      const s = SCENARIOS[c.ref]!;
      const { claims, events } = await runWorkflow({ rawEvents: s.events, task: s.task, consentedTypes: EVENT_TYPES, provider: null, findCopy: async (e) => syntheticAdapter.findCopy!(c.ref, e) });
      const claim = claims[0]!;
      const byId = new Map(events.map((e) => [e.eventId, e]));
      const evidence = claim.evidence.map((r): CardEvidence => { const e = byId.get(r.eventId)!; return { eventId: e.eventId, seq: e.seq, type: e.type, role: r.role, occurredAt: e.occurredAt, testId: e.data.testId, result: e.data.result }; });
      return { ...c, scenario: s, claim, evidence, total: events.length };
    })),
  ]);
  return (
    <>
      <PageHero title="Try to fool it" lead="Three demonstrations on synthetic data. The checks are the same ones the product uses.">
        <nav aria-label="On this page" className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-white">{[["#tamper", "Change a signed card"], ["#outcomes", "Three outcomes"], ["#privacy", "Two employers, one card"]].map(([href, label]) => <a key={href} href={href} className="underline decoration-[#2fb984] decoration-2 underline-offset-8 hover:text-white/80"><T>{label}</T></a>)}</nav>
      </PageHero>
      <Section id="tamper" title="Change a signed card" lead="This record is signed. Edit any part of it and the server checks it again."><TamperLab record={record} /></Section>
      <Section id="outcomes" tone="soft" title="Four sessions, three outcomes" lead="Each result below was produced by running the workflow when this page loaded.">
        <Tabs defaultValue={CASES[0]!.ref}>
          <TabsList className="h-auto flex-wrap">{results.map((r) => <TabsTrigger key={r.ref} value={r.ref} className="px-4 py-2"><T>{r.tab}</T></TabsTrigger>)}</TabsList>
          {results.map((r) => (
            <TabsContent key={r.ref} value={r.ref} className="mt-4 rounded-lg border bg-card">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b px-6 py-4"><div><h3 className="font-semibold"><T>{r.scenario.title}</T></h3><p className="text-sm text-muted-foreground"><T>{`${r.total} events read`}</T></p></div><div className="flex flex-wrap gap-2"><DemoTag /><OutcomeStatus outcome={r.claim.outcome} t={t} /></div></div>
              <div className="space-y-7 p-6">
                <div><p className="max-w-prose">{locale === "mr" && r.claim.summaryMr ? r.claim.summaryMr : r.claim.claimText}</p>{r.claim.claimText !== r.claim.draftedText && <p className="mt-2 text-sm text-muted-foreground"><T>Withdrawn wording: </T><s lang="en">{r.claim.draftedText}</s></p>}</div>
                <EvidenceTrack evidence={r.evidence} />
                {r.claim.missingItem && <div className="rounded-md border border-gold/30 bg-gold-soft px-4 py-3"><p className="text-sm font-medium text-gold">{t("claim.missing")}</p><p className="mt-0.5 text-ink"><T>{r.claim.missingItem}</T></p></div>}
                {r.claim.flags.length > 0 && <FlagList flags={r.claim.flags.map(toFlagRow)} />}
                <Completeness checks={r.claim.checks} />
              </div>
            </TabsContent>
          ))}
        </Tabs>
      </Section>
      <Section id="privacy" title="Two employers, one card" lead="A synthetic candidate shared a card with both employers, and their name and email with only the first.">
        {isDemoMode() ? <PrivacyDemo /> : <p className="max-w-prose text-muted-foreground"><T>Demo data is turned off on this site, so this check cannot run here. The rule is the same for real accounts: identity is returned only to an employer with a live permission, one field at a time. </T><Link href="/security" className="font-medium text-primary underline underline-offset-4"><T>Read how it is enforced</T></Link>.</p>}
      </Section>
      {isDemoMode() && <Section tone="soft" title="Walk through it yourself" lead="Sign in as any of these synthetic accounts."><DemoLogins className="max-w-2xl" accounts={(Object.keys(DEMO_ACCOUNTS) as DemoKey[]).map((key) => ({ key, label: DEMO_ACCOUNTS[key].label, about: DEMO_ACCOUNTS[key].about }))} /></Section>}
      <ClosingCta title="Use your own account" body="Demo sessions are available there too." primary={{ href: "/register", label: "Get Started" }} secondary={{ href: "/verify", label: "Verify a card" }} />
    </>
  );
}
