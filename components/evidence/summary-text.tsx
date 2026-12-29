"use client";

import { useState } from "react";
import { useTranslator } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";
import type { Locale } from "@/types/domain";

/** The same summary in either language. Starts in the reader's own. */
export function SummaryText({ en, mr, initial }: { en: string; mr: string; initial?: Locale }) {
  const { locale, t } = useTranslator();
  // A choice made here lasts until the interface language changes.
  const [choice, setChoice] = useState<{ under: Locale; lang: Locale }>();
  const lang = choice?.under === locale ? choice.lang : (initial ?? locale);
  const missing = lang === "mr" && !mr;
  return (
    <div className="mt-4">
      <div role="group" aria-label="Summary language" className="no-print inline-flex rounded-md border p-0.5 text-sm">
        {([["en", "English"], ["mr", "मराठी"]] as const).map(([v, label]) => (
          <button key={v} type="button" lang={v} aria-pressed={lang === v} onClick={() => setChoice({ under: locale, lang: v })}
            className={cn("rounded-sm px-2.5 py-0.5 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary", lang === v && "bg-ink text-white hover:text-white")}>{label}</button>
        ))}
      </div>
      <p lang={missing ? "en" : lang} className="mt-2.5 max-w-prose text-muted-foreground">{missing ? en : lang === "mr" ? mr : en}</p>
      {missing && <p lang="mr" className="mt-1 text-sm text-gold">{t("summary.noMarathi")}</p>}
    </div>
  );
}
