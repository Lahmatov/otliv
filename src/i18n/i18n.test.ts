import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatClock, formatDuration, formatNumber, LANGS, resolveLang, translate, type Key } from './index.ts';

test('во всех языках есть все ключи и одинаковые {параметры}', () => {
  const base = LANGS.ru.dict;
  for (const [code, { dict }] of Object.entries(LANGS)) {
    for (const key of Object.keys(base) as Key[]) {
      assert.ok(dict[key], `${code}: нет ключа ${key}`);
      const params = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(',');
      assert.equal(params(dict[key]), params(base[key]), `${code}: параметры ${key}`);
    }
  }
});

test('выбор языка по системе и явный выбор', () => {
  assert.equal(resolveLang('system', ['ru-RU']), 'ru');
  assert.equal(resolveLang('system', ['de-DE', 'en-GB']), 'en');
  assert.equal(resolveLang('system', ['de-DE']), 'en');
  assert.equal(resolveLang('ru', ['en-US']), 'ru');
});

test('подстановка параметров', () => {
  assert.equal(translate('ru', 'tides.nextLow', { time: '13:07' }), 'Пик отлива в 13:07');
  assert.equal(translate('en', 'tides.nextLow', { time: '1:07 PM' }), 'Low tide at 1:07 PM');
});

test('форматы чисел, времени и длительности', () => {
  assert.equal(formatNumber('ru', -1.05, 2, true), '−1,05');
  assert.equal(formatNumber('en', 2.8, 1), '2.8');
  assert.equal(formatClock('ru', 13, 7), '13:07');
  assert.equal(formatClock('en', 13, 7), '1:07 PM');
  assert.equal(formatClock('en', 0, 5), '12:05 AM');
  assert.equal(formatDuration('ru', 130 * 60_000), '2 ч 10 мин');
  assert.equal(formatDuration('en', 45 * 60_000), '45 min');
});
