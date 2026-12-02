// Синхронизация коллекции с облаком семьи (Supabase): строки в таблице catches, файлы в приватном бакете catches/<uid>/.
// Логика слияния — в syncMerge.ts (покрыта тестами). Координаты в облако — только грубые (2 знака ≈ 1 км).
import { Directory, File, Paths } from 'expo-file-system';
import { BackendError, supabase } from './backend';
import { migrateCatch, type Catch } from './creatures';
import { mergeCollections, type RemoteRow, type Tombstone } from './syncMerge';

const BUCKET = 'catches';

interface CatchRow {
  id: string;
  species_key: string;
  species: Catch['species'];
  place: Catch['place'] | null;
  caught_at: string;
  beach_name: string | null;
  lat: number | null;
  lon: number | null;
  nickname: string | null;
  identified_by: Catch['identifiedBy'];
  confidence: number | null;
  photo_path: string | null;
  sticker_path: string | null;
  model_path: string | null;
  size_cm: Catch['sizeCmMeasured'] | null;
  updated_at: string;
  deleted: boolean;
}

const round2 = (n: number | null) => (n == null ? null : Math.round(n * 100) / 100);

function filesDir(): Directory {
  const dir = new Directory(Paths.document, 'catches');
  if (!dir.exists) dir.create({ idempotent: true, intermediates: true });
  return dir;
}

function localExists(uri?: string | null): boolean {
  if (!uri) return false;
  try {
    return new File(uri).exists;
  } catch {
    return false;
  }
}

function rowToCatch(r: CatchRow, local?: Catch): Catch {
  return migrateCatch({
    id: r.id,
    speciesKey: r.species_key,
    species: r.species,
    place: r.place ?? undefined,
    caughtAt: r.caught_at,
    beachName: r.beach_name,
    lat: r.lat,
    lon: r.lon,
    nickname: r.nickname,
    identifiedBy: r.identified_by,
    confidence: r.confidence,
    // Локальные файлы остаются, если уже есть на устройстве; иначе догрузим ниже.
    photoUri: local?.photoUri ?? null,
    stickerUri: local?.stickerUri ?? null,
    model: local?.model ?? null,
    sizeCmMeasured: r.size_cm,
    updatedAt: r.updated_at,
    remote: { photoPath: r.photo_path, stickerPath: r.sticker_path, modelPath: r.model_path },
  });
}

async function upload(path: string, uri: string, contentType: string): Promise<string> {
  const body = await new File(uri).arrayBuffer();
  const { error } = await supabase().storage.from(BUCKET).upload(path, body, { contentType, upsert: true });
  if (error) throw new BackendError('http', 500);
  return path;
}

async function download(path: string, name: string): Promise<string | null> {
  const { data, error } = await supabase().storage.from(BUCKET).createSignedUrl(path, 300);
  if (error || !data?.signedUrl) return null;
  const dest = new File(filesDir(), name);
  if (dest.exists) dest.delete();
  const file = await File.downloadFileAsync(data.signedUrl, dest);
  return file.uri;
}

export async function syncCollection(uid: string, catches: Catch[], tombstones: Tombstone[]): Promise<{ catches: Catch[]; tombstones: Tombstone[] }> {
  const sb = supabase();
  const { data, error } = await sb.from('catches').select('*').eq('user_id', uid);
  if (error) throw new BackendError(error.message?.includes('fetch') ? 'network' : 'http', 500);
  const rows = (data ?? []) as CatchRow[];
  const localById = new Map(catches.map((c) => [c.id, c]));
  const remote: RemoteRow<Catch>[] = rows.map((r) => ({ id: r.id, updatedAt: r.updated_at, deleted: r.deleted, item: r.deleted ? null : rowToCatch(r, localById.get(r.id)) }));

  const merged = mergeCollections(catches, tombstones, remote);
  const result = new Map(merged.local.map((c) => [c.id, c]));

  // 1. Отправляем новые и изменённые находки (с файлами).
  for (const c of merged.push) {
    const remotePaths = { ...(c.remote ?? {}) };
    if (c.photoUri && !remotePaths.photoPath && localExists(c.photoUri)) remotePaths.photoPath = await upload(`${uid}/${c.id}.jpg`, c.photoUri, 'image/jpeg');
    if (c.stickerUri && !remotePaths.stickerPath && localExists(c.stickerUri)) remotePaths.stickerPath = await upload(`${uid}/${c.id}_sticker.png`, c.stickerUri, 'image/png');
    if (c.model?.uri && !remotePaths.modelPath && localExists(c.model.uri)) {
      remotePaths.modelPath = await upload(`${uid}/${c.id}.${c.model.format}`, c.model.uri, c.model.format === 'usdz' ? 'model/vnd.usdz+zip' : 'application/octet-stream');
    }
    const row: Omit<CatchRow, 'updated_at' | 'deleted'> & { updated_at?: string; deleted: boolean } = {
      id: c.id,
      species_key: c.speciesKey,
      species: c.species,
      place: c.place ?? null,
      caught_at: c.caughtAt,
      beach_name: c.beachName,
      lat: round2(c.lat),
      lon: round2(c.lon),
      nickname: c.nickname,
      identified_by: c.identifiedBy,
      confidence: c.confidence,
      photo_path: remotePaths.photoPath ?? null,
      sticker_path: remotePaths.stickerPath ?? null,
      model_path: remotePaths.modelPath ?? null,
      size_cm: c.sizeCmMeasured ?? null,
      deleted: false,
    };
    const { data: saved, error: upErr } = await sb.from('catches').upsert(row).select('updated_at').single();
    if (upErr) throw new BackendError('http', 500);
    result.set(c.id, { ...c, remote: remotePaths, updatedAt: saved?.updated_at ?? c.updatedAt });
  }

  // 2. Отправляем удаления (строка помечается deleted, файлы удаляются).
  for (const t of merged.pushDeletes) {
    await sb.from('catches').update({ deleted: true }).eq('id', t.id);
    await sb.storage.from(BUCKET).remove([`${uid}/${t.id}.jpg`, `${uid}/${t.id}_sticker.png`, `${uid}/${t.id}.usdz`, `${uid}/${t.id}.ply`]);
  }

  // 3. Догружаем файлы находок, пришедших с других устройств семьи.
  for (const c of result.values()) {
    const patch: Partial<Catch> = {};
    if (c.remote?.photoPath && !localExists(c.photoUri)) patch.photoUri = await download(c.remote.photoPath, `${c.id}.jpg`);
    if (c.remote?.stickerPath && !localExists(c.stickerUri)) patch.stickerUri = await download(c.remote.stickerPath, `${c.id}_sticker.png`);
    if (Object.keys(patch).length) result.set(c.id, { ...c, ...patch });
  }

  const done = new Set([...merged.pushDeletes.map((t) => t.id), ...merged.settledTombstones]);
  const order = merged.local.map((c) => c.id);
  return { catches: order.map((id) => result.get(id)!).filter(Boolean), tombstones: tombstones.filter((t) => !done.has(t.id)) };
}
