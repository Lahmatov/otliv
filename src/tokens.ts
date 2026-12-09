// Токены дизайн-системы «Отлива» — чистый TypeScript без React Native (тестируется в Node, экспортируется в JSON).
// Три слоя, как в открытых дизайн-системах (IBM Carbon, GitHub Primer, Fluent):
//   1. primitives — сырые шкалы цветов (никогда не используются в экранах напрямую);
//   2. semantic   — смысл (фон, поверхность, текст, акцент…) для светлой и тёмной темы;
//   3. component  — варианты компонентов (кнопки и т. п.) поверх смысловых токенов.
// Экспорт в формат W3C Design Tokens: `npm run tokens` → design-tokens.json (для Figma / Tokens Studio).

/** 1. Примитивы: «полевой дневник» — бумага, чернила и приглушённые природные пигменты (как гуашь и риզограф). */
export const primitives = {
  paper: { 50: '#FBF6EA', 100: '#F3EAD7', 200: '#EADFC6', 300: '#DCCDAE' },
  ink: { 300: '#8A7B69', 500: '#5E5246', 700: '#3D332A', 900: '#2A211B' },
  night: { 300: '#9C8B74', 100: '#F1E6D2', 200: '#C9B99F', 600: '#352D25', 700: '#2A241E', 900: '#1E1A16' },
  sea: { 200: '#B9D3D2', 300: '#8CC5C9', 500: '#4F8A93', 700: '#2E5E6E', 800: '#24302B' },
  clay: { 300: '#EE9270', 500: '#E07A55', 700: '#A8492B' },
  ochre: { 300: '#E8BE62', 500: '#E3AE45', 700: '#9A6B12' },
  moss: { 300: '#9BC48C', 600: '#4E7A4A' },
  rust: { 300: '#E9A46B', 600: '#A9581F' },
  plum: { 300: '#C3A6DD', 600: '#6B4E8A' },
  brick: { 300: '#F08C7A', 600: '#AE3829' },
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
  /** Чернила для контуров, «печатной» тени и штампов. */
  ink: string;
  /** Полупрозрачный малярный скотч на карточках. */
  tape: string;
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
  /** Светлый «вклеенный» лист под маскотом и иллюстрациями — в тёмной теме тоже светлый, чтобы контуры читались. */
  stage: string;
}

export const semantic: { light: Semantic; dark: Semantic } = {
  light: {
    dark: false,
    bg: p.paper[100],
    card: p.paper[50],
    cardInset: p.paper[200],
    label: p.ink[900],
    secondaryLabel: p.ink[500],
    tertiaryLabel: p.ink[300],
    ink: p.ink[900],
    tape: 'rgba(227,174,69,0.55)',
    separator: 'rgba(42,33,27,0.18)',
    fill: 'rgba(42,33,27,0.07)',
    tint: p.sea[700],
    onTint: p.paper[50],
    tintSoft: 'rgba(46,94,110,0.13)',
    coral: p.clay[500],
    sun: p.ochre[500],
    sand: p.paper[300],
    red: p.brick[600],
    green: p.moss[600],
    yellow: p.ochre[500],
    orange: p.rust[600],
    purple: p.plum[600],
    teal: p.sea[700],
    water: p.sea[200],
    waterDeep: p.sea[700],
    day: 'rgba(227,174,69,0.20)',
    night: 'rgba(42,33,27,0.07)',
    walk: 'rgba(78,122,74,0.24)',
    heroTide: '#DCE6DC',
    heroAlbum: '#EEDCC8',
    stage: p.paper[50],
  },
  dark: {
    dark: true,
    bg: p.night[900],
    card: p.night[700],
    cardInset: p.night[600],
    label: p.night[100],
    secondaryLabel: p.night[200],
    tertiaryLabel: p.night[300],
    ink: '#6E5E4C',
    tape: 'rgba(232,190,98,0.32)',
    separator: 'rgba(241,230,210,0.14)',
    fill: 'rgba(241,230,210,0.08)',
    tint: p.sea[300],
    onTint: p.night[900],
    tintSoft: 'rgba(140,197,201,0.16)',
    coral: p.clay[300],
    sun: p.ochre[300],
    sand: p.night[600],
    red: p.brick[300],
    green: p.moss[300],
    yellow: p.ochre[300],
    orange: p.rust[300],
    purple: p.plum[300],
    teal: p.sea[300],
    water: '#3E6B72',
    waterDeep: p.sea[300],
    day: 'rgba(232,190,98,0.10)',
    night: 'rgba(0,0,0,0.25)',
    walk: 'rgba(155,196,140,0.20)',
    heroTide: p.sea[800],
    heroAlbum: '#33281F',
    stage: '#DCCDAE',
  },
};

/** Цвет редкости 1–5 — пигменты: галька, мох, морские чернила, слива, охра-«позолота» (всегда со звёздами и словом). */
export const rarity = { 1: '#9A8F80', 2: '#5E8C55', 3: '#3D6E9E', 4: '#7D5A9C', 5: '#C98A1E' } as const;

/** Для текста редкости — версии с контрастом ≥ 4.5:1 на карточке. */
export const rarityText = {
  light: { 1: p.ink[500], 2: '#3F6B39', 3: '#2F5A86', 4: '#634583', 5: '#8A5A08' },
  dark: { 1: p.night[200], 2: '#A6CF97', 3: '#9DC0E6', 4: '#CDB2E6', 5: '#E8BE62' },
} as const;

export const spacing = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32 } as const;
export const radius = { s: 6, m: 10, l: 14, xl: 18, pill: 999 } as const;
/** «Вырезано ножницами»: чуть разные углы у карточек и кнопок вместо идеально ровного скругления. */
export const cutCorners = { borderTopLeftRadius: 14, borderTopRightRadius: 6, borderBottomRightRadius: 16, borderBottomLeftRadius: 8 } as const;
/** Ширина чернильного контура и смещение «печатной» тени. */
export const ink = { line: 2, offset: 4 } as const;
export const touch = { min: 48, primary: 62 } as const;
export const motion = { spring: { damping: 15, stiffness: 200, mass: 1 }, pressMs: 90, screenMs: 300, revealFlipMs: 500 } as const;

export const fontFamily = {
  semibold: 'Nunito_600SemiBold',
  bold: 'Nunito_700Bold',
  extrabold: 'Nunito_800ExtraBold',
  black: 'Nunito_900Black',
  /** Заголовки — книжная антиква Alegreya (как в старых определителях). */
  serif: 'Alegreya_800ExtraBold',
  serifBlack: 'Alegreya_900Black',
  /** Рукописные пометки на полях — Caveat. */
  hand: 'Caveat_700Bold',
} as const;

export const typeScale = {
  hero: { fontSize: 58, lineHeight: 62, fontFamily: fontFamily.serifBlack },
  largeTitle: { fontSize: 36, lineHeight: 42, fontFamily: fontFamily.serifBlack },
  title1: { fontSize: 31, lineHeight: 37, fontFamily: fontFamily.serifBlack },
  title2: { fontSize: 25, lineHeight: 31, fontFamily: fontFamily.serif },
  title3: { fontSize: 21, lineHeight: 27, fontFamily: fontFamily.serif },
  /** Рукописная пометка: латынь, подписи к фото, «заметки на полях». Не для важного текста. */
  hand: { fontSize: 22, lineHeight: 26, fontFamily: fontFamily.hand },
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
    filled: { bg: c.tint, fg: c.onTint, edge: c.ink },
    coral: { bg: c.coral, fg: p.ink[900], edge: c.ink },
    sun: { bg: c.sun, fg: p.ink[900], edge: c.ink },
    tinted: { bg: c.card, fg: c.dark ? c.tint : p.sea[700], edge: c.ink },
    plain: { bg: 'transparent', fg: c.tint },
    destructive: { bg: c.dark ? 'rgba(240,140,122,0.12)' : 'rgba(174,56,41,0.08)', fg: c.red },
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
