import type { Lang } from '../i18n';
import type { Rarity } from '../theme';
import { allDex } from './dex/index';
import type { DexContinent, DexEntry, DexGroup, DexHabitat, DexIucn } from './dex/types';

// Типы-«стихии» морских жителей — как у карточных игр. Название — в словаре (`group.<id>`).
export type CreatureGroup = DexGroup;
export type Zone = DexEntry['zone'];
export type Danger = DexEntry['danger'];

/** Эмодзи и цвет типа. */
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
  slug: { emoji: '🐌', color: '#E36FB0' },
  mammal: { emoji: '🦊', color: '#C8875A' },
  bird: { emoji: '🐦', color: '#3FA7D6' },
  insect: { emoji: '🐝', color: '#E0B000' },
  spider: { emoji: '🕷️', color: '#7A6F9B' },
  reptile: { emoji: '🦎', color: '#4CAF50' },
  amphibian: { emoji: '🐸', color: '#7CC24D' },
  other: { emoji: '❓', color: '#8E8E93' },
};

export const ALL_GROUPS = Object.keys(groupInfo) as CreatureGroup[];

export type Habitat = DexHabitat;
export const habitatInfo: Record<Habitat, { emoji: string }> = {
  seashore: { emoji: '🏖️' },
  sea: { emoji: '🌊' },
  freshwater: { emoji: '🏞️' },
  forest: { emoji: '🌲' },
  meadow: { emoji: '🌼' },
  city: { emoji: '🏙️' },
  mountain: { emoji: '⛰️' },
  zoo: { emoji: '🦁' },
};
export const ALL_HABITATS = Object.keys(habitatInfo) as Habitat[];

/** Где ребёнок фотографирует (выбирается перед съёмкой) → какие места обитания там встречаются. */
export type Place = 'beach' | 'nature' | 'city' | 'zoo';
export const placeHabitats: Record<Place, Habitat[]> = {
  beach: ['seashore', 'sea'],
  nature: ['forest', 'meadow', 'freshwater', 'mountain'],
  city: ['city', 'freshwater', 'meadow'],
  zoo: ['zoo', 'sea'],
};

export interface CreatureStats {
  hp: number; // 0..100
  attack: number;
  defense: number;
  speed: number;
}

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
  key: string; // латинское имя в нижнем регистре — id вида
  /** Язык текстов (для карточек от Claude — язык интерфейса в момент распознавания). */
  lang?: Lang;
  latin: string;
  group: CreatureGroup;
  rarity: Rarity;
  sizeCm: string;
  stats: CreatureStats;
  zone?: Zone;
  danger?: Danger;
  protected?: boolean;
  emoji?: string;
  habitatKind?: Habitat;
  iucn?: DexIucn;
  continent?: DexContinent;
  inPortugal?: boolean;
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
  /** Где сделано фото. */
  place?: Place;
  /** Вырезанный «стикер» (PNG с прозрачным фоном и белой обводкой). */
  stickerUri?: string | null;
  /** 3D-скан формы (LiDAR на iPhone — usdz, ARCore Depth на Android — ply). */
  model?: { uri: string; format: 'usdz' | 'ply'; previewUri: string | null } | null;
  /** Размер, измеренный сканером (см) — точнее оценки по фото. */
  sizeCmMeasured?: { x: number; y: number; z: number } | null;
  /** Время последнего изменения (для синхронизации) и пути в облачном хранилище. */
  updatedAt?: string;
  remote?: { photoPath?: string | null; stickerPath?: string | null; modelPath?: string | null };
  identifiedBy: 'claude' | 'manual';
  confidence: number | null; // 0..1
}

/** Весь справочник: литораль Португалии + животные Европы + зоопарк (src/lib/dex/). */
export const dex: DexEntry[] = allDex;

export const dexKey = (latin: string) => latin.trim().toLowerCase();

const byKey = new Map(dex.map((e) => [dexKey(e.latin), e]));

export function findDex(key: string): DexEntry | undefined {
  return byKey.get(dexKey(key));
}

export function speciesFromDex(e: DexEntry, lang: Lang): Species {
  const text = e[lang] ?? e.en;
  return {
    key: dexKey(e.latin),
    lang,
    latin: e.latin,
    group: e.group,
    rarity: e.rarity,
    sizeCm: e.sizeCm,
    stats: clampStats(e.stats),
    zone: e.zone,
    danger: e.danger,
    protected: e.protected,
    emoji: e.emoji,
    habitatKind: e.habitat,
    iucn: e.iucn,
    continent: e.continent,
    inPortugal: e.inPortugal,
    ...text,
  };
}

/** Тексты вида на нужном языке: вид из справочника — выверенные тексты, иначе карточка как есть. */
export function localizeSpecies(sp: Species, lang: Lang): Species {
  const e = findDex(sp.key);
  return e ? speciesFromDex(e, lang) : sp;
}

/** Эмодзи карточки: своё у вида из справочника, иначе — эмодзи типа. */
export function speciesEmoji(sp: Species): string {
  return sp.emoji ?? groupInfo[sp.group]?.emoji ?? '❓';
}

/** Миграция карточек, сохранённых старыми версиями (поле nameRu, неизвестный тип). */
export function migrateCatch(c: Catch): Catch {
  const legacy = c.species as Species & { nameRu?: string };
  let species: Species = legacy;
  if (!legacy.name && legacy.nameRu) species = { ...legacy, name: legacy.nameRu, lang: 'ru' };
  if (!(species.group in groupInfo)) species = { ...species, group: 'other' };
  return species === legacy ? c : { ...c, species };
}

export function clampStats(stats: CreatureStats): CreatureStats {
  const c = (n: number) => Math.max(0, Math.min(100, Math.round(Number.isFinite(n) ? n : 0)));
  return { hp: c(stats.hp), attack: c(stats.attack), defense: c(stats.defense), speed: c(stats.speed) };
}

/** Уровень вида растёт с каждой новой находкой того же вида. */
export function levelFor(count: number): number {
  return Math.min(99, 1 + Math.floor(Math.log2(Math.max(1, count)) * 3));
}

/** Необязательное задание дня: тип, которого ещё нет в коллекции (детерминированно по дате). */
export function questGroup(date: Date, collected: Set<CreatureGroup>): CreatureGroup {
  const candidates = [...new Set(dex.filter((e) => e.habitat !== 'zoo').map((e) => e.group))].filter((g) => g !== 'other');
  const open = candidates.filter((g) => !collected.has(g));
  const pool = open.length ? open : candidates;
  const day = Math.floor(date.getTime() / 86_400_000);
  return pool[day % pool.length];
}

/** Место встречи вида (из справочника или из ответа Claude). */
export function speciesHabitat(sp: Species): Habitat {
  return sp.habitatKind ?? (sp.zone ? 'seashore' : 'meadow');
}
