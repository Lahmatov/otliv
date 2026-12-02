// POST /functions/v1/ask — чат «Спроси меня» с животным из коллекции.
// Тело: { lang, card: { name, latin, shape, sizeCm, habitat, diet }, history: [{ role, text }], question }
// Ответ: { text } или { refusal: true }. Ошибки: { error: '<code>' }.
import { anthropic, textOf, upstreamError } from '../_shared/anthropic.ts';
import { consumeQuota, requireUser } from '../_shared/auth.ts';
import { handler, HttpError, json, readJson } from '../_shared/cors.ts';
import { askMessages, askSystem, FALLBACK_BETA, LANGUAGE_NAMES, MAX_QUESTION_LENGTH, MODEL, type ChatTurnData, type PromptLang, type SpeciesCard } from '../_shared/prompts.ts';

const DAILY_LIMIT = 150;
const MAX_BODY_BYTES = 64 * 1024;
const MAX_HISTORY_ITEMS = 40;
const MAX_TURN_TEXT = 4000;
const MAX_CARD_FIELD = 1000;
const CARD_FIELDS = ['name', 'latin', 'shape', 'sizeCm', 'habitat', 'diet'] as const;

function parseLang(v: unknown): PromptLang {
  if (typeof v === 'string' && Object.hasOwn(LANGUAGE_NAMES, v)) return v as PromptLang;
  throw new HttpError(400, 'bad_lang');
}

function parseCard(v: unknown): SpeciesCard {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new HttpError(400, 'bad_card');
  const c = v as Record<string, unknown>;
  const card = {} as Record<(typeof CARD_FIELDS)[number], string>;
  for (const f of CARD_FIELDS) {
    const value = c[f] ?? '';
    if (typeof value !== 'string' || value.length > MAX_CARD_FIELD) throw new HttpError(400, 'bad_card');
    card[f] = value;
  }
  if (!card.name && !card.latin) throw new HttpError(400, 'bad_card');
  return card;
}

function parseHistory(v: unknown): ChatTurnData[] {
  if (v == null) return [];
  if (!Array.isArray(v) || v.length > MAX_HISTORY_ITEMS) throw new HttpError(400, 'bad_history');
  return v.map((t) => {
    const turn = t as Record<string, unknown> | null;
    if (!turn || (turn.role !== 'user' && turn.role !== 'assistant') || typeof turn.text !== 'string' || turn.text.length > MAX_TURN_TEXT) {
      throw new HttpError(400, 'bad_history');
    }
    return { role: turn.role, text: turn.text };
  });
}

function parseQuestion(v: unknown): string {
  if (typeof v !== 'string') throw new HttpError(400, 'bad_question');
  const q = v.trim();
  if (!q || q.length > MAX_QUESTION_LENGTH) throw new HttpError(400, 'bad_question');
  return q;
}

Deno.serve(
  handler(async (req) => {
    const { supabase } = await requireUser(req);
    const body = await readJson(req, MAX_BODY_BYTES);
    const lang = parseLang(body.lang);
    const card = parseCard(body.card);
    const history = parseHistory(body.history);
    const question = parseQuestion(body.question);

    await consumeQuota(supabase, 'ask', DAILY_LIMIT);

    let response;
    try {
      // Та же форма запроса, что и BYOK-путь в src/lib/claude.ts.
      response = await anthropic().beta.messages.create({
        model: MODEL,
        max_tokens: 2000,
        betas: [FALLBACK_BETA],
        fallbacks: 'default',
        system: askSystem(lang, card),
        output_config: { effort: 'low' },
        messages: askMessages(history, question),
      });
    } catch (e) {
      throw upstreamError(e);
    }

    if (response.stop_reason === 'refusal') return json({ refusal: true });
    return json({ text: textOf(response.content).trim() });
  }),
);
