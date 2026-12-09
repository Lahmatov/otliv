// Тема для React Native поверх токенов (src/tokens.ts): хук палитры, «Уменьшить движение» и реэкспорт токенов.
// Обоснование дизайна — .claude/skills/app-design-system/ (тренды детских приложений и открытые дизайн-системы).
import { useEffect, useState } from 'react';
import { AccessibilityInfo, useColorScheme, type TextStyle } from 'react-native';
import { fontFamily, motion, rarity, rarityText, semantic, typeScale, type Semantic } from './tokens';

export { alpha, cutCorners, ink, radius, shade, spacing, touch } from './tokens';

export type Palette = Semantic;

export function useTheme(): Palette {
  return useColorScheme() === 'dark' ? semantic.dark : semantic.light;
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

export const fonts = fontFamily;

/** Шкала для детей: основной текст 18, вторичный ≥ 15, заголовки 900. Начертание — семейством, не fontWeight. */
export const type = typeScale satisfies Record<string, TextStyle>;

/** Пружина по брифу: damping 15, stiffness 200, mass 1. */
export const spring = motion.spring;

export type Rarity = 1 | 2 | 3 | 4 | 5;

/** Цвет рамки редкости. */
export const rarityColors: Record<Rarity, string> = rarity;

/** Цвет текста редкости с контрастом ≥ 4.5:1 на поверхности текущей темы. */
export function rarityColor(r: Rarity, c?: Palette): string {
  return (c?.dark ? rarityText.dark : rarityText.light)[r];
}
