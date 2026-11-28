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
