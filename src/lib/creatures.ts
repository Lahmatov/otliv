import type { Lang } from '../i18n';
import type { Rarity } from '../theme';
import { portugalDex, type DexEntry, type DexGroup } from './dex/portugal';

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
  other: { emoji: '❓', color: '#8E8E93' },
};

export const ALL_GROUPS = Object.keys(groupInfo) as CreatureGroup[];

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

/** Справочник основного региона — литораль Португалии (src/lib/dex/portugal.ts). */
export const dex: DexEntry[] = portugalDex;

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
  const candidates = [...new Set(dex.map((e) => e.group))].filter((g) => g !== 'other');
  const open = candidates.filter((g) => !collected.has(g));
  const pool = open.length ? open : candidates;
  const day = Math.floor(date.getTime() / 86_400_000);
  return pool[day % pool.length];
}
