import { FileSignature, Tags } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, PageHeader } from "@/components/shared/page";
import { OutcomeStatus, Status } from "@/components/shared/status";
import { Button } from "@/components/ui/button";
import { requirePageActor } from "@/lib/auth/session";
import { formatDate } from "@/lib/format";
import { translator } from "@/lib/i18n/dictionaries";
import { listCandidateSkills } from "@/services/evidence/queries";
import { T } from "@/lib/i18n/text";

export const metadata: Metadata = { title: "My skills" };

export default async function SkillsPage() {
  const actor = await requirePageActor("candidate");
  const t = translator(actor.locale);
  const skills = await listCandidateSkills(actor);
  const mr = actor.locale === "mr";
  return (
    <>
      <PageHeader title={t("skills.title")} lead={t("skills.lead")} />
      {skills.length === 0 ? (
        <EmptyState icon={Tags} title={t("skills.empty")} action={<Button asChild><Link href="/dashboard/sessions">{t("next.process.action")}</Link></Button>}>{t("skills.emptyBody")}</EmptyState>
      ) : (
        <ul className="divide-y overflow-hidden rounded-lg border bg-card">
          {skills.map((s) => (
            <li key={s.slug} className="grid gap-x-6 gap-y-3 px-5 py-5 md:grid-cols-[minmax(0,1fr)_auto_auto] md:items-center">
              <div>
                <h2 className="font-semibold">{mr ? s.name_mr : s.name}</h2>
                <p className="text-sm text-muted-foreground"><T>{s.description}</T></p>
                <p className="mt-1 text-sm text-muted-foreground"><T>{`${mr ? s.skill_categories.name_mr : s.skill_categories.name} · ${s.evidenceCount} evidence events · ${t("common.updated")} ${formatDate(s.updatedAt, actor.locale)}`}</T></p>
              </div>
              <div className="flex flex-wrap gap-2"><OutcomeStatus outcome={s.outcome} t={t} />{s.signed && <Status tone="info" icon={FileSignature}>{t("card.signed")}</Status>}</div>
              <Button asChild variant="outline" className="w-fit"><Link href={s.cardId ? `/dashboard/cards/${s.cardId}` : `/dashboard/sessions/${s.sessionId}`}><T>{s.cardId ? "Open card" : "See evidence"}</T></Link></Button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
