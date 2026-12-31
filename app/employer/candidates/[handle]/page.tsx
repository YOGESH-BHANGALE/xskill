import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader, Panel } from "@/components/shared/page";
import { CardStatus, DemoTag } from "@/components/shared/status";
import { Button } from "@/components/ui/button";
import { requirePageActor } from "@/lib/auth/session";
import { formatDate, plural } from "@/lib/format";
import { translator } from "@/lib/i18n/dictionaries";
import { orNotFound } from "@/lib/ids";
import { skillNames } from "@/lib/skill-names";
import { requirePageOrg } from "@/services/employer";
import { getCandidateForEmployer } from "@/services/permissions/service";
import { T } from "@/lib/i18n/text";

export const metadata: Metadata = { title: "Candidate" };

export default async function CandidatePage({ params }: PageProps<"/employer/candidates/[handle]">) {
  const { handle } = await params;
  const actor = await requirePageActor("recruiter");
  const org = await requirePageOrg(actor);
  if (org.status === "suspended") notFound();
  const [c, names] = await Promise.all([orNotFound(getCandidateForEmployer(actor, handle)), skillNames(actor.db)]);
  const t = translator("en");
  const skills = [...new Set(c.cards.filter((k) => k.status === "signed").flatMap((k) => k.skillSlugs))];
  return (
    <>
      <PageHeader back={{ href: "/employer/discover", label: "Find people" }} title={<span className="font-mono">{c.handle}</span>} lead={c.headline ?? "The name is hidden. This code stands for the candidate."} actions={c.isDemo && <DemoTag />} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <Panel title="Cards you can see" bodyClassName="p-0">
          <ul className="divide-y">
            {c.cards.map((k) => (
              <li key={k.cardId} className="flex flex-wrap items-start justify-between gap-4 px-5 py-5">
                <div className="min-w-0 flex-1 basis-72">
                  <div className="flex flex-wrap items-center gap-3"><h3 className="font-semibold"><T>{k.title}</T></h3><CardStatus status={k.status} t={t} /></div>
                  <p lang="en" className="mt-1.5 max-w-prose text-sm">{k.claim}</p>
                  <p className="mt-2 text-sm text-muted-foreground"><T>{`${plural(k.evidenceCount, "evidence event")} · version ${k.version} · signed ${formatDate(k.signedAt)}`}</T></p>
                </div>
                <Button asChild><Link href={`/employer/cards/${k.cardId}`} aria-label={`Open card: ${k.title}`}><T>Open card</T></Link></Button>
              </li>
            ))}
          </ul>
        </Panel>
        <aside className="space-y-6">
          <Panel title="Skills with evidence"><ul className="space-y-1.5 text-sm">{skills.map((s) => <li key={s}><T>{names.get(s) ?? s}</T></li>)}{skills.length === 0 && <li className="text-muted-foreground"><T>None right now</T></li>}</ul></Panel>
          <Panel title="Identity"><p className="text-sm text-muted-foreground"><T>{c.cards.some((k) => k.identityFields.length) ? "Some details are shared with you. Open the card to see them." : "Hidden. Open a card to ask for access."}</T></p></Panel>
        </aside>
      </div>
    </>
  );
}
