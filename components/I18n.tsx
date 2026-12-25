'use client';

import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { fmt, money, packs, percent, quantity } from '@/lib/output/format';
import { dictionaries, errorText, type Lang } from '@/lib/output/i18n';

const LangContext = createContext<Lang>('en');

export function I18nProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  return <LangContext.Provider value={lang}>{children}</LangContext.Provider>;
}

/** The texts and number formats for the visitor's language. */
export function useI18n() {
  const lang = useContext(LangContext);
  return useMemo(() => {
    const t = dictionaries[lang];
    return {
      lang, t, fmt,
      money: (n: number, currency: string) => money(n, currency, lang),
      percent: (n: number) => percent(n, lang),
      quantity: (n: number, unit: string) => quantity(n, unit, lang),
      packs: (count: number, size: number, unit: string) => packs(count, size, unit, lang),
      errorText: (e: unknown) => errorText(t, e),
    };
  }, [lang]);
}
