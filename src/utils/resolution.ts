import { MAX_PRINT_TARGET_LONG, MAX_PRINT_TARGET_SHORT } from '../config/presets';

export type ResolutionSeverity = 'good' | 'warning' | 'critical';

export interface ArtworkResolutionAssessment {
  severity: ResolutionSeverity;
  headline: string;
  detail: string;
  nativePrintInchesW: number;
  nativePrintInchesH: number;
  effectiveDpiAt24x36: number;
  maxUpscaleFor24x36: number;
  tooSmallForListings: boolean;
}

export interface CropQualityAssessment {
  severity: ResolutionSeverity;
  scaleFactor: number;
  effectiveDpi: number;
  label: string;
}

/**
 * Evaluates an uploaded artwork's overall pixel dimensions against Etsy listing
 * photo standards (>= 2000 px recommended) and 300 DPI wall-art print targets (7200x10800 px).
 */
export function assessArtworkResolution(
  width: number,
  height: number
): ArtworkResolutionAssessment {
  const shortSide = Math.min(width, height);
  const longSide = Math.max(width, height);

  const nativePrintInchesW = width / 300;
  const nativePrintInchesH = height / 300;

  const scaleShort = MAX_PRINT_TARGET_SHORT / Math.max(1, shortSide);
  const scaleLong = MAX_PRINT_TARGET_LONG / Math.max(1, longSide);
  const maxUpscaleFor24x36 = Math.max(scaleShort, scaleLong);
  const effectiveDpiAt24x36 = Math.min(
    300,
    Math.round(300 / Math.max(1, maxUpscaleFor24x36))
  );

  // Too small even for crisp Etsy listing photos (2000px) or standard 8x10" 300 DPI prints
  const tooSmallForListings = longSide < 2000 || shortSide < 1500;

  if (tooSmallForListings) {
    return {
      severity: 'critical',
      headline: 'Image Resolution Too Low for Good Results',
      detail:
        shortSide < 1000
          ? `At ${width.toLocaleString()}×${height.toLocaleString()} px, this image is too small for both Etsy listing photos (2000+ px recommended) and printable wall art (max crisp 300 DPI print is only ${nativePrintInchesW.toFixed(1)}" × ${nativePrintInchesH.toFixed(1)}"). Exporting large prints will look noticeably blurry or pixelated.`
          : `At ${width.toLocaleString()}×${height.toLocaleString()} px, this image is below Etsy's recommended 2000+ px listing size and will only print crisply up to ${nativePrintInchesW.toFixed(1)}" × ${nativePrintInchesH.toFixed(1)}" at 300 DPI (~${effectiveDpiAt24x36} DPI at 24×36"). Upload a higher-resolution file for sharp results.`,
      nativePrintInchesW,
      nativePrintInchesH,
      effectiveDpiAt24x36,
      maxUpscaleFor24x36,
      tooSmallForListings,
    };
  }

  // Adequate for listings & smaller prints, but below full 24x36" at native 300 DPI
  if (shortSide < MAX_PRINT_TARGET_SHORT || longSide < MAX_PRINT_TARGET_LONG) {
    const isMediumLow = effectiveDpiAt24x36 < 150;
    return {
      severity: isMediumLow ? 'critical' : 'warning',
      headline: isMediumLow
        ? 'Low Resolution for Large Prints (Heavy Upscaling Required)'
        : 'Below Native 24×36" Print Resolution (7200×10800 px)',
      detail: `Native 300 DPI print size is ${nativePrintInchesW.toFixed(1)}" × ${nativePrintInchesH.toFixed(1)}". Good for Etsy listing photos and smaller frames, but 24×36" exports will upscale ${maxUpscaleFor24x36.toFixed(1)}× (~${effectiveDpiAt24x36} effective DPI).`,
      nativePrintInchesW,
      nativePrintInchesH,
      effectiveDpiAt24x36,
      maxUpscaleFor24x36,
      tooSmallForListings: false,
    };
  }

  return {
    severity: 'good',
    headline: 'Print-Ready Resolution',
    detail: `Meets full 24×36" (7200×10800 px) at native 300 DPI with zero upscaling needed.`,
    nativePrintInchesW,
    nativePrintInchesH,
    effectiveDpiAt24x36: 300,
    maxUpscaleFor24x36: 1,
    tooSmallForListings: false,
  };
}

/**
 * Evaluates a specific crop box against a target export dimension.
 */
export function assessCropQuality(
  cropWidth: number,
  cropHeight: number,
  targetWidth: number,
  targetHeight: number,
  targetDpi = 300
): CropQualityAssessment {
  const scaleX = targetWidth / Math.max(1, cropWidth);
  const scaleY = targetHeight / Math.max(1, cropHeight);
  const scaleFactor = Math.max(scaleX, scaleY);
  const effectiveDpi = Math.min(targetDpi, Math.round(targetDpi / Math.max(1, scaleFactor)));

  if (scaleFactor <= 1.05) {
    return {
      severity: 'good',
      scaleFactor,
      effectiveDpi: targetDpi,
      label: targetDpi >= 300 ? 'Native 300 DPI' : 'Sharp (1:1)',
    };
  }

  if (scaleFactor <= 2.0) {
    return {
      severity: 'warning',
      scaleFactor,
      effectiveDpi,
      label:
        targetDpi >= 300
          ? `~${effectiveDpi} DPI (${scaleFactor.toFixed(1)}×)`
          : `${scaleFactor.toFixed(1)}× upscale`,
    };
  }

  return {
    severity: 'critical',
    scaleFactor,
    effectiveDpi,
    label:
      targetDpi >= 300
        ? `Low ~${effectiveDpi} DPI (${scaleFactor.toFixed(1)}×)`
        : `Blurry (${scaleFactor.toFixed(1)}× upscale)`,
  };
}
