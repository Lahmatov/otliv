// Токены дизайн-системы «Отлива» — чистый TypeScript без React Native (тестируется в Node, экспортируется в JSON).
// Три слоя, как в открытых дизайн-системах (IBM Carbon, GitHub Primer, Fluent):
//   1. primitives — сырые шкалы цветов (никогда не используются в экранах напрямую);
//   2. semantic   — смысл (фон, поверхность, текст, акцент…) для светлой и тёмной темы;
//   3. component  — варианты компонентов (кнопки и т. п.) поверх смысловых токенов.
// Экспорт в формат W3C Design Tokens: `npm run tokens` → design-tokens.json (для Figma / Tokens Studio).

/** 1. Примитивы: шкалы 50…900. */
export const primitives = {
  teal: { 50: '#E6F7F8', 100: '#D9F3F5', 200: '#A8E4E8', 300: '#6FD0D8', 400: '#4FD1C5', 500: '#1A9AA4', 600: '#0B717A', 700: '#095A61', 800: '#0F3A47', 900: '#08202B' },
  coral: { 300: '#FF8A7A', 500: '#FF6B5A', 700: '#C24A3C' },
  sun: { 300: '#FFD166', 500: '#FFC93C', 700: '#B88A12' },
  sand: { 100: '#FBF3E2', 300: '#F6E7C8', 800: '#3B3426' },
  ink: { 50: '#F2FAFB', 100: '#E4F2F4', 200: '#C9DDE2', 400: '#5E8692', 500: '#4A6572', 600: '#3C5663', 900: '#0B2A3A' },
  mist: { 100: '#E8F6F8', 300: '#9CC3CC', 500: '#5E8692' },
  night: { 600: '#163E4F', 700: '#0F2F3D', 900: '#08202B' },
  red: { 300: '#FF8A8A', 600: '#C62F36' },
  green: { 300: '#4ADE80', 600: '#1E8A55' },
  orange: { 300: '#FFA45C', 600: '#C25E12' },
  purple: { 300: '#B48CFF', 600: '#7C4DDB' },
  white: '#FFFFFF',
} as const;

const p = primitives;

/** 2. Смысловые токены. */
export interface Semantic {
  dark: boolean;
  bg: string;
  card: string;
  cardInset: string;
  label: string;
  secondaryLabel: string;
  /** Декоративный текст и иконки (не для важного текста — контраст ≥ 3:1). */
  tertiaryLabel: string;
  separator: string;
  fill: string;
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
  water: string;
  waterDeep: string;
  day: string;
  night: string;
  walk: string;
  /** Фон героя на главном экране (приливы) и в альбоме. */
  heroTide: string;
  heroAlbum: string;
}

export const semantic: { light: Semantic; dark: Semantic } = {
  light: {
    dark: false,
    bg: p.ink[50],
    card: p.white,
    cardInset: p.ink[100],
    label: p.ink[900],
    secondaryLabel: p.ink[500],
    tertiaryLabel: p.ink[400],
    separator: 'rgba(11,42,58,0.10)',
    fill: 'rgba(14,124,134,0.08)',
    tint: p.teal[600],
    onTint: p.white,
    tintSoft: 'rgba(14,124,134,0.12)',
    coral: p.coral[500],
    sun: p.sun[500],
    sand: p.sand[300],
    red: p.red[600],
    green: p.green[600],
    yellow: p.sun[500],
    orange: p.orange[600],
    purple: p.purple[600],
    teal: p.teal[600],
    water: '#5CC8D6',
    waterDeep: p.teal[600],
    day: 'rgba(255,201,60,0.18)',
    night: 'rgba(11,42,58,0.06)',
    walk: 'rgba(61,190,122,0.28)',
    heroTide: p.teal[100],
    heroAlbum: '#EEE6FF',
  },
  dark: {
    dark: true,
    bg: p.night[900],
    card: p.night[700],
    cardInset: p.night[600],
    label: p.mist[100],
    secondaryLabel: p.mist[300],
    tertiaryLabel: '#7FA6B0',
    separator: 'rgba(232,246,248,0.10)',
    fill: 'rgba(79,209,197,0.12)',
    tint: p.teal[400],
    onTint: p.night[900],
    tintSoft: 'rgba(79,209,197,0.16)',
    coral: p.coral[300],
    sun: p.sun[300],
    sand: p.sand[800],
    red: p.red[300],
    green: p.green[300],
    yellow: p.sun[300],
    orange: p.orange[300],
    purple: p.purple[300],
    teal: p.teal[400],
    water: '#1F8E9C',
    waterDeep: p.teal[400],
    day: 'rgba(255,209,102,0.10)',
    night: 'rgba(0,0,0,0.25)',
    walk: 'rgba(74,222,128,0.22)',
    heroTide: p.teal[800],
    heroAlbum: '#2A2350',
  },
};

/** Цвет рамки редкости 1–5 (всегда вместе со звёздами и словом — не только цветом). */
export const rarity = { 1: '#8FA3AD', 2: '#3DBE7A', 3: '#2F8CFF', 4: '#9B5CF6', 5: '#FFB020' } as const;

/** Для текста редкости на светлом фоне — затемнённые версии с контрастом ≥ 4.5:1. */
export const rarityText = {
  light: { 1: p.ink[500], 2: '#1E7A4B', 3: '#1F63C2', 4: '#6E3DD1', 5: '#9A5F00' },
  dark: { 1: p.mist[300], 2: '#5FD39A', 3: '#7DB4FF', 4: '#C3A2FF', 5: '#FFC657' },
} as const;

export const spacing = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32 } as const;
export const radius = { s: 12, m: 16, l: 24, xl: 32, pill: 999 } as const;
export const touch = { min: 48, primary: 62 } as const;
export const motion = { spring: { damping: 15, stiffness: 200, mass: 1 }, pressMs: 90, screenMs: 300, revealFlipMs: 500 } as const;

export const fontFamily = {
  semibold: 'Nunito_600SemiBold',
  bold: 'Nunito_700Bold',
  extrabold: 'Nunito_800ExtraBold',
  black: 'Nunito_900Black',
} as const;

export const typeScale = {
  hero: { fontSize: 56, lineHeight: 60, fontFamily: fontFamily.black },
  largeTitle: { fontSize: 34, lineHeight: 40, fontFamily: fontFamily.black },
  title1: { fontSize: 30, lineHeight: 36, fontFamily: fontFamily.black },
  title2: { fontSize: 24, lineHeight: 30, fontFamily: fontFamily.extrabold },
  title3: { fontSize: 20, lineHeight: 26, fontFamily: fontFamily.extrabold },
  headline: { fontSize: 18, lineHeight: 24, fontFamily: fontFamily.extrabold },
  body: { fontSize: 18, lineHeight: 25, fontFamily: fontFamily.semibold },
  callout: { fontSize: 17, lineHeight: 23, fontFamily: fontFamily.semibold },
  subheadline: { fontSize: 15, lineHeight: 21, fontFamily: fontFamily.semibold },
  footnote: { fontSize: 15, lineHeight: 20, fontFamily: fontFamily.semibold },
  caption: { fontSize: 13, lineHeight: 17, fontFamily: fontFamily.bold },
  label: { fontSize: 15, lineHeight: 20, fontFamily: fontFamily.extrabold },
} as const;

/** 3. Компонентные токены: варианты кнопок (аналог `cva`-вариантов в shadcn/ui). */
export type ButtonVariant = 'filled' | 'coral' | 'sun' | 'tinted' | 'plain' | 'destructive';

export function buttonTokens(c: Semantic): Record<ButtonVariant, { bg: string; fg: string; edge?: string }> {
  return {
    filled: { bg: c.tint, fg: c.onTint, edge: shade(c.tint, 0.3) },
    coral: { bg: c.coral, fg: p.ink[900], edge: shade(c.coral, 0.25) },
    sun: { bg: c.sun, fg: p.ink[900], edge: shade(c.sun, 0.25) },
    tinted: { bg: c.tintSoft, fg: c.dark ? c.tint : p.teal[700] },
    plain: { bg: 'transparent', fg: c.tint },
    destructive: { bg: c.dark ? 'rgba(255,138,138,0.12)' : 'rgba(198,47,54,0.08)', fg: c.red },
  };
}

// --- утилиты цвета ---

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
  return `#${((f((n >> 16) & 255) << 16) | (f((n >> 8) & 255) << 8) | f(n & 255)).toString(16).padStart(6, '0')}`;
}

/** Цвет (#hex или rgba) поверх фона → итоговый #hex (для расчёта контраста полупрозрачных цветов). */
export function flatten(color: string, background: string): string {
  const rgba = /^rgba\((\d+),(\d+),(\d+),([\d.]+)\)$/.exec(color.replace(/\s/g, ''));
  if (!rgba) return color;
  const bg = parseInt(background.slice(1), 16);
  const a = Number(rgba[4]);
  const mix = (fg: number, b: number) => Math.round(fg * a + b * (1 - a));
  const r = mix(Number(rgba[1]), (bg >> 16) & 255);
  const g = mix(Number(rgba[2]), (bg >> 8) & 255);
  const b = mix(Number(rgba[3]), bg & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

/** Контраст WCAG 2.x между двумя #hex цветами (1…21). */
export function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const n = parseInt(hex.slice(1), 16);
    const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
  };
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}
