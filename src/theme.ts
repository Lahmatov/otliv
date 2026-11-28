// Детская мультяшная тема: яркие цвета, толстые обводки, круглый шрифт Nunito (с кириллицей).
export const colors = {
  sky: '#8EDCFF',
  skyLight: '#D6F3FF',
  sea: '#2EC4B6',
  seaDeep: '#118AB2',
  sand: '#FFE8A3',
  sandLight: '#FFF6D9',
  coral: '#FF7A6B',
  sun: '#FFD23F',
  grape: '#B388EB',
  leaf: '#7BD389',
  ink: '#1B3A5B', // обводки и текст
  white: '#FFFFFF',
  muted: '#5C7A99',
};

export const fonts = {
  regular: 'Nunito_600SemiBold',
  medium: 'Nunito_700Bold',
  bold: 'Nunito_900Black',
};

export const radius = { s: 12, m: 20, l: 28, pill: 999 };
export const border = 3;

// «Мультяшная» тень: сплошная, смещённая вниз, без размытия.
export const cartoonShadow = {
  shadowColor: colors.ink,
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 1,
  shadowRadius: 0,
  elevation: 4,
};

export type Rarity = 1 | 2 | 3 | 4 | 5;

export const rarityInfo: Record<Rarity, { label: string; color: string; stars: string }> = {
  1: { label: 'Обычный', color: '#BFD7EA', stars: '★' },
  2: { label: 'Необычный', color: colors.leaf, stars: '★★' },
  3: { label: 'Редкий', color: colors.seaDeep, stars: '★★★' },
  4: { label: 'Эпический', color: colors.grape, stars: '★★★★' },
  5: { label: 'Легендарный', color: colors.sun, stars: '★★★★★' },
};
