export type DepthScanFormat = 'usdz' | 'ply';

export type DepthScanResult = {
  /** file:// URI of the exported model (USDZ mesh on iOS, PLY point cloud on Android). */
  modelUri: string;
  format: DepthScanFormat;
  /** file:// URI of a PNG preview (camera frame on iOS, coloured depth map on Android). */
  previewUri: string | null;
  /** Axis-aligned bounding box of the scanned object in centimetres (Y is up / gravity). */
  sizeCm: { x: number; y: number; z: number } | null;
};

export type DepthScanOptions = {
  /** Title shown at the top of the scanner. */
  title?: string;
  /** Short instruction under the title. */
  hint?: string;
  /** Label of the confirm button. */
  doneLabel?: string;
  /** Label of the cancel button. */
  cancelLabel?: string;
};
