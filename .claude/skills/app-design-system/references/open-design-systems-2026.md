# Что «Отлив» взял из открытых дизайн-систем (2026)

Источник-повод: статья ShadcnDeck «10 Best Open Source Design Systems for Developers in 2026» (https://www.shadcndeck.com/blog/open-source-design-systems). Страница из среды разработки не открылась (домен недоступен), поэтому содержание взято из поисковых выдержек и аналогичных обзоров:
- рейтинг строится по звёздам GitHub, загрузкам npm, поддержке фреймворков, соответствию доступности (accessibility conformance) и лицензии;
- в списке: shadcn/ui, Ant Design, Microsoft Fluent UI, Material Design 3, IBM Carbon, GitHub Primer, AWS Cloudscape, GOV.UK Design System, Pinterest Gestalt, Red Hat PatternFly;
- лидеры по внедрению — shadcn/ui, Ant Design, Fluent UI, IBM Carbon; «задокументированные токены + готовые компоненты + свободная лицензия»;
- IBM Carbon — самая полная открытая система (код, токены, гайдлайны, графики, шрифт IBM Plex под SIL OFL); веб-компоненты Material 3 в режиме поддержки (по обзору Duply).

Ни одна из этих систем не нацелена на React Native и детей, поэтому мы не меняли стек, а перенесли **практики**:

| Практика (у кого) | Как сделано в «Отливе» |
|---|---|
| Токены слоями: primitive → semantic → component (Carbon, Primer, Fluent) | `src/tokens.ts`: `primitives` (шкалы), `semantic.light/dark`, `buttonTokens()`; экраны видят только смысловые токены через `useTheme()` |
| Экспорт токенов в стандартный формат (Carbon, Primer → Style Dictionary) | `npm run tokens` → `design-tokens.json` (W3C Design Tokens / DTCG) для Figma (Tokens Studio) |
| Варианты компонентов в одном месте (shadcn/ui `cva`) | `buttonTokens(c)` — все варианты кнопок и их цвета в токенах, компонент только рендерит |
| Проверяемая доступность (все системы, GOV.UK — эталон) | `src/tokens.test.ts`: контраст WCAG 2.2 AA для всех пар текст/фон, кнопок и редкости в обеих темах; тест нашёл и помог исправить 5 пар |
| Запрет «магических» значений | тот же тест падает, если в `src/app/**` появился hex-цвет — только токены |
| Документация-витрина (Storybook у Carbon/Primer) | `src/app/design.tsx` — живая витрина в dev-сборке (Настройки → Design system): цвета с контрастом, шрифты, кнопки, чипы, маскот, карточки, радиусы |
| Открытый шрифт | Nunito (SIL OFL), как IBM Plex у Carbon |

Если когда-нибудь понадобится готовая библиотека компонентов для React Native в духе shadcn — смотреть react-native-reusables (shadcn/ui для RN), gluestack-ui, Tamagui; переносить токены из `design-tokens.json`.
