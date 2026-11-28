// Дизайн-система «Отлива»: тренды детских приложений 2025–26 поверх нативной навигации.
// Палитра «море и песок» для светлой и тёмной («ночное море») темы, округлый шрифт Nunito
// (кириллица + латиница с диакритикой для португальского), крупные кегли и тач-цели для детей.
// Обоснование — .claude/skills/app-design-system/references/kids-trends-2026.md
import { useEffect, useState } from 'react';
import { AccessibilityInfo, useColorScheme, type TextStyle } from 'react-native';

export interface Palette {
  dark: boolean;
  /** Фон экрана. */
  bg: string;
  /** Поверхность карточек. */
  card: string;
  /** Вложенная/приподнятая поверхность. */
  cardInset: string;
  label: string;
  secondaryLabel: string;
  tertiaryLabel: string;
  separator: string;
  /** Заливка полей и неактивных чипов. */
  fill: string;
  /** Основной акцент — бирюзовое море. */
  tint: string;
  onTint: string;
  tintSoft: string;
  coral: string;
  sun: string;
  sand: string;
  red: string;
  green: string;
  yellow: string;
  orange: string;
  purple: string;
  teal: string;
  // график
  water: string;
  waterDeep: string;
  day: string;
  night: string;
  walk: string;
}

const light: Palette = {
  dark: false,
  bg: '#F2FAFB',
  card: '#FFFFFF',
  cardInset: '#E4F2F4',
  label: '#0B2A3A',
  secondaryLabel: '#4A6572',
  tertiaryLabel: '#8FA3AD',
  separator: 'rgba(11,42,58,0.10)',
  fill: 'rgba(14,124,134,0.08)',
  tint: '#0E7C86',
  onTint: '#FFFFFF',
  tintSoft: 'rgba(14,124,134,0.12)',
  coral: '#FF6B5A',
  sun: '#FFC93C',
  sand: '#F6E7C8',
  red: '#E5484D',
  green: '#2FA86A',
  yellow: '#FFC93C',
  orange: '#FF8A3D',
  purple: '#9B5CF6',
  teal: '#0E7C86',
  water: '#5CC8D6',
  waterDeep: '#0E7C86',
  day: 'rgba(255,201,60,0.18)',
  night: 'rgba(11,42,58,0.06)',
  walk: 'rgba(61,190,122,0.28)',
};

const dark: Palette = {
  dark: true,
  bg: '#08202B',
  card: '#0F2F3D',
  cardInset: '#163E4F',
  label: '#E8F6F8',
  secondaryLabel: '#9CC3CC',
  tertiaryLabel: '#5E8692',
  separator: 'rgba(232,246,248,0.10)',
  fill: 'rgba(79,209,197,0.12)',
  tint: '#4FD1C5',
  onTint: '#08202B',
  tintSoft: 'rgba(79,209,197,0.16)',
  coral: '#FF8A7A',
  sun: '#FFD166',
  sand: '#3B3426',
  red: '#FF6B6B',
  green: '#4ADE80',
  yellow: '#FFD166',
  orange: '#FFA45C',
  purple: '#B48CFF',
  teal: '#4FD1C5',
  water: '#1F8E9C',
  waterDeep: '#4FD1C5',
  day: 'rgba(255,209,102,0.10)',
  night: 'rgba(0,0,0,0.25)',
  walk: 'rgba(74,222,128,0.22)',
};

export function useTheme(): Palette {
  return useColorScheme() === 'dark' ? dark : light;
}

/** Системная настройка «Уменьшить движение» — тогда отключаем праздничные анимации и блики. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then(setReduced)
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => sub.remove();
  }, []);
  return reduced;
}

export const fonts = {
  semibold: 'Nunito_600SemiBold',
  bold: 'Nunito_700Bold',
  extrabold: 'Nunito_800ExtraBold',
  black: 'Nunito_900Black',
};

/**
 * Шкала для детей: основной текст 18, вторичный ≥ 15, заголовки 900.
 * Начертание задаётся семейством (а не fontWeight), чтобы на Android не было «синтетического» жирного.
 */
export const type = {
  hero: { fontSize: 56, lineHeight: 60, fontFamily: fonts.black },
  largeTitle: { fontSize: 34, lineHeight: 40, fontFamily: fonts.black },
  title1: { fontSize: 30, lineHeight: 36, fontFamily: fonts.black },
  title2: { fontSize: 24, lineHeight: 30, fontFamily: fonts.extrabold },
  title3: { fontSize: 20, lineHeight: 26, fontFamily: fonts.extrabold },
  headline: { fontSize: 18, lineHeight: 24, fontFamily: fonts.extrabold },
  body: { fontSize: 18, lineHeight: 25, fontFamily: fonts.semibold },
  callout: { fontSize: 17, lineHeight: 23, fontFamily: fonts.semibold },
  subheadline: { fontSize: 15, lineHeight: 21, fontFamily: fonts.semibold },
  footnote: { fontSize: 15, lineHeight: 20, fontFamily: fonts.semibold },
  caption: { fontSize: 13, lineHeight: 17, fontFamily: fonts.bold },
  label: { fontSize: 15, lineHeight: 20, fontFamily: fonts.extrabold },
} satisfies Record<string, TextStyle>;

export const spacing = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32 };
/** Радиусы: капсула для кнопок и чипов, 24 для карточек, 32 для шторок, 16 для миниатюр. */
export const radius = { s: 12, m: 16, l: 24, xl: 32, pill: 999 };
/** Минимальная тач-цель для детей (больше 44 у Apple, как 48 у Material). */
export const touch = { min: 48, primary: 62 };

/** Пружина по брифу: damping 15, stiffness 200, mass 1. */
export const spring = { damping: 15, stiffness: 200, mass: 1 };

export type Rarity = 1 | 2 | 3 | 4 | 5;

/** Цвет рамки редкости (всегда вместе со звёздами и словом — не только цветом). */
export const rarityColors: Record<Rarity, string> = { 1: '#8FA3AD', 2: '#3DBE7A', 3: '#2F8CFF', 4: '#9B5CF6', 5: '#FFB020' };

export function rarityColor(r: Rarity, _c?: Palette): string {
  return rarityColors[r];
}

/** Полупрозрачная версия hex-цвета (#RRGGBB → rgba). */
export function alpha(hex: string, a: number): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/** Затемнение hex-цвета (для «пухлого» нижнего края кнопок). */
export function shade(hex: string, amount = 0.22): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  const f = (v: number) => Math.max(0, Math.round(v * (1 - amount)));
  const r = f((n >> 16) & 255);
  const g = f((n >> 8) & 255);
  const b = f(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}
