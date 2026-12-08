export interface UploadedArtwork {
  file: File;
  name: string;
  baseName: string;
  objectUrl: string;
  image: HTMLImageElement;
  width: number;
  height: number;
  sizeBytes: number;
  mimeType: string;
  detectedDpi: number | null;
  hasAlphaChannel: boolean;
}
