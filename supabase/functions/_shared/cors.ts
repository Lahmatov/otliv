// CORS и общий каркас обработчика для всех Edge Functions «Отлива».
// Мобильное приложение CORS не требует, но supabase-js (и веб-сборка Expo) шлёт preflight — отвечаем единообразно.

export const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Max-Age': '86400',
};

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

/** Ошибка с HTTP-статусом и телом-кодом ({ error: '<code>' }) — текст для ребёнка подбирает приложение. */
export class HttpError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

/** Тело запроса как JSON-объект с ограничением размера (до разбора, чтобы не держать в памяти лишнее). */
export async function readJson(req: Request, maxBytes: number): Promise<Record<string, unknown>> {
  const declared = Number(req.headers.get('content-length') ?? '0');
  if (declared > maxBytes) throw new HttpError(413, 'too_large');
  const raw = await req.text();
  if (raw.length > maxBytes) throw new HttpError(413, 'too_large');
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    throw new HttpError(400, 'bad_json');
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new HttpError(400, 'bad_request');
  return body as Record<string, unknown>;
}

/** Обёртка: OPTIONS → 204, только POST, HttpError → JSON-ответ, прочие ошибки → 500 без подробностей. */
export function handler(fn: (req: Request) => Promise<Response>): (req: Request) => Promise<Response> {
  return async (req) => {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders });
    if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
    try {
      return await fn(req);
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.code }, e.status);
      // Только тип ошибки — без тел запросов, фото и ключей.
      console.error('unhandled', e instanceof Error ? e.name : typeof e);
      return json({ error: 'internal' }, 500);
    }
  };
}
