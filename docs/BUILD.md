# Сборка и установка на телефон (Expo EAS)

В приложении есть собственный нативный код (LiDAR-скан, вырезание стикера, вход через Apple), поэтому **Expo Go не подойдёт** — нужна development-сборка или сборка для тестирования.

## Один раз: регистрация и привязка
1. Аккаунт Expo: https://expo.dev/signup (бесплатно). Для iOS дополнительно — Apple Developer Program (99 $/год), для Android — Google Play Console (25 $ разово, нужен только для публикации).
2. `npx eas-cli@latest login`
3. `npx eas-cli@latest init` — создаст проект в Expo и пропишет `extra.eas.projectId` и `owner` в app.json (закоммитьте).
4. Переменные бэкенда (значения — из `docs/BACKEND.md`, Supabase → Project Settings → API):
   ```bash
   npx eas-cli@latest env:create --environment development --name EXPO_PUBLIC_SUPABASE_URL --value https://xxxx.supabase.co --visibility plaintext
   npx eas-cli@latest env:create --environment development --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value ... --visibility plaintext
   # то же для preview и production
   ```
   Ключ Anthropic в приложение **не** кладём — он только на сервере (`supabase secrets set ANTHROPIC_API_KEY=...`).

## Сборки (профили в eas.json)
| Профиль | Для чего | Команда |
|---|---|---|
| `development` | dev-клиент на свой телефон, горячая перезагрузка | `npx eas-cli@latest build --profile development --platform ios` (или `android`) |
| `development-simulator` | dev-клиент для симулятора iOS | `npx eas-cli@latest build --profile development-simulator --platform ios` |
| `preview` | тестовая сборка для семьи/друзей (APK / ad-hoc iOS) | `npx eas-cli@latest build --profile preview --platform all` |
| `production` | сторы | `npx eas-cli@latest build --profile production --platform all`, затем `eas submit` |

iOS: для установки на свой iPhone по ссылке сначала зарегистрируйте устройство — `npx eas-cli@latest device:create`.
После установки dev-клиента: `npx expo start --dev-client` и откройте проект на телефоне.

## Проверить на устройстве в первую очередь
- Вход через Apple / Google / код на почту, согласие родителя, синхронизация между двумя телефонами, удаление аккаунта.
- LiDAR-скан (iPhone Pro) и ARCore Depth (Android) — модуль `modules/otliv-depth-scan`.
- Вырезание стикера (iOS 17+, Android с Google Play Services) — модуль `modules/otliv-vision`.
- Звуки (не играют в беззвучном режиме iOS), голография по наклону, знакомство с Отиком.

Перед публикацией: `bash scripts/store-audit.sh` и чек-лист в `docs/OTLIV-AUDIT.md`.
