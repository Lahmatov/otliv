# Бэкенд «Отлива» (Supabase)

Аккаунты семьи (Apple / Google / почта), облачная коллекция находок и серверный прокси к Claude — чтобы ребёнку не нужен был собственный ключ Anthropic. Без бэкенда приложение работает локально (коллекция на устройстве, распознавание — только со своим ключом взрослого, BYOK).

## Архитектура

```
Приложение (Expo)                         Supabase (регион EU, eu-central-1 Frankfurt)
├─ src/lib/backend.ts  ── Auth (PKCE) ──▶ Auth: email OTP / magic link, Apple, Google
├─ синхронизация       ── PostgREST ────▶ Postgres: profiles, catches, ai_usage (RLS)
├─ фото/стикеры/3D     ── Storage ──────▶ приватный бакет catches/<uid>/…
└─ src/lib/claude.ts   ── Functions ────▶ Edge Functions identify / ask / delete-account
                                              └─▶ Anthropic API (ключ только в секретах)
```

- Anon-ключ в приложении публичный по дизайну Supabase; доступ к данным ограничивают политики RLS.
- Промпты и JSON-схема общие для приложения и сервера: `src/lib/prompts.ts` копируется в `supabase/functions/_shared/prompts.ts` командой `npm run sync:shared` (там же генерируется `known-species.json` — латинские имена справочника). Тест `src/lib/shared.test.ts` падает, если копия устарела.
- Запрос к Claude на сервере имеет ту же форму, что и BYOK-путь в `src/lib/claude.ts` (модель `MODEL`, бета `FALLBACK_BETA`, `fallbacks: 'default'`, structured outputs по `identifySchema`, кеширование системного промпта).

## Файлы

| Путь | Что это |
|---|---|
| `supabase/config.toml` | конфиг CLI: auth (OTP, Apple, Google, redirect `otliv://auth-callback`), `verify_jwt = true` для функций |
| `supabase/migrations/20261202000000_init.sql` | таблицы, RLS, бакет и его политики, `consume_ai_quota` |
| `supabase/functions/_shared/` | `cors.ts` (CORS, каркас обработчика, ошибки), `auth.ts` (пользователь из JWT, квота), `anthropic.ts` (клиент и маппинг ошибок), сгенерированные `prompts.ts` и `known-species.json`, `deno-globals.d.ts` (типы Deno только для корневого `tsc`) |
| `supabase/functions/{identify,ask,delete-account}/` | функции; `deno.json` с картой импортов `npm:` |
| `scripts/sync-shared.mjs` | синхронизация общего кода |

## Таблицы и RLS

RLS включён на всех таблицах. Роль `anon` прав на таблицы не имеет.

**`profiles`** — один аккаунт = одна семья (взрослый).
`id` (= `auth.users.id`, каскадное удаление), `child_nickname` (≤ 24 символов, без настоящего имени), `parent_consent_at` (обязательно — момент согласия родителя), `consent_version` (версия текста согласия/политики), `locale` (`ru`/`en`/`pt`), `created_at`.
Политики: select/insert/update/delete только `id = auth.uid()`.

**`catches`** — находки (офлайн-первые).
`id` — генерирует клиент; `user_id` (по умолчанию `auth.uid()`); `species_key`, `species` (jsonb-карточка); `place` (`beach`/`nature`/`city`/`zoo`); `caught_at`; `beach_name`; `lat numeric(5,2)` / `lon numeric(6,2)` — **намеренно грубо (~1 км)**, точное место ребёнка не храним; `nickname` (≤ 24); `identified_by` (`claude`/`manual`); `confidence` (0..1); `photo_path`, `sticker_path`, `model_path`; `size_cm` (jsonb); `updated_at`; `deleted` (мягкое удаление, чтобы оно доехало до других устройств).
Индекс `(user_id, updated_at)` — для инкрементальной синхронизации «мои записи с `updated_at > курсор`».
**`updated_at` при UPDATE всегда выставляет сервер (`now()`)**, даже если клиент прислал своё значение: единые серверные часы → курсор синхронизации не теряет изменения из-за расхождения часов устройств. Клиенту после записи стоит брать `updated_at` из ответа (`returning`). При INSERT используется присланное значение или `now()`.
Политики: select/insert/update/delete только `user_id = auth.uid()` (вставить строку от чужого имени нельзя).

**`ai_usage`** — дневные счётчики запросов к Claude (`user_id`, `day` UTC, `identify_count`, `ask_count`).
Клиент может только читать свои строки; insert/update/delete для `authenticated` отозваны. Пишет только `consume_ai_quota` (security definer) или service role.

## Хранилище

Приватный бакет **`catches`**: лимит 10 МБ на файл, MIME: `image/jpeg`, `image/png`, `model/vnd.usdz+zip`, `application/octet-stream`.

```
catches/
└─ <uid>/
   ├─ <catchId>.jpg            фото
   ├─ <catchId>_sticker.png    стикер (вырезанное животное)
   └─ <catchId>.usdz | .ply    3D-модель (LiDAR / глубина)
```

Политики `storage.objects`: чтение, запись, обновление и удаление только для объектов, у которых первый сегмент пути = `auth.uid()::text`. Показ — через подписанные URL (`createSignedUrl`), публичных ссылок нет.

## Квоты

`public.consume_ai_quota(kind text, daily_limit int) returns boolean` — security definer, `search_path = ''`. Одним `INSERT … ON CONFLICT DO UPDATE … WHERE счётчик < лимит` атомарно увеличивает сегодняшний (UTC) счётчик `auth.uid()`; возвращает `false`, если лимит исчерпан (счётчик тогда не растёт). Неизвестный `kind` — ошибка. Выполнять могут `authenticated` и `service_role` (вызов клиентом напрямую лишь тратит его собственную квоту).

| Функция | Лимит в день |
|---|---|
| `identify` | 40 |
| `ask` | 150 |

Лимиты заданы константами `DAILY_LIMIT` в функциях. Квота списывается после проверки входных данных и до вызова Claude.

## Edge Functions

Все — `POST`, с заголовком `Authorization: Bearer <JWT пользователя>` (`verify_jwt = true` + проверка `auth.getUser` внутри). `OPTIONS` → 204 с CORS-заголовками, другие методы → 405. Ошибки — `{ "error": "<код>" }`; фото, тексты и ключи не логируются (только тип ошибки и статус).

**`identify`** — `{ lang: 'ru'|'en'|'pt', image: base64 JPEG, hints: { place?, beachName?, lat?, lon? } }`.
Проверки: язык; base64 без префикса `data:`, сигнатура JPEG, ≤ 5 МБ после декодирования (иначе 400 `bad_image` / 413 `too_large`); неверные подсказки отбрасываются. Квота → 429 `quota`. Ответ — JSON по `identifySchema` (приложение проверяет его zod). `stop_reason: refusal` → 422 `refusal`, `max_tokens` → 502 `cut`, нечитаемый JSON → 502 `format`.

**`ask`** — `{ lang, card: { name, latin, shape, sizeCm, habitat, diet }, history: [{ role, text }], question }`.
Проверки: строки карточки ≤ 1000, история ≤ 40 реплик по ≤ 4000 символов (в модель уходят последние 10 по 2000), вопрос 1..300 символов. Квота → 429. Ответ `{ text }`, при отказе модели — `200 { refusal: true }`.

**`delete-account`** — без тела. Service role удаляет все объекты `catches/<uid>/…` (постраничный обход), затем `auth.admin.deleteUser(uid)`; строки `profiles`, `catches`, `ai_usage` удаляются каскадом. Ответ `{ ok: true }`. Обязательно по App Store 5.1.1(v) и GDPR (право на удаление).

Ошибки Anthropic: перегрузка, лимиты, сеть, 5xx → 503 `unavailable`; прочие → 502 `upstream`. Сбой RPC квоты → 503.

## Секреты и переменные

Автоматически доступны функциям: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.
Задать вручную:

```bash
supabase secrets set ANTHROPIC_API_KEY=sk-ant-...
```

Приложению (`.env` в корне; переменные `EXPO_PUBLIC_*` попадают в сборку — только публичные значения):

```
EXPO_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=<anon public key>
```

Для EAS-сборок те же значения задаются в переменных окружения EAS (`bunx eas-cli env:create` / `npx eas-cli@latest env:create`).

## Деплой (Supabase CLI)

1. Создать проект в дашборде Supabase, **регион Central EU (Frankfurt, eu-central-1)**.
2. Установить CLI и войти: `npm i -g supabase` (или `brew install supabase/tap/supabase`), `supabase login`.
3. Синхронизировать общий код: `npm run sync:shared && npm test`.
4. Привязать репозиторий к проекту: `supabase link --project-ref <project-ref>`.
5. Применить миграции: `supabase db push`.
6. Секрет: `supabase secrets set ANTHROPIC_API_KEY=sk-ant-...`.
7. Функции: `supabase functions deploy identify ask delete-account`.
8. Auth (дашборд → Authentication или `supabase config push`): Site URL и Redirect URLs = `otliv://auth-callback`; включить Email (OTP / magic link), Apple, Google — см. ниже. Для `config push` переменные `SUPABASE_AUTH_EXTERNAL_*` должны быть заданы в окружении (или в `supabase/.env`, не коммитить).
9. Прописать `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_ANON_KEY` в `.env` и EAS, пересобрать приложение.

Локально: `supabase start` (Docker), `supabase functions serve --env-file supabase/.env.local`.
Проверка типов функций: `cd supabase/functions/identify && deno check index.ts` (аналогично `ask`, `delete-account`).

## Провайдеры входа

**Sign in with Apple** (обязателен в iOS, если есть вход через Google — App Store 4.8):
- Apple Developer → Identifiers: у App ID включить Sign in with Apple; создать **Services ID** (для веб-потока/Android) с Return URL `https://<project-ref>.supabase.co/auth/v1/callback`.
- Keys: создать ключ с Sign in with Apple, скачать `.p8`; из Team ID, Key ID и `.p8` сгенерировать client secret (JWT, срок ≤ 6 месяцев — не забыть обновлять).
- В Supabase: Client IDs = Bundle ID приложения (нативный вход через `expo-apple-authentication` → `signInWithIdToken`) и Services ID через запятую; Secret = сгенерированный JWT. В `config.toml` — `SUPABASE_AUTH_EXTERNAL_APPLE_CLIENT_ID` / `SUPABASE_AUTH_EXTERNAL_APPLE_SECRET`.

**Google**:
- Google Cloud Console → OAuth consent screen, затем OAuth client IDs: **Web** (его ID и secret — в Supabase), **iOS** (Bundle ID), **Android** (package name + SHA-1 ключа подписи EAS / Play App Signing).
- В Supabase: Client IDs — web, iOS и Android через запятую (для `signInWithIdToken` с нативных токенов); Secret — от web-клиента. Authorized redirect URI web-клиента: `https://<project-ref>.supabase.co/auth/v1/callback`.
- В `config.toml` — `SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID` / `SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET`.

Браузерные потоки (почта, OAuth через `expo-web-browser`) возвращаются в приложение по `otliv://auth-callback` (PKCE, `flowType: 'pkce'` в `backend.ts`).

## Приватность детей и GDPR

- Данные хранятся в регионе ЕС (Frankfurt, eu-central-1). Anthropic — обработчик данных (фото и вопросы отправляются для распознавания, ключ не покидает сервер); учесть в политике конфиденциальности и DPA.
- Аккаунт создаёт взрослый; согласие родителя фиксируется в `profiles.parent_consent_at` и `consent_version` (без профиля приложение не синхронизирует данные ребёнка). При смене текста согласия — новая версия и повторное согласие.
- Минимизация: никнейм вместо имени, координаты округлены до ~1 км, в модель уходит регион с точностью ~10 км (`coarse()`), фото — в приватном бакете.
- Право на удаление: функция `delete-account` удаляет файлы и аккаунт со всеми строками (каскад). Резервные копии Supabase хранятся ограниченное время — указать это в политике.
- Право на доступ/переносимость: все данные пользователя доступны ему через `catches` / Storage; экспорт можно добавить на клиенте.

## Развёрнуто (2 декабря 2026)
- Проект `snktbionfllzetmevplh` (eu-west-1): миграция `init`, функции `identify`, `ask`, `delete-account` (verify_jwt включён).
- Публичный адрес и publishable-ключ прописаны в `eas.json` (env профилей) и локально в `.env.local` (не коммитится). Это не секрет — доступ ограничивают RLS-политики.
- Security advisor: одно предупреждение — `consume_ai_quota` (SECURITY DEFINER) вызывается ролью `authenticated`. Так задумано: функция работает только с `auth.uid()` и может лишь потратить квоту самого пользователя.
- Секрет `ANTHROPIC_API_KEY` задаётся в Supabase → Edge Functions → Secrets.
