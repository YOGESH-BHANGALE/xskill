import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/marketing/legal";

export const metadata: Metadata = { title: "Privacy policy", description: "What Xskill stores, why, who can see it and how to remove it." };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy policy" lead="What Xskill stores, why, who can see it, and how you remove it." sections={[
      { title: "What is stored", body: (
        <ul>
          <li>Your account: email address, a protected form of your password, and your language.</li>
          <li>If you sign in with Google: the name and email address on your Google account. Google also sends an account number and the address of your profile picture. These stay with the sign-in service, and Xskill does not use them.</li>
          <li>Identity details you enter: full name, and if you choose, phone, location and college. They are kept apart from everything else.</li>
          <li>Work sessions: title and times. For GitHub, the title contains the name of the repository and the check. After you give consent, also the event types you agreed to, such as a test result or the number of lines changed.</li>
          <li>Claims, cards, consent answers, reviews, and permissions you give to employers.</li>
          <li>For employers: organisation details, searches of cards they open, and access requests.</li>
          <li>A record of important actions, and short-lived counters that limit repeated requests. The counters use a coded form of your network address.</li>
        </ul>) },
      { title: "What is not stored", body: <p>Source code, commit messages, file names, command arguments and error messages are removed before anything is saved. If you decline consent, no events are collected.</p> },
      { title: "GitHub", body: <><p>If you connect GitHub, Xskill keeps your public username and account number. It reads public repositories only and never receives your GitHub password or a token.</p><p>GitHub activity is public. Someone could compare the times on a signed card with your public activity and work out who you are.</p></> },
      { title: "How it is used", body: <p>To create, sign and check skill cards, to let you share them, to handle reviews and appeals, and to keep the service secure. Data is not sold and is not used for advertising. College is never used to rank candidates.</p> },
      { title: "Who can see it", body: (
        <ul>
          <li>Anyone with a share link sees the card, without your identity.</li>
          <li>Confirmed employers can find cards that you choose to list.</li>
          <li>An employer sees only the identity details you shared with that employer, until the permission ends. Each time they open them is recorded for you.</li>
          <li>A reviewer sees the evidence and context for a case assigned to them.</li>
          <li>Administrators manage accounts and see email addresses. The application does not show them your other identity details or your evidence.</li>
        </ul>) },
      { title: "Services that process data", body: <p>The database and sign-in run on Supabase, and the website runs on its hosting provider. If the operator turns on an AI provider, it receives the fixed wording of a claim and the events you agreed to: their types, IDs, results, times apart, line counts, error codes, exit codes, and the kinds of commands and inspections. It does not receive your name, contact details, messages to reviewers or code. This site can use Groq for this. The page of each session says whether AI was used.</p> },
      { title: "Cookies", body: <p>One set of cookies keeps you signed in, and one remembers your language. There are no advertising or tracking cookies.</p> },
      { title: "How long it is kept", body: <><p>Data stays until you delete it or close your account. You can delete a session and its evidence at any time. If a reviewer rejected a claim from it, a coded marker stays until you close your account, so that the same work cannot be submitted again to avoid the decision.</p><p>Closing your account removes your login, identity details, sessions and evidence. Cards that were signed are marked as revoked and kept without your identity, so that a person checking an old link gets a truthful answer. The action record keeps reference numbers, not names.</p></> },
      { title: "Your choices", body: <p>You can see and change your details, withdraw permissions, revoke cards and links, and delete your data in the <Link href="/dashboard/privacy" className="font-medium text-primary underline underline-offset-4">privacy centre</Link> and in Settings. For anything else, including a copy of your data, contact the operator. Depending on where you live, you may also be able to complain to a data protection authority.</p> },
      { title: "Changes", body: <p>The date at the top changes when this policy does. If the consent wording changes, you are asked again for each new session.</p> },
    ]} />
  );
}
