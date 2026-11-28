// Сборка справочника из всех файлов src/lib/dex/*.
// Временно: только литораль Португалии — файлы Европы и зоопарка в работе.
import { portugalDex } from './portugal.ts';
import type { DexEntry } from './types';

/** Литораль Португалии — исходный файл со своей (совместимой) схемой: дополняем полями общей схемы. */
const portugalShore: DexEntry[] = portugalDex.map((e) => ({ ...e, habitat: 'seashore', inPortugal: true }));

export const allDex: DexEntry[] = [...portugalShore];
