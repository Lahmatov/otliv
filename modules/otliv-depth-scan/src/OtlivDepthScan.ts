import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

import type { DepthScanOptions, DepthScanResult } from './OtlivDepthScan.types';

type NativeDepthScanModule = {
  isSupported(): boolean;
  scan(options: DepthScanOptions): Promise<DepthScanResult | null>;
  preview(uri: string): Promise<boolean>;
};

// Returns null in Expo Go, on web and in any build that does not include the native module.
const native: NativeDepthScanModule | null =
  Platform.OS === 'web' ? null : requireOptionalNativeModule<NativeDepthScanModule>('OtlivDepthScan');

/** True when the native module is linked into this build (development / production build). */
export function isAvailable(): boolean {
  return native != null;
}

/**
 * Whether this device can do a depth scan.
 * iOS: LiDAR devices (ARKit scene reconstruction). Android: ARCore with Depth API.
 * Always false in Expo Go and on web.
 */
export function isSupported(): boolean {
  if (!native) return false;
  try {
    return native.isSupported();
  } catch {
    return false;
  }
}

/**
 * Opens the full-screen scanner. Resolves with the result, or null when the user cancelled.
 * Rejects on hard failures (no camera permission, ARCore missing, export failed, …).
 */
export async function scan(options: DepthScanOptions = {}): Promise<DepthScanResult | null> {
  if (!native) return null;
  return native.scan({ ...options });
}

/**
 * Opens a native 3D preview of a scan result. iOS: QuickLook for .usdz (resolves true after it is
 * dismissed). Android and other formats: resolves false — show `previewUri` instead.
 */
export async function preview(uri: string): Promise<boolean> {
  if (!native) return false;
  return native.preview(uri);
}
