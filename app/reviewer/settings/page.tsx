import type { Metadata } from "next";
import { AccountSettings } from "@/components/dashboard/account-settings";
import { Definition, PageHeader, Panel } from "@/components/shared/page";
import { requirePageActor } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Settings" };

export default async function ReviewerSettingsPage() {
  const actor = await requirePageActor("reviewer");
  return (
    <>
      <PageHeader title="Settings" />
      <div className="max-w-2xl space-y-6">
        <Panel title="Account"><Definition items={[{ label: "Email", value: actor.email }, { label: "Reference", value: <span className="font-mono">{actor.handle}</span> }]} /></Panel>
        <AccountSettings hasPassword={actor.hasPassword} deletes="Your login is erased. Decisions you made stay in the review history without your name." />
      </div>
    </>
  );
}
