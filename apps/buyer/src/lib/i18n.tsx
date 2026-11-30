"use client";

import {
  categoryLabels,
  deskLabel,
  intlTag,
  localeFromPlace,
  localeLabel,
  messages,
  readBrowserPlace,
  roleLabels,
  type AppLocale,
  type MessageKey,
} from "@farmer/shared";
import { createContext, useContext, useEffect, useMemo, useState } from "react";

export type Locale = AppLocale;
export type CopyKey = MessageKey;
export { localeLabel };

const KEY = "buyer.locale";
const CHOICE = "buyer.locale.user";

const I18nContext = createContext<{
  locale: Locale;
  offered: Locale[];
  placeState: string | null;
  setLocale: (locale: Locale) => void;
  t: (key: CopyKey) => string;
  category: (key: string) => string;
  role: (key: string) => string;
} | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("en");
  const [offered, setOffered] = useState<Locale[]>(["en"]);
  const [placeState, setPlaceState] = useState<string | null>(null);

  useEffect(() => {
    let cancel = false;
    const stored = localStorage.getItem(KEY);
    const userChose = localStorage.getItem(CHOICE) === "1";
    void readBrowserPlace().then((result) => {
      if (cancel) return;
      const state = "state" in result ? result.state : null;
      const next = localeFromPlace(state, stored, userChose);
      setPlaceState(state);
      setOffered(next.offered);
      setLocaleState(next.locale);
    });
    return () => {
      cancel = true;
    };
  }, []);

  useEffect(() => {
    document.documentElement.lang = intlTag(locale);
    document.title = deskLabel(locale, "desk");
  }, [locale]);

  const value = useMemo(() => {
    const setLocale = (next: Locale) => {
      localStorage.setItem(KEY, next);
      localStorage.setItem(CHOICE, "1");
      setLocaleState(next);
    };
    return {
      locale,
      offered,
      placeState,
      setLocale,
      t: (key: CopyKey) => messages[locale][key],
      category: (key: string) => categoryLabels[locale][key as keyof (typeof categoryLabels)["en"]] ?? key,
      role: (key: string) => roleLabels[locale][key as keyof (typeof roleLabels)["en"]] ?? key,
    };
  }, [locale, offered, placeState]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const value = useContext(I18nContext);
  if (!value) throw new Error("I18nProvider missing");
  return value;
}
