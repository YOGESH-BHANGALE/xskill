import { BadgeCheck, Eye, EyeOff, FileCheck2, Gavel, Languages, Link2, PenLine, Power, Share2, Trash2 } from "lucide-react";
import type { Metadata } from "next";
import { ClosingCta, PageHero, PointList, Section } from "@/components/marketing/blocks";

export const metadata: Metadata = { title: "For candidates", description: "Show what you can do with evidence from your own work, and stay private while you do it." };

export default function CandidatesPage() {
  return (
    <>
      <PageHero title="Let your work speak before your resume does" lead="Pick a session you are proud of. Xskill turns it into a card that shows what you did and leaves out who you are." />
      <Section title="Proving a real skill">
        <PointList items={[
          { icon: FileCheck2, title: "Start from something you solved", body: "A session with a failing test, a change and a passing test is enough for a first card." },
          { icon: Link2, title: "Evidence becomes a claim", body: "Xskill links events to a plain statement. If a result is missing, it asks for the smallest thing that would settle it." },
          { icon: PenLine, title: "You have the last word", body: "Approve the draft, reject it, or ask for different wording. Nothing is signed without you." },
          { icon: Languages, title: "English or Marathi", body: "Read your summaries in either language. Test names and IDs stay exactly as they are." },
        ]} />
      </Section>
      <Section tone="soft" title="Your identity, on your terms">
        <PointList items={[
          { icon: EyeOff, title: "Hidden from the start", body: "Your cards show a reference code. No name, email or college." },
          { icon: Share2, title: "Share with one employer at a time", body: "Choose the card, the fields and an end date. Other employers see nothing new." },
          { icon: Eye, title: "See who looked", body: "The privacy centre shows each time an employer opened your identity details." },
          { icon: Power, title: "Switch it off", body: "Ending access takes effect at once, for that employer only. You can also revoke a link or a whole card." },
        ]} />
      </Section>
      <Section title="When something looks wrong">
        <PointList columns={3} items={[
          { icon: Gavel, title: "Flags come with reasons", body: "You see the pattern, the events and what an innocent explanation could be. Then you can add your side." },
          { icon: BadgeCheck, title: "Appeals go to someone new", body: "The reviewer who made a decision cannot handle the appeal against it." },
          { icon: Trash2, title: "Corrections and deletion", body: "A correction becomes a new signed version. You can delete a session or your whole account whenever you like." },
        ]} />
      </Section>
      <ClosingCta title="Try it with a synthetic session" body="You can see the whole process before using any work of your own." primary={{ href: "/register", label: "Create an account" }} secondary={{ href: "/security", label: "How your data is protected" }} />
    </>
  );
}
