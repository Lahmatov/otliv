# otliv-vision

Local Expo module (Expo Modules API, SDK 58) that turns a photo of a find into a die-cut
"sticker": the subject on a transparent background with a white outline, cropped to the subject.
Everything runs on device.

> **Needs a development build.** Expo Go cannot load custom native code. Build with
> `npx expo run:ios` / `npx expo run:android` or `eas build --profile development`.
> In Expo Go and on web the JS API is safe: `isCutoutSupported()` is `false` and
> `cutoutSubject()` resolves `null`.

## API

```ts
// relative import from src/… (no "@/" alias is configured in this project)
import { isAvailable, isCutoutSupported, cutoutSubject } from '../../modules/otliv-vision';

isAvailable(): boolean;        // native module linked in this build
isCutoutSupported(): boolean;  // iOS 17+, Android: true (failures surface from cutoutSubject)
cutoutSubject(imageUri: string, options?: { outlinePx?: number }): Promise<string | null>;
// -> file:// PNG (transparent background, white outline, ≤ 1024 px long side), or null if no subject
```

- `imageUri`: a local `file://` URI (e.g. from expo-image-picker / expo-image-manipulator).
  Android also accepts `content://`.
- `outlinePx`: outline width in output pixels, default **12**, clamped to 0–64 (0 = no outline).
  The output is at most 1024 px on its long side, so the outline looks the same on every photo.
- Rejections carry a `code`: `ERR_IMAGE_LOAD`, `ERR_CUTOUT`, `ERR_CUTOUT_UNAVAILABLE` (Android:
  Play services / model not ready — retry later), and on iOS < 17 an "unsupported" error.
  Treat any rejection as "keep the original photo".

## How it works

### iOS (Vision, iOS 17+)
`VNGenerateForegroundInstanceMaskRequest` on the upright, ≤ 2048 px image →
`generateMaskedImage(ofInstances: allInstances, from:, croppedToInstancesExtent: true)` →
Core Image: alpha → white silhouette (`CIColorMatrix`) → `CIMorphologyMaximum` (radius =
`outlinePx`) → subject composited on top → PNG in `Caches/OtlivVision/`.
All instances Vision finds are kept (several shells in one photo stay together).

### Android (ML Kit Subject Segmentation, beta)
`com.google.android.gms:play-services-mlkit-subject-segmentation:16.0.0-beta1` with
`enableForegroundBitmap()`. The image is decoded downsampled (≤ 2048 px) and EXIF-rotated, the
foreground bitmap is cropped to its visible pixels, and the outline is drawn by stamping the alpha
mask (`extractAlpha()`, painted white) at offsets on three concentric rings, then the subject on
top. Saved to `cacheDir/OtlivVision/`.
The module manifest adds `com.google.mlkit.vision.DEPENDENCIES = subject_segment` so Play
services downloads the model at install time. If another ML Kit feature is added later, the app
must declare one merged value (e.g. `subject_segment,ocr`) — manifest merging keeps only one.

## Limits
- Works best with one clear subject; on busy beach backgrounds (seaweed, sand ripples) the mask can
  include background bits or miss thin parts (antennae, tentacles).
- Android: needs Google Play services; the first call can fail while the model downloads.
- Output lives in the caches directory — copy it if it must persist.
