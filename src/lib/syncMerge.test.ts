import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeCollections, type RemoteRow } from './syncMerge.ts';

type C = { id: string; updatedAt?: string; caughtAt: string; nickname?: string };
const c = (id: string, updatedAt: string, nickname?: string): C => ({ id, updatedAt, caughtAt: updatedAt, nickname });
const r = (item: C, deleted = false): RemoteRow<C> => ({ id: item.id, updatedAt: item.updatedAt!, deleted, item: deleted ? null : item });

test('новые локальные уходят в облако, новые облачные приходят на устройство', () => {
  const res = mergeCollections([c('a', '2026-12-01T10:00:00Z')], [], [r(c('b', '2026-12-01T11:00:00Z'))]);
  assert.deepEqual(res.push.map((x) => x.id), ['a']);
  assert.deepEqual(res.local.map((x) => x.id).sort(), ['a', 'b']);
});

test('побеждает более свежая правка', () => {
  const local = [c('a', '2026-12-01T10:00:00Z', 'Старое')];
  const res = mergeCollections(local, [], [r(c('a', '2026-12-02T10:00:00Z', 'Новое'))]);
  assert.equal(res.local[0].nickname, 'Новое');
  assert.equal(res.push.length, 0);
  const res2 = mergeCollections([c('a', '2026-12-03T10:00:00Z', 'Моё')], [], [r(c('a', '2026-12-02T10:00:00Z', 'Облако'))]);
  assert.equal(res2.local[0].nickname, 'Моё');
  assert.deepEqual(res2.push.map((x) => x.id), ['a']);
});

test('удаление на устройстве отправляется и не воскресает', () => {
  const res = mergeCollections([], [{ id: 'a', deletedAt: '2026-12-02T10:00:00Z' }], [r(c('a', '2026-12-01T10:00:00Z'))]);
  assert.deepEqual(res.local, []);
  assert.deepEqual(res.pushDeletes.map((t) => t.id), ['a']);
});

test('удаление в облаке убирает находку с устройства', () => {
  const res = mergeCollections([c('a', '2026-12-01T10:00:00Z')], [], [{ id: 'a', updatedAt: '2026-12-02T10:00:00Z', deleted: true, item: null }]);
  assert.deepEqual(res.local, []);
});
