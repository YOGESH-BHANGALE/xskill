import { Columns2, FileSearch, KeyRound, ListFilter, ScrollText, ShieldCheck, TriangleAlert, UserSearch } from "lucide-react";
import type { Metadata } from "next";
import { ClosingCta, PageHero, PointList, Section } from "@/components/marketing/blocks";
import { ResultStatus, RESULTS } from "@/components/shared/status";
import type { VerificationResult } from "@/types/domain";
import { T } from "@/lib/i18n/text";

export const metadata: Metadata = { title: "For recruiters", description: "Search by skill, verify signatures and inspect the evidence behind each claim." };

export default function RecruitersPage() {
  return (
    <>
      <PageHero title="Find people by what they have done" lead="Search signed skill cards, check them in seconds, and ask for a name only when you want to talk." />
      <Section title="From search to conversation">
        <PointList items={[
          { icon: ListFilter, title: "Search by skill and evidence", body: "Filter by skill, category, card status and the kind of evidence behind it. College is not a filter and does not affect order." },
          { icon: ShieldCheck, title: "Verify every signature", body: "Each time you open a card its hash and signature are checked again against the public key registry." },
          { icon: FileSearch, title: "Open the evidence", body: "Follow the path from skill to claim to test result, with event IDs and times." },
          { icon: Columns2, title: "Compare two cards", body: "Put evidence, checks and limitations side by side. Neither candidate's identity is shown." },
          { icon: KeyRound, title: "Ask for identity access", body: "Say who you are and what you need. The candidate can share some fields, all of them or none." },
          { icon: ScrollText, title: "Keep your own history", body: "Every check your organisation makes is listed with its result and time." },
        ]} />
      </Section>
      <Section tone="soft" title="Seven results you may see" lead="Green appears only when the signature is valid and nothing else is outstanding.">
        <dl className="divide-y border-y">
          {(Object.keys(RESULTS) as VerificationResult[]).map((r) => (
            <div key={r} className="grid items-start gap-x-8 gap-y-2 py-4 sm:grid-cols-[200px_1fr]"><dt><ResultStatus result={r} /></dt><dd className="text-muted-foreground"><T>{RESULTS[r].detail}</T></dd></div>
          ))}
        </dl>
      </Section>
      <Section title="Read the limits too">
        <PointList items={[
          { icon: TriangleAlert, title: "Limitations are on the card", body: "Each card states what its evidence cannot show. Use it to decide what to ask in an interview." },
          { icon: UserSearch, title: "Pending means pending", body: "If a person is still reviewing a claim, the card says so, even if an earlier version was signed." },
        ]} />
      </Section>
      <ClosingCta title="Set up your organisation" body="An administrator confirms new organisations before they can search." primary={{ href: "/register?role=recruiter", label: "Create a recruiter account" }} secondary={{ href: "/verify", label: "Verify a card now" }} />
    </>
  );
}
