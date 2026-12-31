import type { Metadata } from "next";
import { AccountSettings } from "@/components/dashboard/account-settings";
import { LanguageMenu } from "@/components/layout/app-nav";
import { PageHeader, Panel } from "@/components/shared/page";
import { requirePageActor } from "@/lib/auth/session";
import { translator } from "@/lib/i18n/dictionaries";
import { T } from "@/lib/i18n/text";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const actor = await requirePageActor("candidate");
  const t = translator(actor.locale);
  return (
    <>
      <PageHeader title={t("nav.settings")} />
      <div className="max-w-2xl space-y-6">
        <Panel title={t("common.language")}><p className="mb-4 text-muted-foreground"><T>Changes the language of every page. Text on a signed card may be shown in translation, but the signature always covers the original wording. IDs never change.</T></p><LanguageMenu className="border border-input" /></Panel>
        <AccountSettings hasPassword={actor.hasPassword} deletes="Your identity, sessions, evidence and sharing permissions are erased. Signed cards are revoked and detached from you, so old links show a revoked card without saying whose it was." />
      </div>
    </>
  );
}
