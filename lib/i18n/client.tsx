"use client";

import { createContext, use, type ReactNode } from "react";
import type { Locale } from "@/types/domain";
import { translator } from "./dictionaries";

const LocaleContext = createContext<Locale>("en");
export function LocaleProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <LocaleContext value={locale}>{children}</LocaleContext>;
}
export function useTranslator() {
  const locale = use(LocaleContext);
  return { locale, t: translator(locale) };
}
