// POST /functions/v1/delete-account — полное удаление аккаунта (App Store 5.1.1(v), GDPR ст. 17).
// 1) все файлы пользователя в бакете catches (`${uid}/…`); 2) auth.admin.deleteUser — строки profiles/catches/ai_usage
// удаляются каскадом (on delete cascade). Ответ: { ok: true }.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { env, requireUser } from '../_shared/auth.ts';
import { handler, HttpError, json } from '../_shared/cors.ts';

const BUCKET = 'catches';
const PAGE = 1000;

/** Все пути объектов под префиксом (с обходом вложенных «папок» на всякий случай). */
async function listAll(admin: SupabaseClient, prefix: string): Promise<string[]> {
  const paths: string[] = [];
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await admin.storage.from(BUCKET).list(prefix, { limit: PAGE, offset, sortBy: { column: 'name', order: 'asc' } });
    if (error) throw error;
    for (const item of data) {
      const path = `${prefix}/${item.name}`;
      // У «папок» нет id — спускаемся внутрь.
      if (item.id == null) paths.push(...(await listAll(admin, path)));
      else paths.push(path);
    }
    if (data.length < PAGE) return paths;
  }
}

Deno.serve(
  handler(async (req) => {
    const { user } = await requireUser(req);
    const uid = user.id;
    const admin = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });

    try {
      const paths = await listAll(admin, uid);
      for (let i = 0; i < paths.length; i += PAGE) {
        const { error } = await admin.storage.from(BUCKET).remove(paths.slice(i, i + PAGE));
        if (error) throw error;
      }
    } catch (e) {
      console.error('storage cleanup failed', e instanceof Error ? e.name : typeof e);
      throw new HttpError(500, 'storage');
    }

    const { error } = await admin.auth.admin.deleteUser(uid);
    if (error) {
      console.error('deleteUser failed', error.status ?? 'no-status');
      throw new HttpError(500, 'delete_failed');
    }
    return json({ ok: true });
  }),
);
