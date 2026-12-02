import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

import type { CutoutOptions } from './OtlivVision.types';

type NativeVisionModule = {
  isCutoutSupported(): boolean;
  cutoutSubject(imageUri: string, options: { outlinePx: number }): Promise<string | null>;
};

// Returns null in Expo Go, on web and in any build that does not include the native module.
const native: NativeVisionModule | null =
  Platform.OS === 'web' ? null : requireOptionalNativeModule<NativeVisionModule>('OtlivVision');

export const DEFAULT_OUTLINE_PX = 12;

/** True when the native module is linked into this build. */
export function isAvailable(): boolean {
  return native != null;
}

/** iOS 17+ (Vision foreground instance mask) or Android (ML Kit subject segmentation). */
export function isCutoutSupported(): boolean {
  if (!native) return false;
  try {
    return native.isCutoutSupported();
  } catch {
    return false;
  }
}

/**
 * Cuts the main subject out of a photo and returns a file:// PNG with a transparent background and
 * a white "sticker" outline, cropped to the subject. Resolves null when no subject was found or the
 * module is unavailable. Rejects on hard errors (unreadable file, model not downloaded yet, …).
 */
export async function cutoutSubject(imageUri: string, options: CutoutOptions = {}): Promise<string | null> {
  if (!native) return null;
  const outline = options.outlinePx ?? DEFAULT_OUTLINE_PX;
  const outlinePx = Number.isFinite(outline) ? Math.min(64, Math.max(0, Math.round(outline))) : DEFAULT_OUTLINE_PX;
  return native.cutoutSubject(imageUri, { outlinePx });
}
