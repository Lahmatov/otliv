import { useAuth } from './auth';
import type { AiTransport } from './claude';
import { useApp } from './store';

/** Как распознавать: через аккаунт Отлива (основной путь), иначе своим ключом взрослого; null — никак (ручной выбор). */
export function useAiTransport(): AiTransport | null {
  const { apiKey } = useApp();
  const auth = useAuth();
  if (auth.available && auth.registered) return { kind: 'account' };
  if (apiKey) return { kind: 'byok', apiKey };
  return null;
}

/** Нужна регистрация семьи: бэкенд подключён, а аккаунта (с согласием родителя) ещё нет. */
export function useNeedsAccount(): boolean {
  const auth = useAuth();
  return auth.available && auth.ready && !auth.registered;
}
