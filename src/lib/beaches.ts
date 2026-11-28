export interface Beach {
  id: string;
  name: string;
  region: string;
  lat: number;
  lon: number;
  emoji: string;
  note?: string;
  custom?: boolean;
}

// Координаты чуть в сторону моря, чтобы модель уровня моря попадала в морскую ячейку.
export const presetBeaches: Beach[] = [
  { id: 'teriberka', name: 'Териберка', region: 'Баренцево море', lat: 69.18, lon: 35.18, emoji: '🐋', note: 'Большие приливы, много водорослей и звёзд' },
  { id: 'umba', name: 'Умба', region: 'Белое море', lat: 66.65, lon: 34.4, emoji: '🌊', note: 'Отлив открывает огромные литорали' },
  { id: 'solovki', name: 'Соловки', region: 'Белое море', lat: 65.02, lon: 35.62, emoji: '⛪' },
  { id: 'khalaktyrka', name: 'Халактырский пляж', region: 'Камчатка', lat: 53.0, lon: 158.82, emoji: '🌋', note: 'Чёрный вулканический песок' },
  { id: 'shamora', name: 'Шамора', region: 'Приморье', lat: 43.17, lon: 132.1, emoji: '🦀' },
  { id: 'zelenogradsk', name: 'Зеленоградск', region: 'Балтийское море', lat: 54.98, lon: 20.48, emoji: '🟡', note: 'Почти нет приливов — зато янтарь!' },
  { id: 'sochi', name: 'Сочи', region: 'Чёрное море', lat: 43.57, lon: 39.7, emoji: '🌴', note: 'Почти нет приливов' },
  { id: 'msm', name: 'Мон-Сен-Мишель', region: 'Франция', lat: 48.7, lon: -1.6, emoji: '🏰', note: 'Одни из самых больших приливов Европы' },
  { id: 'saintmalo', name: 'Сен-Мало', region: 'Франция', lat: 48.66, lon: -2.06, emoji: '⚓' },
  { id: 'stives', name: 'Сент-Айвс', region: 'Англия', lat: 50.23, lon: -5.47, emoji: '🐚' },
  { id: 'nazare', name: 'Назаре', region: 'Португалия', lat: 39.6, lon: -9.1, emoji: '🏄' },
  { id: 'kata', name: 'Ката', region: 'Пхукет, Таиланд', lat: 7.81, lon: 98.27, emoji: '🐠' },
  { id: 'nhatrang', name: 'Нячанг', region: 'Вьетнам', lat: 12.23, lon: 109.22, emoji: '🐡' },
  { id: 'sanur', name: 'Санур', region: 'Бали', lat: -8.7, lon: 115.28, emoji: '🌺', note: 'На отливе открываются рифовые лужи' },
  { id: 'palolem', name: 'Палолем', region: 'Гоа, Индия', lat: 15.0, lon: 74.01, emoji: '🐢' },
  { id: 'mirissa', name: 'Мирисса', region: 'Шри-Ланка', lat: 5.93, lon: 80.46, emoji: '🐳' },
];

export function distanceKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}
