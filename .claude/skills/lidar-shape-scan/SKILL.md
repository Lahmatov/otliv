---
name: lidar-shape-scan
description: План 3D-скана формы находки через LiDAR (iPhone Pro) и камеру глубины (Android ARCore Depth) в «Отливе». Используй, когда беремся за объёмную модель существа или «обработку формы» камерой глубины.
---

# 3D-форма через LiDAR

Сейчас форма описывается текстом от Claude по фото (`Species.shape`), а в карточке есть заглушка «скоро».

## Как сделать
LiDAR недоступен из чистого JS/Expo Go — нужен собственный нативный Expo-модуль и development build.
1. `npx create-expo-module --local otliv-depth-scan` (см. скил `expo-module` из плагина expo).
2. iOS (Swift): ARKit `ARWorldTrackingConfiguration` с `sceneReconstruction = .mesh` на устройствах с `ARWorldTrackingConfiguration.supportsSceneReconstruction(.mesh)`; либо RealityKit Object Capture (`ObjectCaptureSession`) для маленьких объектов. Экспорт в `.usdz` + превью `.png`.
3. Android (Kotlin): ARCore Depth API (`Config.DepthMode.AUTOMATIC`) → облако точек → упрощённая сетка, экспорт `.glb`.
4. JS API модуля: `isSupported(): boolean`, `scan(): Promise<{ modelUri, previewUri, sizeCm }>`.
5. В `Catch` добавить `modelUri`, `sizeCmMeasured`; размер с LiDAR точнее, чем оценка по фото — показывать его в карточке.
6. Просмотр 3D в карточке: `expo-gl` + three.js или нативный `QuickLook` (iOS) / `SceneViewer` (Android).

Сборка требует `eas build --profile development`; в Expo Go модуль недоступен — всегда проверяй `isSupported()` и показывай фолбэк.

## Реализация (модули в `modules/`)
Нативные модули уже лежат в репозитории (локальные Expo-модули, автолинковка из `./modules`, отдельной установки не нужно — только development build):
- `modules/otliv-depth-scan` (`OtlivDepthScan`): `isAvailable()`, `isSupported()`, `scan({ title, hint, doneLabel, cancelLabel })` → `{ modelUri, format: 'usdz' | 'ply', previewUri, sizeCm: { x, y, z } | null } | null` (null = отмена), `preview(uri)` (iOS QuickLook для usdz; Android → false, показывай `previewUri`).
  - iOS: ARView + `sceneReconstruction = .meshWithClassification`, по «Готово» — рэйкаст из центра, треугольники сетки в радиусе 0,35 м без пола/стола/стен, экспорт USDZ через ModelIO (фолбэк — PLY), превью = кадр камеры.
  - Android: `DepthScanActivity` (ARCore `DepthMode.AUTOMATIC`), один кадр `acquireDepthImage16Bits()` → центр + полоса глубины → PLY-облако точек с цветом + PNG карты глубины. ARCore объявлен `optional`.
  - Размер — AABB в см, ось Y вверх; на Android это грубая оценка (одна depth-карта ~160×120).
- `modules/otliv-vision` (`OtlivVision`): `isCutoutSupported()`, `cutoutSubject(uri, { outlinePx = 12 })` → file:// PNG «наклейка» (прозрачный фон + белая обводка, ≤ 1024 px) или null. iOS 17+ Vision, Android — ML Kit Subject Segmentation (beta).
- Все строки UI передавай из `src/i18n` в опциях `scan()`. В Expo Go/вебе API безопасен (false/null). Подробности и ограничения — README.md в каждом модуле.
