import { MAX_PRINT_TARGET_LONG, MAX_PRINT_TARGET_SHORT } from '../config/presets';

export type ResolutionSeverity = 'good' | 'warning' | 'critical';

export interface ResolutionTarget {
  shortPx: number;
  longPx: number;
  targetDpi: number;
  label: string;
}

const DEFAULT_RESOLUTION_TARGET: ResolutionTarget = {
  shortPx: MAX_PRINT_TARGET_SHORT,
  longPx: MAX_PRINT_TARGET_LONG,
  targetDpi: 300,
  label: '24×36"',
};

export interface ArtworkResolutionAssessment {
  severity: ResolutionSeverity;
  headline: string;
  detail: string;
  nativePrintInchesW: number;
  nativePrintInchesH: number;
  effectiveDpiAtTarget: number;
  maxUpscaleForTarget: number;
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
 * photo standards (>= 2000 px recommended) and the user's configured print target
 * (default 24×36" @ 300 DPI = 7200×10800 px).
 */
export function assessArtworkResolution(
  width: number,
  height: number,
  target: ResolutionTarget = DEFAULT_RESOLUTION_TARGET
): ArtworkResolutionAssessment {
  const shortSide = Math.min(width, height);
  const longSide = Math.max(width, height);
  const targetDpi = Math.max(72, Math.round(target.targetDpi));

  const nativePrintInchesW = width / targetDpi;
  const nativePrintInchesH = height / targetDpi;

  const scaleShort = target.shortPx / Math.max(1, shortSide);
  const scaleLong = target.longPx / Math.max(1, longSide);
  const maxUpscaleForTarget = Math.max(scaleShort, scaleLong);
  const effectiveDpiAtTarget = Math.min(
    targetDpi,
    Math.round(targetDpi / Math.max(1, maxUpscaleForTarget))
  );

  // Too small even for crisp Etsy listing photos (2000px)
  const tooSmallForListings = longSide < 2000 || shortSide < 1500;
  const targetDimsText = `${target.shortPx.toLocaleString()}×${target.longPx.toLocaleString()} px`;

  if (tooSmallForListings) {
    return {
      severity: 'critical',
      headline: 'Image Resolution Too Low for Good Results',
      detail:
        shortSide < 1000
          ? `At ${width.toLocaleString()}×${height.toLocaleString()} px, this image is too small for both Etsy listing photos (2000+ px recommended) and printable wall art (max crisp ${targetDpi} DPI print is only ${nativePrintInchesW.toFixed(1)}" × ${nativePrintInchesH.toFixed(1)}"). Exporting large prints will look noticeably blurry or pixelated.`
          : `At ${width.toLocaleString()}×${height.toLocaleString()} px, this image is below Etsy's recommended 2000+ px listing size and will only print crisply up to ${nativePrintInchesW.toFixed(1)}" × ${nativePrintInchesH.toFixed(1)}" at ${targetDpi} DPI (~${effectiveDpiAtTarget} DPI at ${target.label}). Upload a higher-resolution file for sharp results.`,
      nativePrintInchesW,
      nativePrintInchesH,
      effectiveDpiAtTarget,
      maxUpscaleForTarget,
      tooSmallForListings,
    };
  }

  // Adequate for listings & smaller prints, but below target print ceiling at native targetDpi
  if (shortSide < target.shortPx || longSide < target.longPx) {
    const isCritical = maxUpscaleForTarget > 2.0;
    return {
      severity: isCritical ? 'critical' : 'warning',
      headline: isCritical
        ? `Low Resolution for ${target.label} Prints (Heavy Upscaling Required)`
        : `Below Native ${target.label} Print Target (${targetDimsText})`,
      detail: `Native ${targetDpi} DPI print size is ${nativePrintInchesW.toFixed(1)}" × ${nativePrintInchesH.toFixed(1)}". Good for Etsy listing photos and smaller frames, but ${target.label} exports will upscale ${maxUpscaleForTarget.toFixed(1)}× (~${effectiveDpiAtTarget} effective DPI).`,
      nativePrintInchesW,
      nativePrintInchesH,
      effectiveDpiAtTarget,
      maxUpscaleForTarget,
      tooSmallForListings: false,
    };
  }

  return {
    severity: 'good',
    headline: 'Print-Ready Resolution',
    detail: `Meets full ${target.label} (${targetDimsText}) at native ${targetDpi} DPI with zero upscaling needed.`,
    nativePrintInchesW,
    nativePrintInchesH,
    effectiveDpiAtTarget: targetDpi,
    maxUpscaleForTarget: 1,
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
  targetDpi = 300,
  isPrint = targetDpi > 72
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
      label: isPrint ? `Native ${targetDpi} DPI` : 'Sharp (1:1)',
    };
  }

  if (scaleFactor <= 2.0) {
    return {
      severity: 'warning',
      scaleFactor,
      effectiveDpi,
      label: isPrint
        ? `~${effectiveDpi} DPI (${scaleFactor.toFixed(1)}×)`
        : `${scaleFactor.toFixed(1)}× upscale`,
    };
  }

  return {
    severity: 'critical',
    scaleFactor,
    effectiveDpi,
    label: isPrint
      ? `Low ~${effectiveDpi} DPI (${scaleFactor.toFixed(1)}×)`
      : `Blurry (${scaleFactor.toFixed(1)}× upscale)`,
  };
}
