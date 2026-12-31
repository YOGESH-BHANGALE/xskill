import type { Metadata } from "next";
import { OrganisationForm } from "@/components/forms/organisation-form";
import { Definition, PageHeader, Panel } from "@/components/shared/page";
import { DemoTag } from "@/components/shared/status";
import { requirePageActor } from "@/lib/auth/session";
import { humanise } from "@/lib/format";
import { getOrganisation } from "@/services/permissions/service";
import { T } from "@/lib/i18n/text";

export const metadata: Metadata = { title: "Organisation profile" };
const STATUS = { pending: "Waiting for an administrator to confirm it.", verified: "Confirmed. You can search and ask for access.", suspended: "Suspended by an administrator." };

export default async function OrganisationPage() {
  const org = await getOrganisation(await requirePageActor("recruiter"));
  return (
    <>
      <PageHeader title={org ? "Organisation profile" : "Set up your organisation"} lead={org ? STATUS[org.status] : "Candidates see this when you ask for access."} actions={org?.is_demo && <DemoTag />} />
      {!org || (org.isOwner && org.status !== "suspended") ? (
        <Panel><OrganisationForm submit={org ? "Save changes" : "Create organisation"} confirmed={org?.status === "verified"} initial={org ? { name: org.name, website: org.website ?? "", industry: org.industry ?? "", description: org.description ?? "" } : undefined} /></Panel>
      ) : (
        <Panel title={org.name}>
          <Definition items={[{ label: "Status", value: humanise(org.status) }, { label: "Website", value: org.website ?? "Not set" }, { label: "Industry", value: org.industry ?? "Not set" }, { label: "Description", value: org.description ?? "Not set" }]} />
          <p className="mt-5 text-sm text-muted-foreground"><T>{org.status === "suspended" ? "An administrator has paused access for this organisation." : "Only the owner of the organisation can change these details."}</T></p>
        </Panel>
      )}
    </>
  );
}
