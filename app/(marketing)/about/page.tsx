import { FileText, GraduationCap, GitBranch, Link2, Lock, PenLine, ShieldCheck, UserRound } from "lucide-react";
import type { Metadata } from "next";
import { ClosingCta, PageHero, PointList, Section } from "@/components/marketing/blocks";
import { T } from "@/lib/i18n/text";

export const metadata: Metadata = { title: "About", description: "Why resumes and certificates are not enough on their own, and what Xskill does about it." };

export default function AboutPage() {
  return (
    <>
      <PageHero title="Hiring runs on claims. We think it should run on evidence." lead="Xskill exists for people who can do the work and find it hard to show, and for the people trying to find them." />
      <Section title="What goes wrong today" lead="Common signals each say something. None of them shows that a person can do a particular task.">
        <PointList columns={3} items={[
          { icon: FileText, title: "Resumes", body: "Written by the candidate, about the candidate. A recruiter has to trust the wording or test everything again." },
          { icon: GraduationCap, title: "Certificates and colleges", body: "They show that a course was completed or a place was won. They favour people who had access to both." },
          { icon: GitBranch, title: "Public repositories", body: "Useful, but much real work is private, and a repository rarely explains who solved what, or how." },
        ]} />
      </Section>
      <Section tone="soft" title="What Xskill adds" lead="A small, checkable record of something that actually happened.">
        <div className="grid gap-10 text-lg leading-relaxed text-muted-foreground md:grid-cols-2">
          <p><T>When someone debugs an issue, the work leaves a trail: a test fails, code changes, the same test passes. Xskill reads that trail with permission, links it to a plain statement, and checks that the statement goes no further than the evidence.</T></p>
          <p><T>The candidate approves the result and Xskill signs it. From then on, anyone with the link can confirm that the record is unchanged, see what it is based on, and read what it does not show.</T></p>
        </div>
      </Section>
      <Section title="How an evidence-backed record works">
        <PointList items={[
          { icon: Link2, title: "Every claim has references", body: "A statement without event IDs behind it cannot be created." },
          { icon: PenLine, title: "Limits are part of the record", body: "What the evidence cannot establish is written on the card and covered by the signature." },
          { icon: ShieldCheck, title: "Signed versions are permanent", body: "A correction creates a new version. The earlier one stays as it was." },
          { icon: UserRound, title: "People handle the unclear cases", body: "Software raises questions. A reviewer answers them, and their decision can be appealed." },
        ]} />
      </Section>
      <Section tone="soft" title="Privacy first, in practice" lead="Proof of skill should not cost someone their privacy.">
        <PointList items={[
          { icon: Lock, title: "Identity is stored separately", body: "Cards carry a random reference in place of a name. Identity sits in a restricted table that employers cannot query." },
          { icon: UserRound, title: "Sharing is specific", body: "A candidate shares chosen fields with one employer, for as long as they want, and can end it at any time." },
        ]} />
      </Section>
      <ClosingCta title="See it work" body="The live demo runs real checks on synthetic sessions." primary={{ href: "/demo", label: "Open the live demo" }} secondary={{ href: "/how-it-works", label: "How it works" }} />
    </>
  );
}
