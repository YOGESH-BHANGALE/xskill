import { FileCheck2, MessageSquareText, Search, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { FinishOnboarding, RoleChoice } from "@/components/forms/onboarding-actions";
import { OrganisationForm } from "@/components/forms/organisation-form";
import { JOURNEY } from "@/components/shared/journey";
import { Logo } from "@/components/shared/logo";
import { getActor, homeFor } from "@/lib/auth/session";
import { getOrganisation } from "@/services/permissions/service";
import { T } from "@/lib/i18n/text";

export const metadata: Metadata = { title: "Welcome" };

function Steps({ items }: { items: { icon: LucideIcon; title: string; body: string }[] }) {
  return (
    <ol className="mb-8 space-y-3">
      {items.map((s, i) => (
        <li key={s.title} className="flex gap-4 rounded-lg border bg-card p-5">
          <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary"><s.icon className="size-5" aria-hidden /></span>
          <div><h2 className="font-semibold"><span aria-hidden>{i + 1}. </span><T>{s.title}</T></h2><p className="mt-0.5 text-muted-foreground"><T>{s.body}</T></p></div>
        </li>
      ))}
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
    <div className="min-h-dvh bg-linear-to-b from-primary-soft to-background">
      <div className="mx-auto w-full max-w-2xl px-4 py-8 sm:py-14">
        <Logo />
        <main className="mt-8 rounded-xl border bg-background p-6 shadow-record sm:mt-10 sm:p-10">
          {actor.roles.length === 0 ? (
            <>
              <h1 className="text-3xl font-semibold tracking-tight"><T>How will you use Xskill?</T></h1>
              <p className="mt-2 mb-8 text-lg text-muted-foreground"><T>Choose one to start.</T></p>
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
                { icon: Search, title: "Search by skill", body: "You see the work people did, not their names." },
                { icon: FileCheck2, title: "Open a card", body: "We check for you that nobody has changed it." },
                { icon: MessageSquareText, title: "Ask for a name", body: "Send a short message. The candidate decides what you may see." },
              ]} />
              <FinishOnboarding label="Go to your workspace" />
            </>
          ) : (
            <>
              <h1 className="text-3xl font-semibold tracking-tight"><T>Your first skill card takes three steps</T></h1>
              <p className="mt-2 mb-8 text-lg text-muted-foreground"><T>Your name and email stay hidden until you share them. Others see only this code: </T><span className="font-mono text-ink">{actor.handle}</span></p>
              <Steps items={JOURNEY} />
              <FinishOnboarding label="Choose a session" />
            </>
          )}
        </main>
      </div>
    </div>
  );
}
