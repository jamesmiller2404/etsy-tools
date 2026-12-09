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
}
