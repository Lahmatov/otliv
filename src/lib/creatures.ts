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

export const groupInfo: Record<CreatureGroup, { label: string; emoji: string; color: string }> = {
  crab: { label: 'Панцирный', emoji: '🦀', color: '#FF8A65' },
  shell: { label: 'Ракушечный', emoji: '🐚', color: '#F6C177' },
  star: { label: 'Звёздный', emoji: '⭐', color: '#FFB703' },
  urchin: { label: 'Колючий', emoji: '🦔', color: '#9C6ADE' },
  jelly: { label: 'Желейный', emoji: '🪼', color: '#8ECAE6' },
  fish: { label: 'Плавучий', emoji: '🐟', color: '#4CC9F0' },
  worm: { label: 'Норный', emoji: '🪱', color: '#E5989B' },
  weed: { label: 'Травяной', emoji: '🌿', color: '#80B918' },
  anemone: { label: 'Цветочный', emoji: '🌺', color: '#F28482' },
  octopus: { label: 'Щупальцевый', emoji: '🐙', color: '#C77DFF' },
  other: { label: 'Загадочный', emoji: '❓', color: '#ADB5BD' },
};

export interface CreatureStats {
  hp: number; // 10..100
  attack: number;
  defense: number;
  speed: number;
}

/** Описание вида (из встроенного справочника или от Claude). */
export interface Species {
  key: string; // латинское имя в нижнем регистре, используется как id вида
  nameRu: string;
  latin: string;
  group: CreatureGroup;
  rarity: Rarity;
  shape: string; // описание формы тела
  sizeCm: string;
  habitat: string;
  diet: string;
  facts: string[];
  safety: string; // можно ли трогать
  careTip: string; // как бережно вернуть в природу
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

const s = (x: Omit<Species, 'key'>): Species => ({ ...x, key: x.latin.toLowerCase() });

// Небольшой встроенный справочник — работает без ключа и без интернета.
export const starterDex: Species[] = [
  s({
    nameRu: 'Краб-плавунец', latin: 'Liocarcinus holsatus', group: 'crab', rarity: 1,
    shape: 'Широкий плоский панцирь, задние ножки как вёсла', sizeCm: '4–6',
    habitat: 'Песчаное дно и лужи на отливе', diet: 'Мелкие рачки, моллюски, падаль',
    facts: ['Плавает боком с помощью ножек-вёсел', 'Может закапываться в песок за секунды'],
    safety: 'Может ущипнуть — бери сзади за панцирь', careTip: 'Верни в воду у кромки, не на сухой песок',
    stats: { hp: 40, attack: 55, defense: 50, speed: 70 },
  }),
  s({
    nameRu: 'Обыкновенная мидия', latin: 'Mytilus edulis', group: 'shell', rarity: 1,
    shape: 'Две вытянутые сине-чёрные створки', sizeCm: '5–10',
    habitat: 'Камни и сваи в зоне прилива', diet: 'Фильтрует планктон из воды',
    facts: ['Одна мидия очищает до 70 литров воды в день', 'Держится за камни прочными нитями — биссусом'],
    safety: 'Безопасна', careTip: 'Не отрывай от камня — ей будет трудно прикрепиться снова',
    stats: { hp: 60, attack: 5, defense: 85, speed: 2 },
  }),
  s({
    nameRu: 'Морская звезда', latin: 'Asterias rubens', group: 'star', rarity: 2,
    shape: 'Пять лучей, шершавая спинка', sizeCm: '10–30',
    habitat: 'Камни и водоросли нижней литорали', diet: 'Мидии и другие моллюски',
    facts: ['Может отрастить потерянный луч', 'Выворачивает желудок наружу, чтобы съесть мидию', 'На концах лучей — глазки'],
    safety: 'Безопасна, но не держи долго на воздухе', careTip: 'Держи в воде, на воздухе она задыхается',
    stats: { hp: 70, attack: 30, defense: 45, speed: 8 },
  }),
  s({
    nameRu: 'Морской ёж', latin: 'Strongylocentrotus droebachiensis', group: 'urchin', rarity: 3,
    shape: 'Шар с зелёными иголками', sizeCm: '5–8',
    habitat: 'Каменистое дно, глубже в лужах', diet: 'Водоросли',
    facts: ['Рот снизу — «Аристотелев фонарь» из 5 зубов', 'Ходит на сотнях ножек-присосок'],
    safety: 'Иглы колются — бери в перчатках', careTip: 'Клади иглами вверх обратно в лужу',
    stats: { hp: 55, attack: 60, defense: 90, speed: 5 },
  }),
  s({
    nameRu: 'Медуза аурелия', latin: 'Aurelia aurita', group: 'jelly', rarity: 2,
    shape: 'Прозрачный купол с четырьмя колечками', sizeCm: '10–40',
    habitat: 'Толща воды, часто выбрасывается на берег', diet: 'Планктон',
    facts: ['На 98% состоит из воды', 'Колечки на куполе — это её желудки'],
    safety: 'Слабо жжётся — лучше не трогать руками', careTip: 'Не трогай выброшенных медуз голыми руками',
    stats: { hp: 30, attack: 35, defense: 10, speed: 20 },
  }),
  s({
    nameRu: 'Литорина', latin: 'Littorina littorea', group: 'shell', rarity: 1,
    shape: 'Маленькая спиральная ракушка', sizeCm: '1–3',
    habitat: 'Камни, которые обнажаются на отливе', diet: 'Соскребает водоросли тёрочкой',
    facts: ['Закрывает домик «дверцей» — крышечкой', 'Может часами жить без воды'],
    safety: 'Безопасна', careTip: 'Верни на тот же камень',
    stats: { hp: 35, attack: 5, defense: 70, speed: 3 },
  }),
  s({
    nameRu: 'Рак-отшельник', latin: 'Pagurus bernhardus', group: 'crab', rarity: 2,
    shape: 'Мягкое брюшко спрятано в чужой ракушке', sizeCm: '3–10',
    habitat: 'Лужи на отливе', diet: 'Всеядный',
    facts: ['Меняет ракушки, когда вырастает', 'Иногда носит на домике актинию-телохранителя'],
    safety: 'Может ущипнуть клешнёй', careTip: 'Не вытаскивай из ракушки!',
    stats: { hp: 45, attack: 40, defense: 75, speed: 25 },
  }),
  s({
    nameRu: 'Актиния', latin: 'Actinia equina', group: 'anemone', rarity: 2,
    shape: 'Красный желейный бугорок, в воде — цветок со щупальцами', sizeCm: '3–7',
    habitat: 'Скалы и камни', diet: 'Мелкие рачки и рыбки',
    facts: ['Это животное, а не цветок', 'На отливе сворачивается в шарик, чтобы не высохнуть'],
    safety: 'Щупальца липкие, для человека безопасны', careTip: 'Не отрывай от камня',
    stats: { hp: 50, attack: 45, defense: 40, speed: 1 },
  }),
  s({
    nameRu: 'Пескожил', latin: 'Arenicola marina', group: 'worm', rarity: 3,
    shape: 'Толстый червь, живёт в U-образной норке', sizeCm: '10–20',
    habitat: 'Песчаные отмели', diet: 'Пропускает через себя песок',
    facts: ['Его выдают кучки песчаных «спагетти» на отмели', 'Дышит жабрами-кисточками'],
    safety: 'Безопасен', careTip: 'Не раскапывай норки — любуйся кучками',
    stats: { hp: 40, attack: 10, defense: 20, speed: 10 },
  }),
  s({
    nameRu: 'Фукус пузырчатый', latin: 'Fucus vesiculosus', group: 'weed', rarity: 1,
    shape: 'Бурые ленты с воздушными пузырьками', sizeCm: '15–90',
    habitat: 'Камни в зоне прилива', diet: 'Фотосинтез — ест солнце',
    facts: ['Пузырьки помогают водоросли держаться ближе к свету', 'Если лопнуть пузырёк — щёлкнет'],
    safety: 'Безопасен, бывает скользким', careTip: 'Ходи осторожно — под ним прячутся крабы',
    stats: { hp: 80, attack: 0, defense: 30, speed: 0 },
  }),
  s({
    nameRu: 'Морской конёк', latin: 'Hippocampus hippocampus', group: 'fish', rarity: 5,
    shape: 'Голова как у лошадки, хвост закручен', sizeCm: '8–15',
    habitat: 'Заросли водорослей и морской травы', diet: 'Крошечные рачки',
    facts: ['Малышей вынашивает папа', 'Глаза двигаются независимо друг от друга'],
    safety: 'Охраняемый вид — только фото!', careTip: 'Не доставай из воды, сфотографируй и отпусти',
    stats: { hp: 35, attack: 20, defense: 30, speed: 15 },
  }),
  s({
    nameRu: 'Осьминог', latin: 'Octopus vulgaris', group: 'octopus', rarity: 4,
    shape: 'Мягкое тело и восемь рук с присосками', sizeCm: '25–90',
    habitat: 'Щели между камнями', diet: 'Крабы и моллюски',
    facts: ['Три сердца и голубая кровь', 'Меняет цвет за долю секунды', 'Очень умный — открывает банки'],
    safety: 'Может укусить — не бери в руки', careTip: 'Наблюдай со стороны',
    stats: { hp: 65, attack: 75, defense: 40, speed: 80 },
  }),
];

export function findStarter(key: string): Species | undefined {
  return starterDex.find((x) => x.key === key);
}

export function clampStats(stats: CreatureStats): CreatureStats {
  const c = (n: number) => Math.max(0, Math.min(100, Math.round(Number.isFinite(n) ? n : 0)));
  return { hp: c(stats.hp), attack: c(stats.attack), defense: c(stats.defense), speed: c(stats.speed) };
}

/** Уровень вида растёт с каждой новой находкой того же вида. */
export function levelFor(count: number): number {
  return Math.min(99, 1 + Math.floor(Math.log2(Math.max(1, count)) * 3));
}
