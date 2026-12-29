"use client";

import { createContext, use, type ReactNode } from "react";
import type { Locale } from "@/types/domain";
import { translator } from "./dictionaries";
import type { Messages } from "./translate";

const LocaleContext = createContext<{ locale: Locale; messages: Messages | null }>({ locale: "en", messages: null });

/** `messages` is null for English, so English readers never download the Marathi text. */
export function LocaleProvider({ locale, messages, children }: { locale: Locale; messages: Messages | null; children: ReactNode }) {
  return <LocaleContext value={{ locale, messages }}>{children}</LocaleContext>;
}
export function useTranslator() {
  const { locale } = use(LocaleContext);
  return { locale, t: translator(locale) };
}
export const useMessages = () => use(LocaleContext).messages;
