import { Orientation, PrintPreset } from '../config/presets';
import { CropBox, FocalPoint } from '../utils/exportImage';

export interface ArtworkMetadata {
  formatLabel: string;
  encoding: string | null;
  bitDepth: number | null;
  colorMode: string | null;
  colorProfile: string | null;
  isCmyk: boolean;
  dpiSource: string | null;
  lastModified: number | null;
  software: string | null;
  camera: string | null;
  dateTaken: string | null;
  artist: string | null;
  copyright: string | null;
}

export interface UploadedArtwork {
  file: File;
  name: string;
  baseName: string;
  objectUrl: string;
  image: HTMLImageElement;
  /** Lightweight <=1600px proxy URL for smooth Cropper.js & UI rendering */
  previewUrl: string;
  /** Lightweight <=1600px decoded image for instant live thumbnail previews */
  previewImage: HTMLImageElement;
  /** Ratio of previewImage dimensions to original full-res dimensions (<= 1) */
  previewScale: number;
  width: number;
  height: number;
  sizeBytes: number;
  mimeType: string;
  detectedDpi: number | null;
  hasAlphaChannel: boolean;
  metadata: ArtworkMetadata;
}

export type CropSyncMode = 'synced' | 'per-ratio';

export interface OrientationCropState {
  focalPoint: FocalPoint;
  /** Fraction of the maximum possible crop box (1 = full fit, 0.5 = 2x zoomed in) */
  cropZoomFraction: number;
  /** Per-ratio saved crops for this orientation */
  customCrops: Partial<Record<PrintPreset['id'], CropBox>>;
}

export interface SharedPrintState {
  orientation: Orientation;
  cropSyncMode: CropSyncMode;
  bgColor: string;
  byOrientation: Record<Orientation, OrientationCropState>;
}

export function createDefaultOrientationCropState(): OrientationCropState {
  return {
    focalPoint: { x: 0.5, y: 0.5 },
    cropZoomFraction: 1,
    customCrops: {},
  };
}

export function createDefaultSharedPrintState(
  orientation: Orientation = 'portrait',
  bgColor = '#FFFFFF'
): SharedPrintState {
  return {
    orientation,
    cropSyncMode: 'synced',
    bgColor,
    byOrientation: {
      portrait: createDefaultOrientationCropState(),
      landscape: createDefaultOrientationCropState(),
    },
  };
}
