import { test } from 'node:test';
import assert from 'node:assert/strict';
import { portugalDex } from './dex/portugal.ts';

test('справочник Португалии: ≥45 видов, уникальные ключи, все языки заполнены', () => {
  assert.ok(portugalDex.length >= 45, `видов: ${portugalDex.length}`);
  const keys = portugalDex.map((e) => e.latin.trim().toLowerCase());
  assert.equal(new Set(keys).size, keys.length, 'латинские имена должны быть уникальны');
  for (const e of portugalDex) {
    for (const lang of ['ru', 'en', 'pt'] as const) {
      const tx = e[lang];
      for (const f of ['name', 'shape', 'habitat', 'diet', 'safety', 'careTip'] as const) assert.ok(tx[f].trim(), `${e.latin} ${lang}.${f}`);
      assert.ok(tx.facts.length >= 2, `${e.latin} ${lang}.facts`);
    }
    for (const v of Object.values(e.stats)) assert.ok(v >= 0 && v <= 100, `${e.latin} stats`);
  }
});

test('опасные виды прямо предупреждают', () => {
  for (const e of portugalDex.filter((x) => x.danger === 'venomous')) {
    assert.ok(e.ru.safety.length > 20 && e.pt.safety.length > 20, e.latin);
  }
});
