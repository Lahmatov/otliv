// Сборка справочника из всех файлов src/lib/dex/*.
import { europeBirds } from './europe-birds.ts';
import { europeHerpsFish } from './europe-herps-fish.ts';
import { europeInvertebrates } from './europe-invertebrates.ts';
import { europeMammals } from './europe-mammals.ts';
import { portugalDex } from './portugal.ts';
import type { DexEntry } from './types';
import { zooAnimals } from './zoo.ts';

/** Литораль Португалии — исходный файл со своей (совместимой) схемой: дополняем полями общей схемы. */
const portugalShore: DexEntry[] = portugalDex.map((e) => ({ ...e, habitat: 'seashore', inPortugal: true }));

export const allDex: DexEntry[] = [...portugalShore, ...europeMammals, ...europeBirds, ...europeInvertebrates, ...europeHerpsFish, ...zooAnimals];
