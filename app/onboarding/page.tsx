import { EyeOff, FileSignature, FolderOpen, SlidersHorizontal, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { FinishOnboarding, RoleChoice } from "@/components/forms/onboarding-actions";
import { OrganisationForm } from "@/components/forms/organisation-form";
import { LanguageMenu } from "@/components/layout/app-nav";
import { Button } from "@/components/ui/button";
import { signOut } from "@/lib/auth/actions";
import { Logo } from "@/components/shared/logo";
import { getActor, homeFor } from "@/lib/auth/session";
import { getOrganisation } from "@/services/permissions/service";
import { T } from "@/lib/i18n/text";

export const metadata: Metadata = { title: "Welcome" };

function Steps({ items }: { items: { icon: LucideIcon; title: string; body: string }[] }) {
  return (
    <ol className="mb-8 divide-y border-y">
      {items.map((s) => <li key={s.title} className="flex gap-4 py-4"><s.icon className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden /><div><h2 className="font-semibold"><T>{s.title}</T></h2><p className="mt-0.5 text-muted-foreground"><T>{s.body}</T></p></div></li>)}
    </ol>
  );
}

export default async function OnboardingPage() {
  const actor = await getActor();
  if (!actor) redirect("/login");
  if (actor.roles.length > 0 && (actor.onboarded || actor.roles.every((r) => r === "admin" || r === "reviewer"))) redirect(homeFor(actor));
  const recruiter = actor.roles.includes("recruiter");
  const org = recruiter ? await getOrganisation(actor) : null;
  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-10 sm:py-16">
      <div className="flex flex-wrap items-center justify-between gap-2"><Logo /><div className="flex items-center"><LanguageMenu /><form action={signOut.bind(null, "local")}><Button type="submit" variant="ghost"><T>Sign out</T></Button></form></div></div>
      <main className="mt-12">
        {actor.roles.length === 0 ? (
          <>
            <h1 className="text-3xl font-semibold tracking-tight"><T>How will you use Xskill?</T></h1>
            <p className="mt-2 mb-8 text-lg text-muted-foreground"><T>This decides which area you see.</T></p>
            <RoleChoice />
          </>
        ) : recruiter && !org ? (
          <>
            <h1 className="text-3xl font-semibold tracking-tight"><T>Tell candidates who you are</T></h1>
            <p className="mt-2 mb-8 text-lg text-muted-foreground"><T>They see this name when you ask for access. An administrator confirms new organisations before they can search.</T></p>
            <OrganisationForm submit="Save and continue" />
          </>
        ) : recruiter ? (
          <>
            <h1 className="text-3xl font-semibold tracking-tight"><T>{`${org!.name} is set up`}</T></h1>
            <p className="mt-2 mb-8 text-lg text-muted-foreground"><T>{org!.status === "verified" ? "You can search right away." : "You can verify shared cards right away. Search opens once an administrator has confirmed your organisation."}</T></p>
            <Steps items={[
              { icon: FolderOpen, title: "Search by skill", body: "Results show evidence and card status. No names." },
              { icon: FileSignature, title: "Open a card", body: "Its signature is checked each time." },
              { icon: EyeOff, title: "Ask for identity access", body: "The candidate decides what you may see." },
            ]} />
            <FinishOnboarding label="Go to your workspace" />
          </>
        ) : (
          <>
            <h1 className="text-3xl font-semibold tracking-tight"><T>Your first skill card takes three steps</T></h1>
            <p className="mt-2 mb-8 text-lg text-muted-foreground"><T>You appear as </T><span className="font-mono text-ink">{actor.handle}</span><T>. Your name and email stay hidden until you share them.</T></p>
            <Steps items={[
              { icon: FolderOpen, title: "Pick a work session", body: "Synthetic demo sessions are available, so you can try this without your own work." },
              { icon: SlidersHorizontal, title: "Choose what may be read", body: "Tick the event types and give consent. Nothing is read before that." },
              { icon: FileSignature, title: "Review, approve and sign", body: "Check the claim and its limits. Then share a link, a QR code, or access for one employer." },
            ]} />
            <FinishOnboarding label="Choose a session" />
          </>
        )}
      </main>
    </div>
  );
}
