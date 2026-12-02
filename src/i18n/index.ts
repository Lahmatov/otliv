// Ядро локализации без зависимостей от React Native (тестируется в Node).
// Чтобы добавить язык: создайте файл по образцу en.ts и допишите его в LANGS ниже.
import { en, enCalendar } from './en.ts';
import { pt, ptCalendar } from './pt.ts';
import { ru, ruCalendar } from './ru.ts';

export type Key = keyof typeof ru;
export type Dict = Record<Key, string>;

export interface Calendar {
  weekdays: string[];
  months: string[];
  hour12: boolean;
}

export const LANGS = {
  ru: { name: 'Русский', englishName: 'Russian', dict: ru as Dict, calendar: ruCalendar as Calendar, decimal: ',' },
  en: { name: 'English', englishName: 'English', dict: en, calendar: enCalendar as Calendar, decimal: '.' },
  pt: { name: 'Português', englishName: 'European Portuguese (pt-PT)', dict: pt, calendar: ptCalendar as Calendar, decimal: ',' },
} as const;

export type Lang = keyof typeof LANGS;
export type LangPref = Lang | 'system';
export const FALLBACK_LANG: Lang = 'en';

export function isLang(x: string | null | undefined): x is Lang {
  return !!x && x in LANGS;
}

/** Выбирает язык: явный выбор пользователя, иначе первый поддерживаемый язык системы. */
export function resolveLang(pref: LangPref, deviceLanguageCodes: (string | null | undefined)[]): Lang {
  if (pref !== 'system') return pref;
  for (const code of deviceLanguageCodes) {
    const base = code?.toLowerCase().split(/[-_]/)[0];
    if (isLang(base)) return base;
  }
  return FALLBACK_LANG;
}

export type Params = Record<string, string | number>;

export function translate(lang: Lang, key: Key, params?: Params): string {
  const template = LANGS[lang].dict[key] ?? LANGS[FALLBACK_LANG].dict[key] ?? key;
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (m, name: string) => (name in params ? String(params[name]) : m));
}

/** Число с фиксированным количеством знаков и десятичным разделителем языка. */
export function formatNumber(lang: Lang, n: number, digits = 1, signed = false): string {
  const s = Math.abs(n).toFixed(digits).replace('.', LANGS[lang].decimal);
  if (!signed) return n < 0 ? `−${s}` : s;
  return `${n < 0 ? '−' : '+'}${s}`;
}

/** Часы и минуты (уже во времени пляжа) в формате языка: 13:07 или 1:07 PM. */
export function formatClock(lang: Lang, hours: number, minutes: number): string {
  const mm = String(minutes).padStart(2, '0');
  if (!LANGS[lang].calendar.hour12) return `${String(hours).padStart(2, '0')}:${mm}`;
  const h12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${h12}:${mm} ${hours < 12 ? 'AM' : 'PM'}`;
}

export function formatDuration(lang: Lang, ms: number): string {
  const totalMin = Math.max(1, Math.round(ms / 60_000));
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  const parts: string[] = [];
  if (h) parts.push(translate(lang, 'time.h', { n: h }));
  if (m || !h) parts.push(translate(lang, 'time.min', { n: m }));
  return parts.join(' ');
}
