// Общий формат справочника «Отлива» для всех регионов и мест (пляж, природа, город, зоопарк).
// Каждый файл в src/lib/dex/ экспортирует массив DexEntry; ключ вида — латинское имя в нижнем регистре,
// поэтому латинские имена должны быть уникальны во ВСЕХ файлах справочника (проверяет src/lib/dex.test.ts).

export type DexGroup =
  // морские и литоральные
  | 'crab' // все ракообразные: крабы, креветки, усоногие, мокрицы
  | 'shell' // двустворки, брюхоногие с раковиной (в т.ч. наземные улитки), блюдечки
  | 'star' // морские звёзды и офиуры
  | 'urchin'
  | 'jelly'
  | 'fish' // все рыбы — морские и пресноводные
  | 'worm'
  | 'weed' // водоросли
  | 'anemone'
  | 'octopus' // головоногие
  | 'slug' // голожаберные, морские зайцы, слизни
  // сухопутные
  | 'mammal'
  | 'bird'
  | 'insect' // включая бабочек, жуков, пчёл, стрекоз
  | 'spider' // пауки, клещи, скорпионы, многоножки
  | 'reptile'
  | 'amphibian'
  | 'other';

/** Где ребёнок чаще всего встретит животное. */
export type DexHabitat = 'seashore' | 'sea' | 'freshwater' | 'forest' | 'meadow' | 'city' | 'mountain' | 'zoo';

export type DexZone = 'splash' | 'upper' | 'middle' | 'lower' | 'pools' | 'sand' | 'washed-up';
export type DexDanger = 'none' | 'pinch' | 'prickly' | 'sting' | 'bite' | 'venomous';
/** Природоохранный статус МСОП (IUCN Red List). */
export type DexIucn = 'LC' | 'NT' | 'VU' | 'EN' | 'CR' | 'EW' | 'DD';
export type DexContinent = 'europe' | 'africa' | 'asia' | 'north-america' | 'south-america' | 'oceania' | 'antarctica' | 'arctic';

export interface DexText {
  name: string; // общеупотребительное название на этом языке
  shape: string; // внешний вид + 2–3 приметы, по которым узнать
  habitat: string; // где искать (для зоопарка — где живёт в дикой природе)
  diet: string;
  facts: string[]; // 3 удивительных и ПРАВДИВЫХ факта для детей
  safety: string; // можно ли трогать/подходить, кусается/жалит/ядовит; что делать
  careTip: string; // как вести себя бережно (не кормить, не шуметь, не трогать гнёзда…)
}

export interface DexEntry {
  latin: string; // принятое научное название
  group: DexGroup;
  habitat: DexHabitat; // основное место встречи
  habitats?: DexHabitat[]; // дополнительные места встречи
  zone?: DexZone; // только для литорали
  rarity: 1 | 2 | 3 | 4 | 5; // насколько редко ребёнок встретит (для зоопарка — насколько редко в зоопарках Европы)
  sizeCm: string;
  danger: DexDanger;
  protected?: boolean; // охраняется законом в ЕС/Португалии
  iucn?: DexIucn;
  inPortugal?: boolean; // встречается в дикой природе Португалии
  continent?: DexContinent; // для зоопарковых — откуда родом
  emoji: string;
  stats: { hp: number; attack: number; defense: number; speed: number }; // 10..100 по реальным свойствам
  ru: DexText;
  en: DexText;
  pt: DexText; // европейский португальский (pt-PT)
}
