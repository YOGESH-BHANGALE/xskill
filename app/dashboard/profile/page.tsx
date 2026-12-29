import type { Metadata } from "next";
import { ProfileForm } from "@/components/forms/profile-form";
import { PageHeader } from "@/components/shared/page";
import { requirePageActor } from "@/lib/auth/session";
import { rows } from "@/lib/errors";
import { translator } from "@/lib/i18n/dictionaries";
import type { SharedIdentity } from "@/types/domain";
import { T } from "@/lib/i18n/text";

export const metadata: Metadata = { title: "Profile" };

export default async function ProfilePage() {
  const actor = await requirePageActor("candidate");
  const identity = await rows<SharedIdentity | null>(actor.db.from("candidate_identities").select("full_name, phone, location, college").eq("user_id", actor.id).maybeSingle());
  return (
    <>
      <PageHeader title={translator(actor.locale)("nav.profile")} lead={<><T>Employers know you as </T><span className="font-mono text-ink">{actor.handle}</span>.</>} />
      <ProfileForm email={actor.email} initial={{ headline: actor.headline ?? "", locale: actor.locale, full_name: identity?.full_name ?? "", phone: identity?.phone ?? "", location: identity?.location ?? "", college: identity?.college ?? "" }} />
    </>
  );
}
