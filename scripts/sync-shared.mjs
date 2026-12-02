// Синхронизирует общий код приложения с Supabase Edge Functions:
//   • src/lib/prompts.ts           → supabase/functions/_shared/prompts.ts (дословно + строка-заголовок)
//   • латинские имена справочника   → supabase/functions/_shared/known-species.json
// Запуск: npm run sync:shared   (node --experimental-strip-types scripts/sync-shared.mjs)
// Проверка, что копии свежие: src/lib/shared.test.ts (npm test).
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sharedDir = path.join(root, 'supabase/functions/_shared');
export const HEADER = '// GENERATED from src/lib/prompts.ts — do not edit';

await mkdir(sharedDir, { recursive: true });

const prompts = await readFile(path.join(root, 'src/lib/prompts.ts'), 'utf8');
await writeFile(path.join(sharedDir, 'prompts.ts'), `${HEADER}\n${prompts}`);

// Модули справочника — чистый TS без зависимостей от RN: импортируем напрямую (нужен --experimental-strip-types).
const { allDex } = await import('../src/lib/dex/index.ts');
const latin = allDex.map((e) => e.latin);
await writeFile(path.join(sharedDir, 'known-species.json'), `${JSON.stringify(latin, null, 2)}\n`);

console.log(`sync:shared — prompts.ts скопирован, known-species.json: ${latin.length} видов`);
