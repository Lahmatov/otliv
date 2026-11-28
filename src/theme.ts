// Дизайн-система по гайдлайнам платформ (Apple HIG iOS 26 / Material 3):
// системный шрифт (SF Pro / Roboto), семантические цвета для светлой и тёмной темы,
// типографическая шкала HIG с поддержкой Dynamic Type (масштабирование шрифта включено по умолчанию).
import { useColorScheme, type TextStyle } from 'react-native';

export interface Palette {
  dark: boolean;
  /** Фон экрана со сгруппированными секциями (systemGroupedBackground). */
  bg: string;
  /** Фон карточек/ячеек (secondarySystemGroupedBackground). */
  card: string;
  /** Вложенный фон внутри карточки (tertiarySystemGroupedBackground). */
  cardInset: string;
  label: string;
  secondaryLabel: string;
  tertiaryLabel: string;
  separator: string;
  /** Заливка контролов (systemFill). */
  fill: string;
  /** Акцент бренда — морской синий. */
  tint: string;
  /** Текст поверх tint. */
  onTint: string;
  /** Полупрозрачный tint для «tinted»-кнопок и чипов. */
  tintSoft: string;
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
  bg: '#F2F2F7',
  card: '#FFFFFF',
  cardInset: '#F2F2F7',
  label: '#000000',
  secondaryLabel: 'rgba(60,60,67,0.6)',
  tertiaryLabel: 'rgba(60,60,67,0.3)',
  separator: 'rgba(60,60,67,0.29)',
  fill: 'rgba(120,120,128,0.12)',
  tint: '#0A6FD6',
  onTint: '#FFFFFF',
  tintSoft: 'rgba(10,111,214,0.12)',
  red: '#FF3B30',
  green: '#34C759',
  yellow: '#FFCC00',
  orange: '#FF9500',
  purple: '#AF52DE',
  teal: '#30B0C7',
  water: '#4FB6E8',
  waterDeep: '#0A6FD6',
  day: 'rgba(255,204,0,0.10)',
  night: 'rgba(120,120,128,0.12)',
  walk: 'rgba(52,199,89,0.22)',
};

const dark: Palette = {
  dark: true,
  bg: '#000000',
  card: '#1C1C1E',
  cardInset: '#2C2C2E',
  label: '#FFFFFF',
  secondaryLabel: 'rgba(235,235,245,0.6)',
  tertiaryLabel: 'rgba(235,235,245,0.3)',
  separator: 'rgba(84,84,88,0.65)',
  fill: 'rgba(120,120,128,0.36)',
  tint: '#4DA3FF',
  onTint: '#000000',
  tintSoft: 'rgba(77,163,255,0.18)',
  red: '#FF453A',
  green: '#30D158',
  yellow: '#FFD60A',
  orange: '#FF9F0A',
  purple: '#BF5AF2',
  teal: '#40C8E0',
  water: '#2E8FD0',
  waterDeep: '#1B5FA8',
  day: 'rgba(255,214,10,0.10)',
  night: 'rgba(0,0,0,0.0)',
  walk: 'rgba(48,209,88,0.25)',
};

export function useTheme(): Palette {
  return useColorScheme() === 'dark' ? dark : light;
}

/** Типографическая шкала Apple HIG (размеры по умолчанию, pt). */
export const type = {
  largeTitle: { fontSize: 34, lineHeight: 41, fontWeight: '700' },
  title1: { fontSize: 28, lineHeight: 34, fontWeight: '700' },
  title2: { fontSize: 22, lineHeight: 28, fontWeight: '700' },
  title3: { fontSize: 20, lineHeight: 25, fontWeight: '600' },
  headline: { fontSize: 17, lineHeight: 22, fontWeight: '600' },
  body: { fontSize: 17, lineHeight: 22, fontWeight: '400' },
  callout: { fontSize: 16, lineHeight: 21, fontWeight: '400' },
  subheadline: { fontSize: 15, lineHeight: 20, fontWeight: '400' },
  footnote: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '400' },
} satisfies Record<string, TextStyle>;

export const spacing = { xs: 4, s: 8, m: 12, l: 16, xl: 20, xxl: 32 };
/** Радиусы: крупные скругления в духе iOS 26 / Material 3 Expressive. */
export const radius = { s: 10, m: 16, l: 24, pill: 999 };

export type Rarity = 1 | 2 | 3 | 4 | 5;

export function rarityColor(r: Rarity, c: Palette): string {
  return [c.secondaryLabel, c.green, c.tint, c.purple, c.orange][r - 1];
}

/** Полупрозрачная версия hex-цвета (#RRGGBB → rgba). */
export function alpha(hex: string, a: number): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
