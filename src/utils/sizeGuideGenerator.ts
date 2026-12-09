import {
  getOrientedPrintPreset,
  OrientedPrintPreset,
  PRINT_PRESETS,
  PrintPreset,
} from '../config/presets';
import { SharedPrintState, UploadedArtwork } from '../types/artwork';
import { setJpegDpi } from './dpi';
import { computeSyncedCropBox, CropBox } from './exportImage';

export type SizeGuideAspect = '4:3' | '1:1';
export type SizeGuideThemeId = 'warm' | 'white' | 'dark';
export type SizeGuideUnits = 'in' | 'both' | 'cm';

export interface SizeGuideConfig {
  aspect: SizeGuideAspect;
  theme: SizeGuideThemeId;
  units: SizeGuideUnits;
  headline: string;
  subtitle: string;
  footerText: string;
  shopName: string;
}

export const DEFAULT_SIZE_GUIDE_CONFIG: SizeGuideConfig = {
  aspect: '4:3',
  theme: 'warm',
  units: 'in',
  headline: 'Print Size Guide',
  subtitle: 'Each delivered file scales down cleanly to fit every frame size in its ratio',
  footerText: 'INSTANT DIGITAL DOWNLOAD   •   300 DPI PRINT QUALITY   •   NO PHYSICAL FRAME INCLUDED',
  shopName: '',
};

interface ThemePalette {
  bg: string;
  cardBg: string;
  cardBorder: string;
  title: string;
  subtitle: string;
  accent: string;
  accentSoft: string;
  chipBg: string;
  chipText: string;
  footerBg: string;
}

export const SIZE_GUIDE_THEMES: Record<SizeGuideThemeId, { name: string; palette: ThemePalette }> = {
  warm: {
    name: 'Warm Gallery',
    palette: {
      bg: '#F7F3EC',
      cardBg: '#FFFFFF',
      cardBorder: '#E5DDD0',
      title: '#1F1B17',
      subtitle: '#6E6357',
      accent: '#C9653B',
      accentSoft: '#F4E5DC',
      chipBg: '#F4EFE7',
      chipText: '#3A322B',
      footerBg: '#EFE9DF',
    },
  },
  white: {
    name: 'Minimal White',
    palette: {
      bg: '#FFFFFF',
      cardBg: '#FAFAFA',
      cardBorder: '#E4E4E7',
      title: '#18181B',
      subtitle: '#52525B',
      accent: '#EA580C',
      accentSoft: '#FFEDD5',
      chipBg: '#F4F4F5',
      chipText: '#27272A',
      footerBg: '#F4F4F5',
    },
  },
  dark: {
    name: 'Dark Studio',
    palette: {
      bg: '#121215',
      cardBg: '#1B1B20',
      cardBorder: '#2D2D35',
      title: '#FAFAFA',
      subtitle: '#A1A1AA',
      accent: '#F97316',
      accentSoft: '#352216',
      chipBg: '#27272F',
      chipText: '#E4E4E7',
      footerBg: '#18181D',
    },
  },
};

export function getSizeGuideExportDimensions(aspect: SizeGuideAspect): {
  width: number;
  height: number;
} {
  return aspect === '4:3' ? { width: 3000, height: 2250 } : { width: 2000, height: 2000 };
}

/**
 * Single source of truth for the exact CropBox that Mode 1 delivers for any preset
 * and orientation — used by Mode 1 thumbnails, Mode 1 300 DPI exports, and the Size Guide graphic.
 */
export function resolvePrintCrop(
  artwork: UploadedArtwork,
  printState: SharedPrintState,
  preset: PrintPreset
): CropBox {
  const oriented = getOrientedPrintPreset(preset, printState.orientation);
  const orientState = printState.byOrientation[printState.orientation];

  if (printState.cropSyncMode === 'per-ratio' && orientState.customCrops[preset.id]) {
    return orientState.customCrops[preset.id]!;
  }

  return computeSyncedCropBox(
    artwork.width,
    artwork.height,
    oriented.aspectRatio,
    orientState.focalPoint,
    orientState.cropZoomFraction
  );
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawCroppedArtworkIntoRect(
  ctx: CanvasRenderingContext2D,
  sourceImg: HTMLImageElement,
  crop: CropBox,
  coordScale: number,
  x: number,
  y: number,
  w: number,
  h: number,
  bgColor: string
): void {
  ctx.fillStyle = bgColor;
  ctx.fillRect(x, y, w, h);

  const natW = sourceImg.naturalWidth || sourceImg.width;
  const natH = sourceImg.naturalHeight || sourceImg.height;

  const sxRaw = crop.x * coordScale;
  const syRaw = crop.y * coordScale;
  const swRaw = crop.width * coordScale;
  const shRaw = crop.height * coordScale;

  const srcLeft = Math.max(0, sxRaw);
  const srcTop = Math.max(0, syRaw);
  const srcRight = Math.min(natW, sxRaw + swRaw);
  const srcBottom = Math.min(natH, syRaw + shRaw);
  const srcW = srcRight - srcLeft;
  const srcH = srcBottom - srcTop;

  if (srcW > 0 && srcH > 0 && swRaw > 0 && shRaw > 0) {
    const scaleX = w / swRaw;
    const scaleY = h / shRaw;
    const dstX = x + (srcLeft - sxRaw) * scaleX;
    const dstY = y + (srcTop - syRaw) * scaleY;
    const dstW = srcW * scaleX;
    const dstH = srcH * scaleY;
    ctx.drawImage(sourceImg, srcLeft, srcTop, srcW, srcH, dstX, dstY, dstW, dstH);
  }
}

function drawNestedCard(params: {
  ctx: CanvasRenderingContext2D;
  oriented: OrientedPrintPreset;
  crop: CropBox;
  sourceImg: HTMLImageElement;
  coordScale: number;
  bgColor: string;
  palette: ThemePalette;
  config: SizeGuideConfig;
  x: number;
  y: number;
  w: number;
  h: number;
  compact: boolean;
}): void {
  const {
    ctx,
    oriented,
    crop,
    sourceImg,
    coordScale,
    bgColor,
    palette,
    config,
    x,
    y,
    w,
    h,
    compact,
  } = params;

  // Card surface
  roundRect(ctx, x, y, w, h, compact ? 14 : 16);
  ctx.fillStyle = palette.cardBg;
  ctx.fill();
  ctx.strokeStyle = palette.cardBorder;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const innerPad = compact ? 14 : 16;
  const pillH = compact ? 26 : 30;
  const pillY = y + (compact ? 14 : 18);

  // Ratio header pill
  roundRect(ctx, x + innerPad, pillY, w - innerPad * 2, pillH, 8);
  ctx.fillStyle = palette.accentSoft;
  ctx.fill();
  ctx.fillStyle = palette.accent;
  ctx.font = compact ? '700 12px system-ui, sans-serif' : '700 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(oriented.label.toUpperCase(), x + w / 2, pillY + pillH / 2 + 0.5);

  // Cropped artwork display box (true aspect ratio)
  const artAreaTop = pillY + pillH + (compact ? 12 : 16);
  const artAreaMaxW = w - innerPad * 2;
  const artAreaMaxH = compact ? 155 : 252;

  let drawW = artAreaMaxW;
  let drawH = drawW / oriented.aspectRatio;
  if (drawH > artAreaMaxH) {
    drawH = artAreaMaxH;
    drawW = drawH * oriented.aspectRatio;
  }
  const artX = x + (w - drawW) / 2;
  const artY = artAreaTop + (artAreaMaxH - drawH) / 2;

  // Gallery frame drop shadow
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.16)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 5;
  ctx.fillStyle = bgColor;
  ctx.fillRect(artX, artY, drawW, drawH);
  ctx.restore();

  // Draw actual delivered cropped artwork (clean, unobstructed)
  drawCroppedArtworkIntoRect(ctx, sourceImg, crop, coordScale, artX, artY, drawW, drawH, bgColor);

  // Crisp frame outline
  ctx.strokeStyle = palette.cardBorder;
  ctx.lineWidth = 1;
  ctx.strokeRect(artX, artY, drawW, drawH);

  // Step-down sizes section
  const listTop = artAreaTop + artAreaMaxH + (compact ? 18 : 22);
  ctx.fillStyle = palette.subtitle;
  ctx.font = compact ? '700 10px system-ui, sans-serif' : '700 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('PRINTS CLEANLY AT:', x + w / 2, listTop);

  // Use metric cm list when Metric mode is selected, otherwise inches list (ISO always shows exact cm)
  const sizes = config.units === 'cm' ? oriented.stepDownCmSizes : oriented.stepDownSizes;

  if (compact) {
    // 2-column chip grid in square 1:1 cards so all 6 sizes fit generously
    const cols = sizes.length > 3 ? 2 : 1;
    const chipGap = 6;
    const chipW = (w - innerPad * 2 - (cols - 1) * chipGap) / cols;
    const chipH = 24;

    sizes.forEach((sz, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const chipX = x + innerPad + col * (chipW + chipGap);
      const chipY = listTop + 10 + row * (chipH + 6);
      roundRect(ctx, chipX, chipY, chipW, chipH, 6);
      ctx.fillStyle = idx === 0 ? palette.accent : palette.chipBg;
      ctx.fill();

      ctx.fillStyle = idx === 0 ? '#FFFFFF' : palette.chipText;
      ctx.font = idx === 0 ? '700 10.5px system-ui, sans-serif' : '600 10.5px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const text =
        idx === 0 && sizes.length > 1 && cols === 1 && oriented.id !== 'ratio-iso'
          ? `${sz} (Max)`
          : sz;
      ctx.fillText(text, chipX + chipW / 2, chipY + chipH / 2 + 0.5, chipW - 8);
    });

    if (config.units === 'both' && oriented.id !== 'ratio-iso') {
      ctx.fillStyle = palette.subtitle;
      ctx.font = '500 10.5px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(oriented.cmRange, x + w / 2, y + h - 12, w - innerPad * 2);
    }
  } else {
    // Full single-column stacked step-down ladder in 4:3 cards
    const chipW = w - innerPad * 2;
    const chipH = 26;
    const rowStep = 33;
    sizes.forEach((sz, idx) => {
      const chipY = listTop + 13 + idx * rowStep;
      roundRect(ctx, x + innerPad, chipY, chipW, chipH, 6);
      ctx.fillStyle = idx === 0 ? palette.accent : palette.chipBg;
      ctx.fill();

      ctx.fillStyle = idx === 0 ? '#FFFFFF' : palette.chipText;
      ctx.font =
        idx === 0 ? '700 12.5px system-ui, sans-serif' : '600 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const label =
        idx === 0 && sizes.length > 1 && oriented.id !== 'ratio-iso' ? `${sz} (Max)` : sz;
      ctx.fillText(label, x + w / 2, chipY + chipH / 2 + 0.5, chipW - 12);
    });

    if (config.units === 'both' && oriented.id !== 'ratio-iso') {
      ctx.fillStyle = palette.subtitle;
      ctx.font = '500 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(oriented.cmRange, x + w / 2, y + h - 16, chipW);
    }
  }
}

/**
 * Renders the Consumer Print Size Guide graphic onto the provided canvas.
 * Use `useFullRes = false` for fast live previews and `useFullRes = true` for final export.
 */
export function renderSizeGuideToCanvas(
  canvas: HTMLCanvasElement,
  artwork: UploadedArtwork,
  printState: SharedPrintState,
  config: SizeGuideConfig,
  useFullRes = false
): void {
  const is43 = config.aspect === '4:3';
  const logicalW = is43 ? 1200 : 1000;
  const logicalH = is43 ? 900 : 1000;

  const targetDims = useFullRes
    ? getSizeGuideExportDimensions(config.aspect)
    : { width: logicalW, height: logicalH };

  canvas.width = targetDims.width;
  canvas.height = targetDims.height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const scale = targetDims.width / logicalW;
  ctx.save();
  ctx.scale(scale, scale);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = useFullRes ? 'high' : 'medium';

  const palette = SIZE_GUIDE_THEMES[config.theme].palette;
  const sourceImg = useFullRes ? artwork.image : artwork.previewImage;
  const coordScale = useFullRes ? 1 : artwork.previewScale;

  // Canvas Background
  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, logicalW, logicalH);

  // Header Section
  const orientLabel = printState.orientation === 'landscape' ? 'LANDSCAPE' : 'PORTRAIT';
  const shopTrimmed = config.shopName.trim();
  const eyebrow = shopTrimmed
    ? `${shopTrimmed.toUpperCase()}  •  5 HIGH-RESOLUTION 300 DPI ${orientLabel} FILES`
    : `WHAT’S INCLUDED  •  5 HIGH-RESOLUTION 300 DPI ${orientLabel} FILES`;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = palette.accent;
  ctx.font = is43 ? '700 14px system-ui, sans-serif' : '700 13px system-ui, sans-serif';
  ctx.fillText(eyebrow, logicalW / 2, is43 ? 52 : 46);

  ctx.fillStyle = palette.title;
  ctx.font = is43 ? '700 38px Georgia, serif' : '700 34px Georgia, serif';
  ctx.fillText(config.headline.trim() || 'Print Size Guide', logicalW / 2, is43 ? 98 : 88);

  ctx.fillStyle = palette.subtitle;
  ctx.font = is43 ? '400 16.5px system-ui, sans-serif' : '400 15px system-ui, sans-serif';
  ctx.fillText(
    config.subtitle.trim() ||
      'Each delivered file scales down cleanly to fit every frame size in its ratio',
    logicalW / 2,
    is43 ? 130 : 116
  );

  // Nested Step-Down Cards
  if (is43) {
    // 5 equal cards side-by-side
    const padX = 42;
    const gap = 16;
    const cardW = (logicalW - padX * 2 - gap * 4) / 5;
    const cardY = 162;
    const cardH = 642;

    PRINT_PRESETS.forEach((preset, idx) => {
      const oriented = getOrientedPrintPreset(preset, printState.orientation);
      const crop = resolvePrintCrop(artwork, printState, preset);
      drawNestedCard({
        ctx,
        oriented,
        crop,
        sourceImg,
        coordScale,
        bgColor: printState.bgColor,
        palette,
        config,
        x: padX + idx * (cardW + gap),
        y: cardY,
        w: cardW,
        h: cardH,
        compact: false,
      });
    });
  } else {
    // 1:1 Square: 3 cards on Row 1 + 2 centered cards on Row 2
    const padX = 38;
    const gap = 16;
    const cardW = (logicalW - padX * 2 - gap * 2) / 3;
    const cardH = 374;
    const row1Y = 142;
    const row2Y = row1Y + cardH + gap;

    // Row 1: first 3 ratios
    PRINT_PRESETS.slice(0, 3).forEach((preset, idx) => {
      const oriented = getOrientedPrintPreset(preset, printState.orientation);
      const crop = resolvePrintCrop(artwork, printState, preset);
      drawNestedCard({
        ctx,
        oriented,
        crop,
        sourceImg,
        coordScale,
        bgColor: printState.bgColor,
        palette,
        config,
        x: padX + idx * (cardW + gap),
        y: row1Y,
        w: cardW,
        h: cardH,
        compact: true,
      });
    });

    // Row 2: remaining 2 ratios centered cleanly
    const row2TotalW = cardW * 2 + gap;
    const row2StartX = (logicalW - row2TotalW) / 2;
    PRINT_PRESETS.slice(3).forEach((preset, idx) => {
      const oriented = getOrientedPrintPreset(preset, printState.orientation);
      const crop = resolvePrintCrop(artwork, printState, preset);
      drawNestedCard({
        ctx,
        oriented,
        crop,
        sourceImg,
        coordScale,
        bgColor: printState.bgColor,
        palette,
        config,
        x: row2StartX + idx * (cardW + gap),
        y: row2Y,
        w: cardW,
        h: cardH,
        compact: true,
      });
    });
  }

  // Bottom Trust Footer Bar
  const footerPadX = is43 ? 42 : 38;
  const footerH = 44;
  const footerY = logicalH - footerH - 26;
  roundRect(ctx, footerPadX, footerY, logicalW - footerPadX * 2, footerH, 10);
  ctx.fillStyle = palette.footerBg;
  ctx.fill();

  ctx.fillStyle = palette.subtitle;
  ctx.font = is43 ? '600 13.5px system-ui, sans-serif' : '600 12.5px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    config.footerText.trim() ||
      'INSTANT DIGITAL DOWNLOAD   •   300 DPI PRINT QUALITY   •   NO PHYSICAL FRAME INCLUDED',
    logicalW / 2,
    footerY + footerH / 2 + 0.5
  );

  ctx.restore();
}

function canvasToJpegBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Failed to encode Size Guide JPEG'))),
      'image/jpeg',
      quality
    );
  });
}

/**
 * Exports the Size Guide graphic at full Etsy listing dimensions (3000x2250 or 2000x2000)
 * using full-resolution artwork crops and binary-search JPEG compression (< 1 MB).
 */
export async function exportSizeGuideJpeg(
  artwork: UploadedArtwork,
  printState: SharedPrintState,
  config: SizeGuideConfig,
  options: { autoCompress1MB?: boolean } = {}
): Promise<Blob> {
  const { autoCompress1MB = true } = options;

  const canvas = document.createElement('canvas');
  renderSizeGuideToCanvas(canvas, artwork, printState, config, true);

  if (!autoCompress1MB) {
    const blob = await canvasToJpegBlob(canvas, 0.94);
    return setJpegDpi(blob, 72);
  }

  const maxBytes = 1 * 1024 * 1024 * 0.96;
  let bestBlob = await canvasToJpegBlob(canvas, 0.92);
  if (bestBlob.size <= maxBytes) {
    return setJpegDpi(bestBlob, 72);
  }

  let low = 0.45;
  let high = 0.9;
  let found = false;
  for (let i = 0; i < 6; i++) {
    const mid = (low + high) / 2;
    const candidate = await canvasToJpegBlob(canvas, mid);
    if (candidate.size <= maxBytes) {
      bestBlob = candidate;
      found = true;
      low = mid;
    } else {
      high = mid;
    }
  }

  if (!found) {
    for (const q of [0.42, 0.35, 0.28]) {
      const candidate = await canvasToJpegBlob(canvas, q);
      bestBlob = candidate;
      if (candidate.size <= maxBytes) break;
    }
  }

  return setJpegDpi(bestBlob, 72);
}
