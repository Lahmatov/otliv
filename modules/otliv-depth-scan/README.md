# otliv-depth-scan

Local Expo module (Expo Modules API, SDK 58) that captures the 3D shape of a find with the
iPhone LiDAR scanner (ARKit scene reconstruction) or an ARCore Depth API camera on Android.
See `.claude/skills/lidar-shape-scan/SKILL.md` for the product plan.

> **Needs a development build.** Expo Go cannot load custom native code. Build with
> `npx expo run:ios` / `npx expo run:android` or `eas build --profile development`.
> In Expo Go and on web the JS API is still safe to call: `isSupported()` is `false`,
> `scan()` resolves `null`, `preview()` resolves `false`.

## API

```ts
// relative import from src/… (no "@/" alias is configured in this project)
import { isAvailable, isSupported, scan, preview } from '../../modules/otliv-depth-scan';

type DepthScanResult = {
  modelUri: string;                 // file:// …usdz (iOS) or …ply (Android)
  format: 'usdz' | 'ply';
  previewUri: string | null;        // file:// PNG
  sizeCm: { x: number; y: number; z: number } | null; // AABB, y = up (gravity)
};

isAvailable(): boolean;   // native module linked in this build
isSupported(): boolean;   // device can scan
scan(options?: { title?; hint?; doneLabel?; cancelLabel? }): Promise<DepthScanResult | null>; // null = cancelled
preview(uri: string): Promise<boolean>; // iOS QuickLook for .usdz; Android → false
```

Pass localized strings from `src/i18n` in `scan()` options — the native UI has English fallbacks only.

Errors are rejected with `code` (e.g. `ERR_CAMERA_PERMISSION`, `ERR_DEPTH_UNSUPPORTED`,
`ERR_ARCORE_NOT_INSTALLED`, `ERR_DEPTH_CAPTURE`); treat any rejection as "show the photo-based
fallback".

## How it works

### iOS (ARKit + RealityKit + ModelIO)
- `isSupported()` = `ARWorldTrackingConfiguration.supportsSceneReconstruction(.mesh)` (LiDAR iPhone/iPad Pro).
- `scan()` presents a full-screen `ARView` with `sceneReconstruction = .meshWithClassification`
  (or `.mesh`), the live mesh wireframe, a centre reticle, the hint, Cancel / Done.
- Done: raycast from the screen centre (fallback: mesh vertex nearest the view ray), keep mesh
  triangles within **0.35 m** of that point, drop floor / table / wall triangles when
  classification is available, drop the flat support plane, recentre on the object base, export
  `scan-*.usdz` with `MDLAsset` to `Caches/OtlivDepthScan/`. If USDZ export is unavailable a PLY
  mesh is written instead (`format: 'ply'`). The preview PNG is the camera frame at that moment.
- `preview()` opens `QLPreviewController` and resolves `true` when it is dismissed.
- Uses `NSCameraUsageDescription` (already set via the expo-image-picker plugin). ARKit is *not*
  a required device capability; frameworks are weak-linked.

### Android (ARCore Depth API)
- `isSupported()`: ARCore `checkAvailability()`; when installed, creates a throw-away `Session` and
  checks `isDepthModeSupported(DepthMode.AUTOMATIC)` (cached). When ARCore is supported but not
  installed / outdated it returns `true` — `scan()` then offers the Play Store install.
- `scan()` starts `DepthScanActivity` (GLSurfaceView camera background, hint, Cancel / Done).
  Done: next `frame.acquireDepthImage16Bits()` → central 50 % crop → depth band (±30 % of the
  median centre depth, 6–20 cm) → back-projection with the camera texture intrinsics → world
  space → ground-level removal → binary PLY point cloud (with camera colours) + coloured depth
  PNG in `cacheDir/OtlivDepthScan/`. Result comes back through `OnActivityResult`.
- User declines the ARCore install or presses Cancel/Back → `null`.
- Manifest (merged automatically): `CAMERA` permission, `com.google.ar.core = optional`,
  `android.hardware.camera.ar` not required.

## Limits
- One frame of depth on Android (ARCore depth is ~160×120 on most phones): sizes are a rough
  estimate (±1–2 cm at 40 cm), and the point cloud only covers the side facing the camera.
- iOS mesh resolution is ~1–2 cm; objects smaller than ~5 cm (small shells) come out as blobs.
  For small objects RealityKit Object Capture would be better (not implemented).
- Files live in the caches directory — copy them (expo-file-system) if they must persist.
- Output units: metres, Y up, origin at the object's base centre.
