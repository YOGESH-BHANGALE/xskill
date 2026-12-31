import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import type { Metadata, Viewport } from "next";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { LocaleProvider } from "@/lib/i18n/client";
import { messagesFor, visitorLocale } from "@/lib/i18n/server";
import { AttributeText } from "@/lib/i18n/text";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: { default: "Xskill | Real work. Verified skills.", template: "%s | Xskill" },
  description: "Turn evidence from real work sessions into signed skill cards that recruiters can verify. Your identity stays private until you share it.",
  openGraph: { type: "website", siteName: "Xskill" },
};
export const viewport: Viewport = { themeColor: "#0d1b2a" };

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const locale = await visitorLocale();
  const messages = messagesFor(locale);
  return (
    <html lang={locale} className={`${GeistSans.variable} ${GeistMono.variable} h-full`}>
      <body className="flex min-h-full flex-col">
        <LocaleProvider locale={locale} messages={messages}>
          {messages && <AttributeText messages={messages} />}
          <TooltipProvider delayDuration={200}>{children}</TooltipProvider>
        </LocaleProvider>
        <Toaster position="bottom-right" />
      </body>
    </html>
  );
}
