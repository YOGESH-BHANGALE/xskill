import type { Metadata } from "next";
import { PlatformForm } from "@/components/admin/platform-form";
import { AccountSettings } from "@/components/dashboard/account-settings";
import { Definition, PageHeader, Panel } from "@/components/shared/page";
import { requirePageActor } from "@/lib/auth/session";
import { env, isDemoMode } from "@/lib/env";
import { readSetting } from "@/services/ai/settings";

export const metadata: Metadata = { title: "System settings" };

export default async function AdminSettingsPage() {
  const actor = await requirePageActor("admin");
  const p = await readSetting("platform", { defaultCardExpiryDays: 365, registrationOpen: true });
  return (
    <>
      <PageHeader title="System settings" />
      <div className="max-w-2xl space-y-6">
        <Panel title="Platform"><PlatformForm days={p.defaultCardExpiryDays} open={p.registrationOpen} /></Panel>
        <Panel title="Set by the server environment"><Definition items={[{ label: "Issuer name", value: env().ISSUER_NAME }, { label: "Site address", value: env().NEXT_PUBLIC_SITE_URL }, { label: "Demo mode", value: isDemoMode() ? "On" : "Off" }]} /></Panel>
        <AccountSettings hasPassword={actor.hasPassword} deletes="Your login is erased. Another administrator must exist first." />
      </div>
    </>
  );
}
