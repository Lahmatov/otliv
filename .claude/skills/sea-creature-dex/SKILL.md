---
name: sea-creature-dex
description: Коллекция морских жителей «как покемоны» — распознавание по фото через Claude с ключом пользователя, схема карточки, редкость, характеристики, уровни, чат «Спроси меня». Используй при правке src/lib/claude.ts, src/lib/creatures.ts, экранов Поймать/Альбом/Карточка.
---

# Морской альбом

## Модель данных (`src/lib/creatures.ts`)
- `Species` — вид: имя (`name`), язык текстов (`lang`), зона, опасность, охрана, эмодзи, латынь (lowercase латынь = `key`), `group` (тип-стихия: crab — все ракообразные, shell, star, urchin, jelly, fish, worm, weed, anemone, octopus, slug — морские зайцы и голожаберные, other), `rarity` 1..5, форма, размер, среда, питание, факты, безопасность, как отпустить, `stats` (hp/attack/defense/speed 0..100).
- `Catch` — находка: фото (копия в `Paths.document/catches/`), дата, пляж, координаты, прозвище, кто определил, уверенность.
- Одна карточка на вид в альбоме; повторные находки повышают уровень (`levelFor(count)`).
- **Справочник — `src/lib/dex/portugal.ts`**: 52 вида литорали Португалии (основной регион) с текстами ru/en/pt, зоной (`zone`), опасностью (`danger`), охраной (`protected`), эмодзи. Источники: путеводитель ZIBA Кашкайш, Univ. Coimbra (Буаркуш), UAlg, IPLeiria (Пениши), IPMA/DECO (укусы). Тест `src/lib/dex.test.ts` — уникальные ключи, все языки, ≥ 45 видов.
- Требуют проверки биологом: pt-названия *Stramonita*, *Felimare cantabrica*, *Saccorhiza*, *Bifurcaria*, *Asterina*, *Palaemon*, *Lipophrys*, *Trivia*; *Rhizostoma pulmo* vs *R. luteum*; *Ligia oceanica* на юге (там скорее *L. italica*).
- `localizeSpecies` / `speciesFromDex` — выверенные тексты на языке интерфейса. Claude получает список латинских имён справочника и, если находка совпала, карточка берётся из справочника, а не из генерации.
- Альбом показывает ещё не найденные виды как закрытые карточки; задание дня — `questGroup`.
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

## Безопасность и закон
- Пометка «ответ сгенерирован ИИ» (EU AI Act) — ключ `ai.label` в карточке результата и чате.
- Опасные виды (*Physalia physalis* — caravela-portuguesa, *Echiichthys vipera* — peixe-aranha) прямо говорят «не трогать» и что делать (спасатель, тёплая вода ~40 °C).
- Kids Category и передача фото в Anthropic — см. `docs/OTLIV-AUDIT.md`.
