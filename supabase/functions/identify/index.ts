// POST /functions/v1/identify — распознавание животного по фото через Claude (ключ Anthropic только на сервере).
// Тело: { lang: 'ru'|'en'|'pt', image: base64 JPEG (≤ 5 МБ), hints: { place?, beachName?, lat?, lon? } }
// Ответ: JSON по схеме identifySchema (приложение проверяет его zod-схемой). Ошибки: { error: '<code>' }.
import { anthropic, textOf, upstreamError } from '../_shared/anthropic.ts';
import { consumeQuota, requireUser } from '../_shared/auth.ts';
import { handler, HttpError, json, readJson } from '../_shared/cors.ts';
import knownSpecies from '../_shared/known-species.json' with { type: 'json' };
import { FALLBACK_BETA, identifySchema, identifySystem, identifyUserText, LANGUAGE_NAMES, MODEL, PLACES, type IdentifyHints, type PromptLang } from '../_shared/prompts.ts';

const DAILY_LIMIT = 40;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
// base64 раздувает данные в 4/3 раза + немного на остальные поля.
const MAX_BODY_BYTES = Math.ceil((MAX_IMAGE_BYTES * 4) / 3) + 16 * 1024;
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

function parseLang(v: unknown): PromptLang {
  if (typeof v === 'string' && Object.hasOwn(LANGUAGE_NAMES, v)) return v as PromptLang;
  throw new HttpError(400, 'bad_lang');
}

function parseImage(v: unknown): string {
  if (typeof v !== 'string' || v.length < 8 || v.length % 4 !== 0 || !BASE64.test(v)) throw new HttpError(400, 'bad_image');
  const padding = v.endsWith('==') ? 2 : v.endsWith('=') ? 1 : 0;
  if ((v.length / 4) * 3 - padding > MAX_IMAGE_BYTES) throw new HttpError(413, 'too_large');
  // Сигнатура JPEG FF D8 FF в base64 начинается с «/9j/».
  if (!v.startsWith('/9j/')) throw new HttpError(400, 'bad_image');
  return v;
}

const finite = (v: unknown, limit: number): number | null => (typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= limit ? v : null);

/** Подсказки необязательны: неверные значения просто отбрасываем. */
function parseHints(v: unknown): IdentifyHints {
  const h = v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  const place = typeof h.place === 'string' && (PLACES as readonly string[]).includes(h.place) ? (h.place as IdentifyHints['place']) : null;
  const beachName = typeof h.beachName === 'string' ? h.beachName.slice(0, 120) : null;
  return { place, beachName, lat: finite(h.lat, 90), lon: finite(h.lon, 180) };
}

Deno.serve(
  handler(async (req) => {
    const { supabase } = await requireUser(req);
    const body = await readJson(req, MAX_BODY_BYTES);
    const lang = parseLang(body.lang);
    const data = parseImage(body.image);
    const hints = parseHints(body.hints);

    await consumeQuota(supabase, 'identify', DAILY_LIMIT);

    let response;
    try {
      // Та же форма запроса, что и BYOK-путь в src/lib/claude.ts.
      response = await anthropic().beta.messages.create({
        model: MODEL,
        max_tokens: 16000,
        betas: [FALLBACK_BETA],
        fallbacks: 'default',
        system: [{ type: 'text', text: identifySystem(lang, knownSpecies as string[]), cache_control: { type: 'ephemeral' } }],
        output_config: { effort: 'medium', format: { type: 'json_schema', schema: identifySchema as unknown as Record<string, unknown> } },
        messages: [
          {
            role: 'user',
            content: [
              { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data } },
              { type: 'text', text: identifyUserText(hints) },
            ],
          },
        ],
      });
    } catch (e) {
      throw upstreamError(e);
    }

    if (response.stop_reason === 'refusal') return json({ error: 'refusal' }, 422);
    if (response.stop_reason === 'max_tokens') return json({ error: 'cut' }, 502);
    try {
      return json(JSON.parse(textOf(response.content)));
    } catch {
      return json({ error: 'format' }, 502);
    }
  }),
);
