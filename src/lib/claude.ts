// Распознавание животных по фото и вопросы о них через Claude.
// Два транспорта:
//   • account — через аккаунт Отлива: запрос уходит в Supabase Edge Function, ключ Anthropic хранится только на сервере;
//   • byok    — свой ключ Anthropic взрослого (SecureStore), запрос прямо с устройства.
// Промпты и схема — общие с сервером (src/lib/prompts.ts).
import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import type { Lang } from '../i18n';
import type { Rarity } from '../theme';
import { invokeFunction, BackendError } from './backend';
import { clampStats, dex, dexKey, findDex, speciesFromDex, type CreatureGroup, type Habitat, type Species } from './creatures';
import { askMessages, askSystem, FALLBACK_BETA, GROUPS, HABITATS, identifySchema, identifySystem, identifyUserText, MAX_QUESTION_LENGTH, MODEL } from './prompts';

export { MAX_QUESTION_LENGTH };

export type AiTransport = { kind: 'account' } | { kind: 'byok'; apiKey: string };

function client(apiKey: string) {
  // Ключ принадлежит взрослому и хранится только на его устройстве, поэтому вызов с устройства допустим (BYOK).
  return new Anthropic({ apiKey, dangerouslyAllowBrowser: true, maxRetries: 2, timeout: 90_000 });
}

const IdentifyResult = z.object({
  is_animal: z.boolean(),
  confidence: z.number(),
  greeting: z.string(),
  species: z.object({
    name: z.string(),
    latin: z.string(),
    group: z.enum(GROUPS as unknown as [CreatureGroup, ...CreatureGroup[]]),
    rarity: z.number(),
    shape: z.string(),
    size_cm: z.string(),
    habitat: z.string(),
    habitat_kind: z.enum(HABITATS as unknown as [Habitat, ...Habitat[]]),
    diet: z.string(),
    facts: z.array(z.string()),
    safety: z.string(),
    care_tip: z.string(),
    stats: z.object({ hp: z.number(), attack: z.number(), defense: z.number(), speed: z.number() }),
  }),
});

export const knownLatin = dex.map((e) => e.latin);

export interface IdentifyInput {
  transport: AiTransport;
  lang: Lang;
  base64Jpeg: string;
  beachName?: string | null;
  /** Где ребёнок сейчас (подсказка для модели). */
  place?: 'beach' | 'nature' | 'city' | 'zoo';
  lat?: number | null;
  lon?: number | null;
}

export interface IdentifyOutput {
  isAnimal: boolean;
  confidence: number;
  greeting: string;
  species: Species;
}

export type ClaudeErrorCode = 'auth' | 'perm' | 'rate' | 'conn' | 'server' | 'refusal' | 'cut' | 'format' | 'quota' | 'signin';

/** Ошибка с кодом — текст подбирается на языке интерфейса (ключ `claude.<code>`). */
export class ClaudeError extends Error {
  code: ClaudeErrorCode;
  status?: number;
  constructor(code: ClaudeErrorCode, status?: number) {
    super(code);
    this.code = code;
    this.status = status;
  }
}

function toClaudeError(e: unknown): ClaudeError {
  if (e instanceof ClaudeError) return e;
  if (e instanceof BackendError) {
    if (e.status === 401) return new ClaudeError('signin');
    if (e.status === 429) return new ClaudeError('quota');
    if (e.code === 'refusal') return new ClaudeError('refusal');
    if (e.code === 'network') return new ClaudeError('conn');
    return new ClaudeError('server', e.status);
  }
  if (e instanceof Anthropic.AuthenticationError) return new ClaudeError('auth');
  if (e instanceof Anthropic.PermissionDeniedError) return new ClaudeError('perm');
  if (e instanceof Anthropic.RateLimitError) return new ClaudeError('rate');
  if (e instanceof Anthropic.APIConnectionError) return new ClaudeError('conn');
  if (e instanceof Anthropic.APIError) return new ClaudeError('server', e.status);
  return new ClaudeError('server');
}

/** Сырой JSON ответа модели (по схеме identifySchema) — через выбранный транспорт. */
async function identifyRaw(input: IdentifyInput): Promise<unknown> {
  const hints = { place: input.place ?? null, beachName: input.beachName ?? null, lat: input.lat ?? null, lon: input.lon ?? null };
  if (input.transport.kind === 'account') {
    return invokeFunction('identify', { lang: input.lang, image: input.base64Jpeg, hints });
  }
  let response;
  try {
    response = await client(input.transport.apiKey).beta.messages.create({
      model: MODEL,
      max_tokens: 16000,
      betas: [FALLBACK_BETA],
      fallbacks: 'default',
      // Длинный стабильный системный промпт (со списком видов справочника) кешируется.
      system: [{ type: 'text', text: identifySystem(input.lang, knownLatin), cache_control: { type: 'ephemeral' } }],
      output_config: { effort: 'medium', format: { type: 'json_schema', schema: identifySchema as unknown as Record<string, unknown> } },
      messages: [
        {
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: input.base64Jpeg } },
            { type: 'text', text: identifyUserText(hints) },
          ],
        },
      ],
    });
  } catch (e) {
    throw toClaudeError(e);
  }
  if (response.stop_reason === 'refusal') throw new ClaudeError('refusal');
  if (response.stop_reason === 'max_tokens') throw new ClaudeError('cut');
  const text = response.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('');
  try {
    return JSON.parse(text);
  } catch {
    throw new ClaudeError('format');
  }
}

export async function identifyCreature(input: IdentifyInput): Promise<IdentifyOutput> {
  let raw: unknown;
  try {
    raw = await identifyRaw(input);
  } catch (e) {
    throw toClaudeError(e);
  }
  const parsedResult = IdentifyResult.safeParse(raw);
  if (!parsedResult.success) throw new ClaudeError('format');
  const parsed = parsedResult.data;
  const sp = parsed.species;
  const confidence = Math.max(0, Math.min(1, parsed.confidence));
  // Вид из справочника — берём выверенные тексты и характеристики вместо сгенерированных.
  const known = findDex(sp.latin);
  if (known) return { isAnimal: true, confidence, greeting: parsed.greeting, species: speciesFromDex(known, input.lang) };
  return {
    isAnimal: parsed.is_animal,
    confidence,
    greeting: parsed.greeting,
    species: {
      key: dexKey(sp.latin || sp.name),
      lang: input.lang,
      name: sp.name,
      latin: sp.latin,
      group: sp.group,
      rarity: Math.max(1, Math.min(5, Math.round(sp.rarity))) as Rarity,
      shape: sp.shape,
      sizeCm: sp.size_cm,
      habitat: sp.habitat,
      habitatKind: sp.habitat_kind,
      diet: sp.diet,
      facts: sp.facts.slice(0, 6),
      safety: sp.safety,
      careTip: sp.care_tip,
      stats: clampStats(sp.stats),
    },
  };
}

export interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

/**
 * Вопрос-ответ про конкретное животное из коллекции.
 * Возвращает null, если модель отказалась отвечать (UI покажет вежливую заглушку).
 */
export async function askAboutCreature(transport: AiTransport, lang: Lang, species: Species, history: ChatTurn[], question: string): Promise<string | null> {
  const card = { name: species.name, latin: species.latin, shape: species.shape, sizeCm: species.sizeCm, habitat: species.habitat, diet: species.diet };
  try {
    if (transport.kind === 'account') {
      const res = (await invokeFunction('ask', { lang, card, history, question })) as { text?: string | null; refusal?: boolean };
      if (res?.refusal) return null;
      return (res?.text ?? '').trim() || '…';
    }
    const response = await client(transport.apiKey).beta.messages.create({
      model: MODEL,
      max_tokens: 2000,
      betas: [FALLBACK_BETA],
      fallbacks: 'default',
      system: askSystem(lang, card),
      output_config: { effort: 'low' },
      messages: askMessages(history, question),
    });
    if (response.stop_reason === 'refusal') return null;
    return response.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('').trim() || '…';
  } catch (e) {
    throw toClaudeError(e);
  }
}
