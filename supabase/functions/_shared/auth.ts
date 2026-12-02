// Пользователь из заголовка Authorization (JWT Supabase). Клиент создаётся «от имени пользователя»,
// поэтому RPC вроде consume_ai_quota видят auth.uid() и подчиняются RLS.
import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import { HttpError } from './cors.ts';

export function env(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`missing env ${name}`);
  return value;
}

export interface AuthedRequest {
  user: User;
  /** Клиент с правами пользователя (anon key + его JWT). */
  supabase: SupabaseClient;
}

export async function requireUser(req: Request): Promise<AuthedRequest> {
  const authorization = req.headers.get('Authorization') ?? '';
  const token = authorization.match(/^Bearer\s+(.+)$/i)?.[1]?.trim();
  if (!token) throw new HttpError(401, 'unauthorized');
  const supabase = createClient(env('SUPABASE_URL'), env('SUPABASE_ANON_KEY'), {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) throw new HttpError(401, 'unauthorized');
  return { user: data.user, supabase };
}

/** Атомарно списывает один запрос из дневной квоты; 429 { error: 'quota' }, если лимит исчерпан. */
export async function consumeQuota(supabase: SupabaseClient, kind: 'identify' | 'ask', dailyLimit: number): Promise<void> {
  const { data, error } = await supabase.rpc('consume_ai_quota', { kind, daily_limit: dailyLimit });
  if (error) {
    console.error('quota rpc failed', error.code);
    throw new HttpError(503, 'unavailable');
  }
  if (data !== true) throw new HttpError(429, 'quota');
}
