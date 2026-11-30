import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  categoryLabels,
  localeFromPlace,
  localeLabel,
  messages,
  roleLabels,
  type AppLocale,
  type MessageKey,
} from "@farmer/shared";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { readDevicePlace } from "./place";

export type Locale = AppLocale;
export type CopyKey = MessageKey;
export { localeLabel };

const KEY = "farmer.mobile.locale";
const CHOICE = "farmer.mobile.locale.user";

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
    void (async () => {
      const [stored, choice] = await Promise.all([AsyncStorage.getItem(KEY), AsyncStorage.getItem(CHOICE)]);
      const result = await readDevicePlace();
      if (cancel) return;
      const state = "state" in result ? result.state : null;
      const next = localeFromPlace(state, stored, choice === "1");
      setPlaceState(state);
      setOffered(next.offered);
      setLocaleState(next.locale);
    })().catch(() => undefined);
    return () => {
      cancel = true;
    };
  }, []);

  const value = useMemo(() => {
    const setLocale = (next: Locale) => {
      setLocaleState(next);
      void AsyncStorage.multiSet([
        [KEY, next],
        [CHOICE, "1"],
      ]);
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
