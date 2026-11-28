---
name: sea-creature-dex
description: Коллекция морских жителей «как покемоны» — распознавание по фото через Claude с ключом пользователя, схема карточки, редкость, характеристики, уровни, чат «Спроси меня». Используй при правке src/lib/claude.ts, src/lib/creatures.ts, экранов Поймать/Альбом/Карточка.
---

# Морской альбом

## Модель данных (`src/lib/creatures.ts`)
- `Species` — вид: имя (`name`), язык текстов (`lang`), латынь (lowercase латынь = `key`), `group` (тип-стихия: crab, shell, star, urchin, jelly, fish, worm, weed, anemone, octopus, other), `rarity` 1..5, форма, размер, среда, питание, факты, безопасность, как отпустить, `stats` (hp/attack/defense/speed 0..100).
- `Catch` — находка: фото (копия в `Paths.document/catches/`), дата, пляж, координаты, прозвище, кто определил, уверенность.
- Одна карточка на вид в альбоме; повторные находки повышают уровень (`levelFor(count)`).
- `starterDex` (ru) + `starterEn` — офлайн-справочник для ручного выбора без ключа; показывать через `localizeSpecies`. Добавляя вид, давай реальные факты на всех языках.
- Старые сохранения с `nameRu` мигрируются в `migrateCatch` при загрузке.

## Claude (`src/lib/claude.ts`)
- BYOK: ключ пользователя хранится в `expo-secure-store`, клиент `new Anthropic({ apiKey, dangerouslyAllowBrowser: true })`. Никогда не логируй и не отправляй ключ куда-то ещё.
- Модель `claude-opus-5-5`, `beta.messages.create` с `betas: ['server-side-fallback-2026-07-01']`, `fallbacks: 'default'`.
- Распознавание: фото уменьшается до 1280px JPEG (`expo-image-manipulator`), structured outputs (`output_config.format` json_schema, все поля required, `additionalProperties: false`), ответ дополнительно валидируется zod и зажимается (`clampStats`, rarity 1..5).
- Всегда проверяй `stop_reason` (`refusal`, `max_tokens`) до чтения текста. Ошибки SDK переводятся в детские сообщения (`friendlyError`).
- Не используй thinking `disabled`/`budget_tokens` и prefill — на этой модели это 400. Глубину регулирует `output_config.effort` (`medium` для фото, `low` для чата).
- Подробности API — скил `claude-api`.

## Тон
Промпты на английском, язык ответа — язык интерфейса. Тексты для детей 6–12 лет: коротко, весело, честно. Безопасность — серьёзно («жжётся», «колется», «охраняемый вид — только фото»). Всегда напоминаем отпускать животных.
