---
name: otliv-mobile-dev
description: Как запускать, проверять и собирать приложение «Отлив» (Expo / React Native, один код для Android и iOS). Используй при любом изменении кода приложения, добавлении экранов или зависимостей, сборке и публикации в сторы.
---

# Разработка «Отлив»

Стек: Expo SDK 58, React Native 0.88, Expo Router (маршруты в `src/app/`), TypeScript strict.
Сначала прочитай `AGENTS.md` — там правила Expo (не доверять памяти, сверяться с версионированной документацией).

## Структура
- `src/app/` — только экраны (каждый файл = маршрут). `(tabs)/` — системные вкладки (NativeTabs): `tides`, `catch`, `album` (+ `[id]` карточка), `settings`; у каждой свой Stack. `beaches` — шторка.
- `src/components/` — UI (мультяшные кнопки/карточки, график приливов, карточка существа).
- `src/lib/` — логика без UI: `tides.ts` (чистые функции, тестируются в Node), `claude.ts`, `store.tsx`, `creatures.ts`, `beaches.ts`.
- `src/theme.ts` — светлая/тёмная палитра, типографика HIG (скил `app-design-system`).
- `src/i18n/` — словари и форматы (скил `i18n`).

## Команды
```bash
npm install                 # .npmrc включает legacy-peer-deps (react-dom — необязательный peer)
npx expo start              # dev-сервер; Expo Go на телефоне по QR
npm run typecheck           # tsc --noEmit
npm test                    # node --test для src/lib/*.test.ts
npx expo install <pkg>      # ВСЕГДА вместо npm install для нативных пакетов
EXPO_OFFLINE=1 npx expo install <pkg>   # если api.expo.dev недоступен (берёт версии из expo/bundledNativeModules.json)
npx expo export --platform android --platform ios   # проверка, что Metro собирает бандлы
```

## Перед тем как сказать «готово»
1. `npm run typecheck` и `npm test` зелёные.
2. `npx expo export --platform android --platform ios` проходит.
3. Для визуальных изменений: `npx expo export --platform web`, поднять статику и снять скриншот Playwright (390×844). Сеть Open-Meteo в превью мокай через `page.route`.

## Сборка и публикация
- Нативные папки `ios/`/`android/` не коммитим (CNG). Разрешения и id — в `app.json` (плагины `expo-image-picker`, `expo-location`).
- Облачная сборка: `npx eas-cli@latest build -p android|ios`, публикация: `eas submit`. Для Play Store есть скил `anthropic-skills:play-store-deploy`.
- Для глубокой работы с Expo подключи официальный плагин **expo** (скилы `expo-router`, `expo-dev-client`, `eas-app-stores`, `expo-module`, `expo-animation`).
