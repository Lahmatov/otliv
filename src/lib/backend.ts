// Бэкенд Отлива на Supabase: аккаунты (Apple / Google / почта), облачная коллекция, серверный прокси к Claude.
// Адрес и публичный (anon) ключ проекта задаются переменными EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY
// (см. .env.example). Anon-ключ публичный по дизайну Supabase: доступ к данным ограничивают политики RLS.
import 'react-native-url-polyfill/auto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

/** Бэкенд настроен (есть адрес и ключ проекта). Без него приложение работает локально, без аккаунтов. */
export const backendConfigured = /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url) && anonKey.length > 20;

/** Сессия — в Keychain/Keystore (SecureStore), только на этом устройстве. Большие значения режем на части (лимит ~2 КБ). */
const CHUNK = 1800;
const secureStorage = {
  async getItem(key: string): Promise<string | null> {
    const count = await SecureStore.getItemAsync(`${key}.n`);
    if (!count) return SecureStore.getItemAsync(key);
    const parts: string[] = [];
    for (let i = 0; i < Number(count); i++) parts.push((await SecureStore.getItemAsync(`${key}.${i}`)) ?? '');
    return parts.join('');
  },
  async setItem(key: string, value: string): Promise<void> {
    const n = Math.ceil(value.length / CHUNK);
    for (let i = 0; i < n; i++) await SecureStore.setItemAsync(`${key}.${i}`, value.slice(i * CHUNK, (i + 1) * CHUNK), { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
    await SecureStore.setItemAsync(`${key}.n`, String(n));
  },
  async removeItem(key: string): Promise<void> {
    const count = await SecureStore.getItemAsync(`${key}.n`);
    for (let i = 0; i < Number(count ?? 0); i++) await SecureStore.deleteItemAsync(`${key}.${i}`);
    await SecureStore.deleteItemAsync(`${key}.n`);
    await SecureStore.deleteItemAsync(key);
  },
};

let _client: SupabaseClient | null = null;

export function supabase(): SupabaseClient {
  if (!backendConfigured) throw new BackendError('not_configured');
  if (!_client) {
    _client = createClient(url, anonKey, {
      auth: {
        storage: Platform.OS === 'web' ? undefined : secureStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
        flowType: 'pkce',
      },
    });
  }
  return _client;
}

export type BackendErrorCode = 'not_configured' | 'network' | 'http' | 'refusal';

export class BackendError extends Error {
  code: BackendErrorCode;
  status?: number;
  constructor(code: BackendErrorCode, status?: number) {
    super(code);
    this.code = code;
    this.status = status;
  }
}

/** Вызов Edge Function с токеном текущего пользователя (функции проверяют его и квоту). */
export async function invokeFunction(name: 'identify' | 'ask' | 'delete-account', body: unknown): Promise<unknown> {
  const sb = supabase();
  const { data: session } = await sb.auth.getSession();
  if (!session.session) throw new BackendError('http', 401);
  const { data, error } = await sb.functions.invoke(name, { body: body as Record<string, unknown> });
  if (error) {
    const status = (error as { context?: { status?: number } }).context?.status;
    if (status) {
      let code: BackendErrorCode = 'http';
      try {
        const payload = await (error as { context: Response }).context.json();
        if (payload?.error === 'refusal') code = 'refusal';
      } catch {
        // тело не JSON — оставляем http
      }
      throw new BackendError(code, status);
    }
    throw new BackendError('network');
  }
  return data;
}
