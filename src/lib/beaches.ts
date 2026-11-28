export interface Beach {
  id: string;
  name: string;
  region: string;
  lat: number;
  lon: number;
  emoji: string;
  note?: string;
  custom?: boolean;
  /** Переводы названия/региона/заметки. */
  en?: BeachText;
  pt?: BeachText;
  /** Страна (для группировки в списке). */
  country?: 'PT' | 'RU' | 'OTHER';
}

export interface BeachText {
  name: string;
  region: string;
  note?: string;
}

const pt = (id: string, name: string, lat: number, lon: number, emoji: string, ru: [string, string, string?], region: string, note?: { pt: string; en: string }): Beach => ({
  id,
  name: ru[0],
  region: ru[1],
  note: ru[2],
  lat,
  lon,
  emoji,
  country: 'PT',
  pt: { name, region, note: note?.pt },
  en: { name, region, note: note?.en },
});

// Португалия — основной регион. Пляжи с каменистой литоралью и приливными лужами.
const portugalBeaches: Beach[] = [
  pt('avencas', 'Praia das Avencas', 38.684, -9.358, '🦀', ['Пляж Авенкаш', 'Кашкайш, Лиссабон', 'Морской заповедник: лучшие приливные лужи у Лиссабона'], 'Cascais, Lisboa', { pt: 'Zona de interesse biofísico: das melhores poças de maré perto de Lisboa', en: 'Protected marine area: some of the best rock pools near Lisbon' }),
  pt('guincho', 'Praia do Guincho', 38.73, -9.478, '🌬️', ['Пляж Гиншу', 'Кашкайш, Лиссабон'], 'Cascais, Lisboa'),
  pt('saolourenco', 'Praia de São Lourenço', 38.99, -9.425, '🏄', ['Пляж Сан-Лоренсу', 'Эрисейра'], 'Ericeira, Mafra', { pt: 'Reserva Mundial de Surf com recifes rochosos', en: 'World Surfing Reserve with rocky reefs' }),
  pt('baleal', 'Baleal', 39.376, -9.345, '🐚', ['Балеал', 'Пениши'], 'Peniche', { pt: 'Na maré baixa abrem-se muitas poças entre as rochas', en: 'Low tide opens many pools between the rocks' }),
  pt('nazare', 'Praia da Nazaré', 39.6, -9.1, '🏄', ['Назаре', 'Лейрия'], 'Nazaré, Leiria', { pt: 'Ondas gigantes no inverno — vê da falésia', en: 'Giant waves in winter — watch from the cliff' }),
  pt('buarcos', 'Praia de Buarcos', 40.165, -8.89, '⛵', ['Пляж Буаркуш', 'Фигейра-да-Фош'], 'Figueira da Foz'),
  pt('aguda', 'Praia da Aguda', 41.048, -8.663, '🐟', ['Пляж Агуда', 'Вила-Нова-ди-Гая, Порту', 'Рядом — морская станция Агуда с аквариумом'], 'Vila Nova de Gaia, Porto', { pt: 'Ao lado da Estação Litoral da Aguda', en: 'Next to the Aguda coastal station and aquarium' }),
  pt('lavadores', 'Praia de Lavadores', 41.13, -8.672, '🪨', ['Пляж Лавадореш', 'Вила-Нова-ди-Гая, Порту'], 'Vila Nova de Gaia, Porto'),
  pt('vianadonorte', 'Praia Norte', 41.7, -8.855, '🌊', ['Прая-Норте', 'Виана-ду-Каштелу'], 'Viana do Castelo'),
  pt('moledo', 'Praia de Moledo', 41.84, -8.878, '🌲', ['Пляж Моледу', 'Каминья'], 'Caminha'),
  pt('portocovo', 'Porto Covo', 37.852, -8.795, '🐙', ['Порту-Кову', 'Алентежу'], 'Sines, Alentejo', { pt: 'Parque Natural do Sudoeste Alentejano e Costa Vicentina', en: 'Southwest Alentejo and Vicentine Coast Natural Park' }),
  pt('arrifana', 'Praia da Arrifana', 37.293, -8.872, '🏖️', ['Пляж Аррифана', 'Алжезур, Алгарве'], 'Aljezur, Algarve'),
  pt('castelejo', 'Praia do Castelejo', 37.1, -8.948, '🪸', ['Пляж Каштележу', 'Вила-ду-Бишпу, Алгарве'], 'Vila do Bispo, Algarve'),
  pt('camilo', 'Praia do Camilo', 37.085, -8.668, '⭐', ['Пляж Камилу', 'Лагуш, Алгарве'], 'Lagos, Algarve'),
  pt('marinha', 'Praia da Marinha', 37.088, -8.414, '🐠', ['Пляж Маринья', 'Лагоа, Алгарве', 'Скалы и гроты, прозрачная вода'], 'Lagoa, Algarve', { pt: 'Falésias e grutas, água transparente', en: 'Cliffs and caves, crystal-clear water' }),
];


// Координаты чуть в сторону моря, чтобы модель уровня моря попадала в морскую ячейку.
export const presetBeaches: Beach[] = [
  ...portugalBeaches,
  { id: 'teriberka', name: 'Териберка', region: 'Баренцево море', lat: 69.18, lon: 35.18, emoji: '🐋', note: 'Большие приливы, много водорослей и звёзд', en: { name: 'Teriberka', region: 'Barents Sea', note: 'Big tides, lots of seaweed and starfish' } },
  { id: 'umba', name: 'Умба', region: 'Белое море', lat: 66.65, lon: 34.4, emoji: '🌊', note: 'Отлив открывает огромные литорали', en: { name: 'Umba', region: 'White Sea', note: 'Low tide uncovers huge tidal flats' } },
  { id: 'solovki', name: 'Соловки', region: 'Белое море', lat: 65.02, lon: 35.62, emoji: '⛪', en: { name: 'Solovetsky Islands', region: 'White Sea' } },
  { id: 'khalaktyrka', name: 'Халактырский пляж', region: 'Камчатка', lat: 53.0, lon: 158.82, emoji: '🌋', note: 'Чёрный вулканический песок', en: { name: 'Khalaktyrsky Beach', region: 'Kamchatka', note: 'Black volcanic sand' } },
  { id: 'shamora', name: 'Шамора', region: 'Приморье', lat: 43.17, lon: 132.1, emoji: '🦀', en: { name: 'Shamora', region: 'Primorye' } },
  { id: 'zelenogradsk', name: 'Зеленоградск', region: 'Балтийское море', lat: 54.98, lon: 20.48, emoji: '🟡', note: 'Почти нет приливов — зато янтарь!', en: { name: 'Zelenogradsk', region: 'Baltic Sea', note: 'Almost no tides — but amber!' } },
  { id: 'sochi', name: 'Сочи', region: 'Чёрное море', lat: 43.57, lon: 39.7, emoji: '🌴', note: 'Почти нет приливов', en: { name: 'Sochi', region: 'Black Sea', note: 'Almost no tides' } },
  { id: 'msm', name: 'Мон-Сен-Мишель', region: 'Франция', lat: 48.7, lon: -1.6, emoji: '🏰', note: 'Одни из самых больших приливов Европы', en: { name: 'Mont-Saint-Michel', region: 'France', note: 'Some of the biggest tides in Europe' } },
  { id: 'saintmalo', name: 'Сен-Мало', region: 'Франция', lat: 48.66, lon: -2.06, emoji: '⚓', en: { name: 'Saint-Malo', region: 'France' } },
  { id: 'stives', name: 'Сент-Айвс', region: 'Англия', lat: 50.23, lon: -5.47, emoji: '🐚', en: { name: 'St Ives', region: 'England' } },
  { id: 'kata', name: 'Ката', region: 'Пхукет, Таиланд', lat: 7.81, lon: 98.27, emoji: '🐠', en: { name: 'Kata', region: 'Phuket, Thailand' } },
  { id: 'nhatrang', name: 'Нячанг', region: 'Вьетнам', lat: 12.23, lon: 109.22, emoji: '🐡', en: { name: 'Nha Trang', region: 'Vietnam' } },
  { id: 'sanur', name: 'Санур', region: 'Бали', lat: -8.7, lon: 115.28, emoji: '🌺', note: 'На отливе открываются рифовые лужи', en: { name: 'Sanur', region: 'Bali', note: 'Low tide reveals reef pools' } },
  { id: 'palolem', name: 'Палолем', region: 'Гоа, Индия', lat: 15.0, lon: 74.01, emoji: '🐢', en: { name: 'Palolem', region: 'Goa, India' } },
  { id: 'mirissa', name: 'Мирисса', region: 'Шри-Ланка', lat: 5.93, lon: 80.46, emoji: '🐳', en: { name: 'Mirissa', region: 'Sri Lanka' } },
];

export function distanceKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

/** Название, регион и заметка пляжа на языке интерфейса. */
export function beachText(b: Beach, lang: 'ru' | 'en' | 'pt', myBeachLabel: string): BeachText {
  if (b.custom) return { name: myBeachLabel, region: b.region };
  const preset = presetBeaches.find((p) => p.id === b.id) ?? b;
  if (lang === 'pt') return preset.pt ?? preset.en ?? { name: preset.name, region: preset.region, note: preset.note };
  if (lang === 'en' && preset.en) return preset.en;
  return { name: preset.name, region: preset.region, note: preset.note };
}
