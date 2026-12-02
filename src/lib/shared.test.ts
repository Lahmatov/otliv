// Копии общего кода в supabase/functions/_shared/ должны совпадать с исходниками приложения.
// Если тест упал — запусти `npm run sync:shared` и закоммить результат.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { allDex } from './dex/index.ts';

const HEADER = '// GENERATED from src/lib/prompts.ts — do not edit';
const shared = new URL('../../supabase/functions/_shared/', import.meta.url);

test('_shared/prompts.ts — точная копия src/lib/prompts.ts', () => {
  const source = readFileSync(new URL('./prompts.ts', import.meta.url), 'utf8');
  const copy = readFileSync(new URL('prompts.ts', shared), 'utf8');
  const [first, ...rest] = copy.split('\n');
  assert.equal(first, HEADER, 'нет строки-заголовка GENERATED');
  assert.equal(rest.join('\n'), source, 'копия устарела — запусти npm run sync:shared');
});

test('_shared/known-species.json — текущий список латинских имён справочника', () => {
  const json = JSON.parse(readFileSync(new URL('known-species.json', shared), 'utf8'));
  assert.deepEqual(json, allDex.map((e) => e.latin), 'список устарел — запусти npm run sync:shared');
});
