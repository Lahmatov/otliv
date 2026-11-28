import { useLocales } from 'expo-localization';
import { useMemo } from 'react';
import { useApp } from '../lib/store';
import { beachClock, beachDate } from '../lib/tides';
import { formatClock, formatDuration, formatNumber, LANGS, resolveLang, translate, type Key, type Lang, type Params } from './index';

export interface I18n {
  lang: Lang;
  t: (key: Key, params?: Params) => string;
  /** Время момента t на пляже со смещением off (сек). */
  clock: (t: number, off: number) => string;
  /** «вт, 1 дек» / «Tue, Dec 1». */
  day: (t: number, off: number) => string;
  num: (n: number, digits?: number, signed?: boolean) => string;
  duration: (ms: number) => string;
}

export function useI18n(): I18n {
  const { langPref } = useApp();
  const locales = useLocales();
  const lang = resolveLang(
    langPref,
    locales.map((l) => l.languageCode),
  );
  return useMemo<I18n>(() => {
    const cal = LANGS[lang].calendar;
    return {
      lang,
      t: (key, params) => translate(lang, key, params),
      clock: (t, off) => {
        const { hours, minutes } = beachClock(t, off);
        return formatClock(lang, hours, minutes);
      },
      day: (t, off) => {
        const { weekday, day, month } = beachDate(t, off);
        return lang === 'en' ? `${cal.weekdays[weekday]}, ${cal.months[month]} ${day}` : `${cal.weekdays[weekday]}, ${day} ${cal.months[month]}`;
      },
      num: (n, digits = 1, signed = false) => formatNumber(lang, n, digits, signed),
      duration: (ms) => formatDuration(lang, ms),
    };
  }, [lang]);
}
