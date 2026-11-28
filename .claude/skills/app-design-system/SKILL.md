---
name: app-design-system
description: Дизайн-система «Отлива» по гайдлайнам платформ (Apple HIG iOS 26 / Liquid Glass, Material 3) — системные вкладки и заголовки, семантические цвета светлой и тёмной темы, типографика HIG, списки inset grouped, кнопки-капсулы, SF Symbols / Material Symbols. Используй при создании или правке любого экрана или компонента.
---

# Дизайн-система

Принцип: оболочка приложения — нативная (как у системных приложений), а «игровой» контент (карточки существ, эмодзи, редкость) — внутри неё.

## Навигация
- Вкладки: `expo-router/native-tabs` (`src/app/(tabs)/_layout.tsx`) — Liquid Glass на iOS 26, Material 3 Navigation Bar на Android. Иконки: `sf` (SF Symbols) + `md` (Material Symbols). Для веба — `_layout.web.tsx` с JS-вкладками.
- У каждой вкладки свой `Stack` (`(tabs)/<tab>/_layout.tsx`) с `stackOptions(c)`: большой сворачивающийся заголовок на iOS, прозрачная панель, Material-панель на Android.
- Выбор пляжа — `formSheet` с детентами и системным поиском (`headerSearchBarOptions`).
- Скроллы — через `Screen` (`contentInsetAdjustmentBehavior="automatic"`), иначе большой заголовок не сворачивается.

## Токены (`src/theme.ts`)
- `useTheme()` → палитра `light`/`dark` (значения системных цветов iOS: groupedBackground, label, secondaryLabel, separator, fill…). Никогда не хардкодь цвета в экранах.
- Акцент `tint` — морской синий; статусы `red/green/yellow/orange/purple/teal`; график `water/waterDeep/day/night/walk`.
- `type` — шкала HIG (largeTitle 34 … caption 12). Шрифт системный (SF Pro / Roboto), Dynamic Type не отключаем.
- `radius` (s 10, m 16, l 24, pill), `spacing` (4…32), `alpha(hex, a)` для полупрозрачных подложек.
- Тема: «Как в системе / Светлое / Тёмное» в Настройках → `Appearance.setColorScheme`, `userInterfaceStyle: automatic` в app.json.

## Компоненты (`src/components/ui.tsx`)
`Screen`, `Card`, `Section` (inset grouped + разделители), `Row` (иконка, заголовок, подзаголовок, значение, шеврон/галочка), `IconBadge` (цветной квадрат как в «Настройках»), `Button` (filled / tinted / plain / destructive, капсула, `iconOnly`), `Chip`, `StatBar`, `EmptyState`, `Icon` (SymbolView: `{ ios, android }`), `Txt` (variant из шкалы).

## Правила
- Одно главное действие на экран — `filled`; остальные `tinted`/`plain`. Разрушительные — `destructive` + подтверждение `Alert`.
- Тач-цели ≥ 44 pt; у интерактивных элементов `accessibilityRole` и `accessibilityLabel` из словаря.
- Цифры в колонках — `fontVariant: ['tabular-nums']`.
- Проверяй обе темы и оба языка: веб-превью + Playwright (`colorScheme: 'dark'`, `locale: 'en-US'`), 390×844. Скил `design:accessibility-review` для контраста.
