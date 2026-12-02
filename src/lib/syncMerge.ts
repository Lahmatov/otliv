// Чистая логика слияния коллекции «устройство ↔ облако» (тестируется в Node, без React Native).
// Правило: побеждает более свежая правка (updatedAt); удаление — «надгробие», которое тоже имеет время.

export interface SyncItem {
  id: string;
  updatedAt?: string;
}

export interface Tombstone {
  id: string;
  deletedAt: string;
}

export interface RemoteRow<T> {
  id: string;
  updatedAt: string;
  deleted: boolean;
  item: T | null; // null, если удалено
}

const time = (s?: string) => (s ? Date.parse(s) || 0 : 0);

export interface MergeResult<T> {
  /** Итоговый локальный список (порядок: новые находки сверху). */
  local: T[];
  /** Что отправить в облако. */
  push: T[];
  /** Какие удаления отправить в облако. */
  pushDeletes: Tombstone[];
  /** Надгробия, которые можно забыть (облако уже знает об удалении). */
  settledTombstones: string[];
}

export function mergeCollections<T extends SyncItem & { caughtAt?: string }>(local: T[], tombstones: Tombstone[], remote: RemoteRow<T>[]): MergeResult<T> {
  const byId = new Map<string, T>(local.map((x) => [x.id, x]));
  const dead = new Map(tombstones.map((t) => [t.id, t]));
  const remoteById = new Map(remote.map((r) => [r.id, r]));
  const push: T[] = [];
  const pushDeletes: Tombstone[] = [];
  const settled: string[] = [];

  for (const r of remote) {
    const mine = byId.get(r.id);
    const grave = dead.get(r.id);
    if (r.deleted) {
      // Удалено в облаке: удаляем локально, если локальная правка не новее.
      if (mine && time(mine.updatedAt) <= time(r.updatedAt)) byId.delete(r.id);
      else if (mine) push.push(mine);
      if (grave) settled.push(r.id);
      continue;
    }
    if (grave) {
      if (time(grave.deletedAt) >= time(r.updatedAt)) pushDeletes.push(grave);
      else {
        // В облаке правка новее удаления — возвращаем находку.
        if (r.item) byId.set(r.id, r.item);
        settled.push(r.id);
      }
      continue;
    }
    if (!mine) {
      if (r.item) byId.set(r.id, r.item);
    } else if (time(r.updatedAt) > time(mine.updatedAt)) {
      if (r.item) byId.set(r.id, r.item);
    } else if (time(mine.updatedAt) > time(r.updatedAt)) {
      push.push(mine);
    }
  }
  // Локальные находки, которых в облаке нет вовсе.
  for (const x of byId.values()) if (!remoteById.has(x.id) && !dead.has(x.id)) push.push(x);
  // Локальные удаления, о которых облако не знает.
  for (const t of tombstones) if (!remoteById.has(t.id)) pushDeletes.push(t);

  const merged = [...byId.values()].sort((a, b) => time(b.caughtAt) - time(a.caughtAt));
  return { local: merged, push, pushDeletes, settledTombstones: settled };
}
