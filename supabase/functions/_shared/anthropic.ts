// Клиент Anthropic для Edge Functions. Ключ — только в секретах Supabase (ANTHROPIC_API_KEY), в приложение не попадает.
import Anthropic from '@anthropic-ai/sdk';
import { env } from './auth.ts';
import { HttpError } from './cors.ts';

// Таймаут меньше лимита времени Edge Function (150 с на Free), один повтор при сетевых сбоях/перегрузке.
let _client: Anthropic | null = null;

export function anthropic(): Anthropic {
  if (!_client) _client = new Anthropic({ apiKey: env('ANTHROPIC_API_KEY'), maxRetries: 1, timeout: 110_000 });
  return _client;
}

/** Ошибки SDK → обобщённые ответы: перегрузка/лимиты/сеть → 503, прочее → 502. Наружу и в лог — без деталей запроса. */
export function upstreamError(e: unknown): HttpError {
  if (e instanceof HttpError) return e;
  if (e instanceof Anthropic.APIError) {
    console.error('anthropic error', e.name, e.status ?? 'no-status');
    const status = e.status ?? 0;
    if (e instanceof Anthropic.APIConnectionError || e instanceof Anthropic.RateLimitError || status === 529 || status >= 500) {
      return new HttpError(503, 'unavailable');
    }
    return new HttpError(502, 'upstream');
  }
  console.error('anthropic call failed', e instanceof Error ? e.name : typeof e);
  return new HttpError(502, 'upstream');
}

/** Текст ответа модели (все text-блоки подряд). */
export function textOf(content: ReadonlyArray<{ type: string; text?: unknown }>): string {
  return content.flatMap((b) => (b.type === 'text' && typeof b.text === 'string' ? [b.text] : [])).join('');
}
