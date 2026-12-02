import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allDex } from './dex/index.ts';
import { portugalDex } from './dex/portugal.ts';

test('справочник: уникальные латинские имена во всех файлах', () => {
  const keys = allDex.map((e) => e.latin.trim().toLowerCase());
  const dup = keys.filter((k, i) => keys.indexOf(k) !== i);
  assert.deepEqual(dup, [], `повторы: ${dup.join(', ')}`);
});

test('справочник: объём и охват мест', () => {
  assert.ok(portugalDex.length >= 45, `литораль Португалии: ${portugalDex.length}`);
  assert.ok(allDex.length >= 250, `всего видов: ${allDex.length}`);
  for (const h of ['seashore', 'sea', 'freshwater', 'forest', 'meadow', 'city', 'mountain', 'zoo'] as const) {
    assert.ok(allDex.some((e) => e.habitat === h || e.habitats?.includes(h)), `нет видов для места ${h}`);
  }
});

test('справочник: все языки заполнены, характеристики в диапазоне', () => {
  for (const e of allDex) {
    for (const lang of ['ru', 'en', 'pt'] as const) {
      const tx = e[lang];
      assert.ok(tx, `${e.latin}: нет языка ${lang}`);
      for (const f of ['name', 'shape', 'habitat', 'diet', 'safety', 'careTip'] as const) assert.ok(tx[f]?.trim(), `${e.latin} ${lang}.${f}`);
      assert.ok(tx.facts.length >= 2, `${e.latin} ${lang}.facts`);
    }
    for (const v of Object.values(e.stats)) assert.ok(v >= 0 && v <= 100, `${e.latin} stats`);
    assert.ok(e.rarity >= 1 && e.rarity <= 5, `${e.latin} rarity`);
  }
});

test('опасные виды прямо предупреждают на всех языках', () => {
  for (const e of allDex.filter((x) => x.danger === 'venomous')) {
    assert.ok(e.ru.safety.length > 20 && e.en.safety.length > 20 && e.pt.safety.length > 20, e.latin);
  }
});
