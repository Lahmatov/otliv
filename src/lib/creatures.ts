import type { Lang } from '../i18n';
import type { Rarity } from '../theme';

// Стихии/типы морских жителей — как «типы» у карманных монстров.
export type CreatureGroup =
  | 'crab'
  | 'shell'
  | 'star'
  | 'urchin'
  | 'jelly'
  | 'fish'
  | 'worm'
  | 'weed'
  | 'anemone'
  | 'octopus'
  | 'other';

/** Эмодзи и цвет типа. Название типа — в словаре (`group.<id>`). */
export const groupInfo: Record<CreatureGroup, { emoji: string; color: string }> = {
  crab: { emoji: '🦀', color: '#FF7A59' },
  shell: { emoji: '🐚', color: '#E9A23B' },
  star: { emoji: '⭐', color: '#F5B700' },
  urchin: { emoji: '🦔', color: '#8E6CEF' },
  jelly: { emoji: '🪼', color: '#5AB4E5' },
  fish: { emoji: '🐟', color: '#2D9CDB' },
  worm: { emoji: '🪱', color: '#D9777F' },
  weed: { emoji: '🌿', color: '#5FA83A' },
  anemone: { emoji: '🌺', color: '#EB5E7A' },
  octopus: { emoji: '🐙', color: '#B15CE0' },
  other: { emoji: '❓', color: '#8E8E93' },
};

export interface CreatureStats {
  hp: number; // 10..100
  attack: number;
  defense: number;
  speed: number;
}

/** Описание вида (из встроенного справочника или от Claude). */
/** Тексты вида на одном языке. */
export interface SpeciesText {
  name: string;
  shape: string;
  habitat: string;
  diet: string;
  facts: string[];
  safety: string;
  careTip: string;
}

export interface Species extends SpeciesText {
  key: string; // латинское имя в нижнем регистре, используется как id вида
  /** Язык текстов (для карточек от Claude — язык интерфейса в момент распознавания). */
  lang?: Lang;
  latin: string;
  group: CreatureGroup;
  rarity: Rarity;
  sizeCm: string;
  stats: CreatureStats;
}

/** Пойманная (сфотографированная) находка в коллекции. */
export interface Catch {
  id: string;
  speciesKey: string;
  species: Species;
  photoUri: string | null;
  caughtAt: string; // ISO
  beachName: string | null;
  lat: number | null;
  lon: number | null;
  nickname: string | null;
  identifiedBy: 'claude' | 'manual';
  confidence: number | null; // 0..1
}

const s = (x: Omit<Species, 'key' | 'lang'>): Species => ({ ...x, key: x.latin.toLowerCase(), lang: 'ru' });

// Небольшой встроенный справочник — работает без ключа и без интернета.
export const starterDex: Species[] = [
  s({
    name: 'Краб-плавунец', latin: 'Liocarcinus holsatus', group: 'crab', rarity: 1,
    shape: 'Широкий плоский панцирь, задние ножки как вёсла', sizeCm: '4–6',
    habitat: 'Песчаное дно и лужи на отливе', diet: 'Мелкие рачки, моллюски, падаль',
    facts: ['Плавает боком с помощью ножек-вёсел', 'Может закапываться в песок за секунды'],
    safety: 'Может ущипнуть — бери сзади за панцирь', careTip: 'Верни в воду у кромки, не на сухой песок',
    stats: { hp: 40, attack: 55, defense: 50, speed: 70 },
  }),
  s({
    name: 'Обыкновенная мидия', latin: 'Mytilus edulis', group: 'shell', rarity: 1,
    shape: 'Две вытянутые сине-чёрные створки', sizeCm: '5–10',
    habitat: 'Камни и сваи в зоне прилива', diet: 'Фильтрует планктон из воды',
    facts: ['Одна мидия очищает до 70 литров воды в день', 'Держится за камни прочными нитями — биссусом'],
    safety: 'Безопасна', careTip: 'Не отрывай от камня — ей будет трудно прикрепиться снова',
    stats: { hp: 60, attack: 5, defense: 85, speed: 2 },
  }),
  s({
    name: 'Морская звезда', latin: 'Asterias rubens', group: 'star', rarity: 2,
    shape: 'Пять лучей, шершавая спинка', sizeCm: '10–30',
    habitat: 'Камни и водоросли нижней литорали', diet: 'Мидии и другие моллюски',
    facts: ['Может отрастить потерянный луч', 'Выворачивает желудок наружу, чтобы съесть мидию', 'На концах лучей — глазки'],
    safety: 'Безопасна, но не держи долго на воздухе', careTip: 'Держи в воде, на воздухе она задыхается',
    stats: { hp: 70, attack: 30, defense: 45, speed: 8 },
  }),
  s({
    name: 'Морской ёж', latin: 'Strongylocentrotus droebachiensis', group: 'urchin', rarity: 3,
    shape: 'Шар с зелёными иголками', sizeCm: '5–8',
    habitat: 'Каменистое дно, глубже в лужах', diet: 'Водоросли',
    facts: ['Рот снизу — «Аристотелев фонарь» из 5 зубов', 'Ходит на сотнях ножек-присосок'],
    safety: 'Иглы колются — бери в перчатках', careTip: 'Клади иглами вверх обратно в лужу',
    stats: { hp: 55, attack: 60, defense: 90, speed: 5 },
  }),
  s({
    name: 'Медуза аурелия', latin: 'Aurelia aurita', group: 'jelly', rarity: 2,
    shape: 'Прозрачный купол с четырьмя колечками', sizeCm: '10–40',
    habitat: 'Толща воды, часто выбрасывается на берег', diet: 'Планктон',
    facts: ['На 98% состоит из воды', 'Колечки на куполе — это её желудки'],
    safety: 'Слабо жжётся — лучше не трогать руками', careTip: 'Не трогай выброшенных медуз голыми руками',
    stats: { hp: 30, attack: 35, defense: 10, speed: 20 },
  }),
  s({
    name: 'Литорина', latin: 'Littorina littorea', group: 'shell', rarity: 1,
    shape: 'Маленькая спиральная ракушка', sizeCm: '1–3',
    habitat: 'Камни, которые обнажаются на отливе', diet: 'Соскребает водоросли тёрочкой',
    facts: ['Закрывает домик «дверцей» — крышечкой', 'Может часами жить без воды'],
    safety: 'Безопасна', careTip: 'Верни на тот же камень',
    stats: { hp: 35, attack: 5, defense: 70, speed: 3 },
  }),
  s({
    name: 'Рак-отшельник', latin: 'Pagurus bernhardus', group: 'crab', rarity: 2,
    shape: 'Мягкое брюшко спрятано в чужой ракушке', sizeCm: '3–10',
    habitat: 'Лужи на отливе', diet: 'Всеядный',
    facts: ['Меняет ракушки, когда вырастает', 'Иногда носит на домике актинию-телохранителя'],
    safety: 'Может ущипнуть клешнёй', careTip: 'Не вытаскивай из ракушки!',
    stats: { hp: 45, attack: 40, defense: 75, speed: 25 },
  }),
  s({
    name: 'Актиния', latin: 'Actinia equina', group: 'anemone', rarity: 2,
    shape: 'Красный желейный бугорок, в воде — цветок со щупальцами', sizeCm: '3–7',
    habitat: 'Скалы и камни', diet: 'Мелкие рачки и рыбки',
    facts: ['Это животное, а не цветок', 'На отливе сворачивается в шарик, чтобы не высохнуть'],
    safety: 'Щупальца липкие, для человека безопасны', careTip: 'Не отрывай от камня',
    stats: { hp: 50, attack: 45, defense: 40, speed: 1 },
  }),
  s({
    name: 'Пескожил', latin: 'Arenicola marina', group: 'worm', rarity: 3,
    shape: 'Толстый червь, живёт в U-образной норке', sizeCm: '10–20',
    habitat: 'Песчаные отмели', diet: 'Пропускает через себя песок',
    facts: ['Его выдают кучки песчаных «спагетти» на отмели', 'Дышит жабрами-кисточками'],
    safety: 'Безопасен', careTip: 'Не раскапывай норки — любуйся кучками',
    stats: { hp: 40, attack: 10, defense: 20, speed: 10 },
  }),
  s({
    name: 'Фукус пузырчатый', latin: 'Fucus vesiculosus', group: 'weed', rarity: 1,
    shape: 'Бурые ленты с воздушными пузырьками', sizeCm: '15–90',
    habitat: 'Камни в зоне прилива', diet: 'Фотосинтез — ест солнце',
    facts: ['Пузырьки помогают водоросли держаться ближе к свету', 'Если лопнуть пузырёк — щёлкнет'],
    safety: 'Безопасен, бывает скользким', careTip: 'Ходи осторожно — под ним прячутся крабы',
    stats: { hp: 80, attack: 0, defense: 30, speed: 0 },
  }),
  s({
    name: 'Морской конёк', latin: 'Hippocampus hippocampus', group: 'fish', rarity: 5,
    shape: 'Голова как у лошадки, хвост закручен', sizeCm: '8–15',
    habitat: 'Заросли водорослей и морской травы', diet: 'Крошечные рачки',
    facts: ['Малышей вынашивает папа', 'Глаза двигаются независимо друг от друга'],
    safety: 'Охраняемый вид — только фото!', careTip: 'Не доставай из воды, сфотографируй и отпусти',
    stats: { hp: 35, attack: 20, defense: 30, speed: 15 },
  }),
  s({
    name: 'Осьминог', latin: 'Octopus vulgaris', group: 'octopus', rarity: 4,
    shape: 'Мягкое тело и восемь рук с присосками', sizeCm: '25–90',
    habitat: 'Щели между камнями', diet: 'Крабы и моллюски',
    facts: ['Три сердца и голубая кровь', 'Меняет цвет за долю секунды', 'Очень умный — открывает банки'],
    safety: 'Может укусить — не бери в руки', careTip: 'Наблюдай со стороны',
    stats: { hp: 65, attack: 75, defense: 40, speed: 80 },
  }),
];

// Английские тексты справочника (ключ — латинское имя в нижнем регистре).
const starterEn: Record<string, SpeciesText> = {
  'liocarcinus holsatus': {
    name: 'Flying crab', shape: 'Wide flat shell; back legs shaped like paddles', habitat: 'Sandy seabed and rock pools at low tide',
    diet: 'Small crustaceans, molluscs, carrion', facts: ['Swims sideways using its paddle legs', 'Can bury itself in sand in seconds'],
    safety: 'Can pinch — hold it from behind by the shell', careTip: 'Put it back at the water’s edge, not on dry sand',
  },
  'mytilus edulis': {
    name: 'Blue mussel', shape: 'Two long blue-black shells', habitat: 'Rocks and piers in the tidal zone',
    diet: 'Filters plankton from the water', facts: ['One mussel can filter up to 70 liters of water a day', 'Holds on to rocks with strong threads called byssus'],
    safety: 'Safe', careTip: 'Don’t pull it off the rock — it’s hard for it to reattach',
  },
  'asterias rubens': {
    name: 'Common starfish', shape: 'Five arms and a rough back', habitat: 'Rocks and seaweed at the lower shore',
    diet: 'Mussels and other molluscs', facts: ['Can regrow a lost arm', 'Pushes its stomach out of its body to eat a mussel', 'Has tiny eyes at the tips of its arms'],
    safety: 'Safe, but don’t keep it out of water for long', careTip: 'Keep it in water — it can’t breathe in air',
  },
  'strongylocentrotus droebachiensis': {
    name: 'Green sea urchin', shape: 'A ball covered in green spines', habitat: 'Rocky seabed, deeper rock pools',
    diet: 'Seaweed', facts: ['Its mouth underneath has 5 teeth called “Aristotle’s lantern”', 'Walks on hundreds of tiny suction feet'],
    safety: 'Spines are prickly — use gloves', careTip: 'Put it back in the pool spines up',
  },
  'aurelia aurita': {
    name: 'Moon jellyfish', shape: 'A clear dome with four rings', habitat: 'Open water, often washed ashore',
    diet: 'Plankton', facts: ['It is 98% water', 'The four rings on its dome are its stomachs'],
    safety: 'Stings mildly — better not to touch', careTip: 'Don’t touch washed-up jellyfish with bare hands',
  },
  'littorina littorea': {
    name: 'Common periwinkle', shape: 'A small spiral shell', habitat: 'Rocks uncovered at low tide',
    diet: 'Scrapes algae with a rough tongue', facts: ['Closes its shell with a little “door”', 'Can live for hours without water'],
    safety: 'Safe', careTip: 'Put it back on the same rock',
  },
  'pagurus bernhardus': {
    name: 'Hermit crab', shape: 'Soft belly hidden inside a borrowed shell', habitat: 'Rock pools at low tide',
    diet: 'Eats almost anything', facts: ['Moves to a bigger shell as it grows', 'Sometimes carries a sea anemone bodyguard on its shell'],
    safety: 'Can pinch with its claw', careTip: 'Never pull it out of its shell!',
  },
  'actinia equina': {
    name: 'Beadlet anemone', shape: 'A red jelly blob; underwater a flower with tentacles', habitat: 'Rocks and cliffs',
    diet: 'Tiny crustaceans and fish', facts: ['It’s an animal, not a flower', 'At low tide it curls into a ball to stay wet'],
    safety: 'Sticky tentacles, harmless to people', careTip: 'Don’t pull it off the rock',
  },
  'arenicola marina': {
    name: 'Lugworm', shape: 'A thick worm living in a U-shaped burrow', habitat: 'Sandy flats',
    diet: 'Swallows sand and digests the tiny food in it', facts: ['You can spot it by the sandy “spaghetti” piles it leaves', 'Breathes with feathery gills'],
    safety: 'Safe', careTip: 'Don’t dig up the burrows — just admire the piles',
  },
  'fucus vesiculosus': {
    name: 'Bladder wrack', shape: 'Brown ribbons with air bubbles', habitat: 'Rocks in the tidal zone',
    diet: 'Photosynthesis — it eats sunlight', facts: ['The bubbles help it float closer to the light', 'Pop a bubble and it clicks'],
    safety: 'Safe, but slippery', careTip: 'Step carefully — crabs hide underneath',
  },
  'hippocampus hippocampus': {
    name: 'Short-snouted seahorse', shape: 'A horse-like head and a curled tail', habitat: 'Seaweed and seagrass beds',
    diet: 'Tiny crustaceans', facts: ['The dad carries the babies', 'Each eye moves on its own'],
    safety: 'Protected species — photos only!', careTip: 'Don’t take it out of the water; photograph and let it be',
  },
  'octopus vulgaris': {
    name: 'Common octopus', shape: 'A soft body and eight arms with suckers', habitat: 'Cracks between rocks',
    diet: 'Crabs and molluscs', facts: ['Has three hearts and blue blood', 'Changes color in a split second', 'Very clever — can open jars'],
    safety: 'Can bite — don’t pick it up', careTip: 'Watch from a distance',
  },
};

export function findStarter(key: string): Species | undefined {
  return starterDex.find((x) => x.key === key);
}

/** Тексты вида на нужном языке: для видов из справочника есть перевод, карточки от Claude — как есть. */
export function localizeSpecies(sp: Species, lang: Lang): Species {
  const base = findStarter(sp.key);
  if (!base) return sp;
  if (lang === 'en' && starterEn[sp.key]) return { ...base, ...starterEn[sp.key], lang: 'en' };
  return base;
}

/** Миграция карточек, сохранённых старой версией (поле nameRu). */
export function migrateCatch(c: Catch): Catch {
  const legacy = c.species as Species & { nameRu?: string };
  if (!legacy.name && legacy.nameRu) return { ...c, species: { ...legacy, name: legacy.nameRu, lang: 'ru' } };
  return c;
}

export function clampStats(stats: CreatureStats): CreatureStats {
  const c = (n: number) => Math.max(0, Math.min(100, Math.round(Number.isFinite(n) ? n : 0)));
  return { hp: c(stats.hp), attack: c(stats.attack), defense: c(stats.defense), speed: c(stats.speed) };
}

/** Уровень вида растёт с каждой новой находкой того же вида. */
export function levelFor(count: number): number {
  return Math.min(99, 1 + Math.floor(Math.log2(Math.max(1, count)) * 3));
}
