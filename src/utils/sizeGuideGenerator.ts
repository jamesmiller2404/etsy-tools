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

  const isTightCompact = compact && h < 350;
  const innerPad = isTightCompact ? 12 : compact ? 14 : 16;
  const pillH = isTightCompact ? 24 : compact ? 26 : 30;
  const pillY = y + (isTightCompact ? 12 : compact ? 14 : 18);

  // Ratio header pill
  roundRect(ctx, x + innerPad, pillY, w - innerPad * 2, pillH, 8);
  ctx.fillStyle = palette.accentSoft;
  ctx.fill();
  ctx.fillStyle = palette.accent;
  ctx.font = isTightCompact
    ? '700 11.5px system-ui, sans-serif'
    : compact
      ? '700 12px system-ui, sans-serif'
      : '700 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(oriented.label.toUpperCase(), x + w / 2, pillY + pillH / 2 + 0.5);

  // Cropped artwork display box (true aspect ratio)
  const artAreaTop = pillY + pillH + (isTightCompact ? 10 : compact ? 12 : 16);
  const artAreaMaxW = w - innerPad * 2;
  const artAreaMaxH = isTightCompact ? 124 : compact ? 155 : 252;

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
    // 2-column chip grid in compact cards so all up to 6 sizes fit generously
    const cols = sizes.length > 3 ? 2 : 1;
    const chipGap = isTightCompact ? 5 : 6;
    const chipW = (w - innerPad * 2 - (cols - 1) * chipGap) / cols;
    const chipH = isTightCompact ? 22 : 24;

    sizes.forEach((sz, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const chipX = x + innerPad + col * (chipW + chipGap);
      const chipY = listTop + (isTightCompact ? 8 : 10) + row * (chipH + chipGap);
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
  useFullRes = false,
  printPresets: PrintPreset[] = PRINT_PRESETS
): void {
  const activePresets = printPresets.length > 0 ? printPresets : PRINT_PRESETS;
  const targetDpi = activePresets[0]?.dpi ?? 300;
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
  const fileCountLabel = `${activePresets.length} HIGH-RESOLUTION ${targetDpi} DPI ${orientLabel} ${activePresets.length === 1 ? 'FILE' : 'FILES'}`;
  const shopTrimmed = config.shopName.trim();
  const eyebrow = shopTrimmed
    ? `${shopTrimmed.toUpperCase()}  •  ${fileCountLabel}`
    : `WHAT’S INCLUDED  •  ${fileCountLabel}`;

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

  // Nested Step-Down Cards (dynamically adapts to 1–7 enabled ratios)
  if (is43) {
    const padX = 42;
    const count = activePresets.length;

    if (count <= 5) {
      const gap = 16;
      const rawCardW = (logicalW - padX * 2 - gap * (count - 1)) / count;
      const cardW = Math.min(rawCardW, count <= 2 ? 320 : 280);
      const totalRowW = cardW * count + gap * (count - 1);
      const startX = (logicalW - totalRowW) / 2;
      const cardY = 162;
      const cardH = 642;

      activePresets.forEach((preset, idx) => {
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
          x: startX + idx * (cardW + gap),
          y: cardY,
          w: cardW,
          h: cardH,
          compact: false,
        });
      });
    } else {
      // 6 cards -> 3 + 3 grid; 7 cards -> 4 + 3 centered grid
      const gap = 14;
      const topCount = Math.ceil(count / 2);
      const topRow = activePresets.slice(0, topCount);
      const bottomRow = activePresets.slice(topCount);
      const cardW = (logicalW - padX * 2 - gap * (topCount - 1)) / topCount;
      const cardH = 326;
      const row1Y = 146;
      const row2Y = row1Y + cardH + gap;

      topRow.forEach((preset, idx) => {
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

      const row2TotalW = cardW * bottomRow.length + gap * (bottomRow.length - 1);
      const row2StartX = (logicalW - row2TotalW) / 2;
      bottomRow.forEach((preset, idx) => {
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
  } else {
    const count = activePresets.length;
    const padX = count >= 7 ? 30 : 38;
    const gap = count >= 7 ? 12 : 16;

    if (count <= 3) {
      // Single centered row for 1–3 ratios
      const rawCardW = (logicalW - padX * 2 - gap * (count - 1)) / count;
      const cardW = Math.min(rawCardW, count === 1 ? 420 : 340);
      const totalRowW = cardW * count + gap * (count - 1);
      const startX = (logicalW - totalRowW) / 2;
      const cardH = 640;
      const rowY = 180;

      activePresets.forEach((preset, idx) => {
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
          x: startX + idx * (cardW + gap),
          y: rowY,
          w: cardW,
          h: cardH,
          compact: false,
        });
      });
    } else {
      // 4 -> 2+2, 5 -> 3+2, 6 -> 3+3, 7 -> 4+3 centered grid
      const topCount = count === 4 ? 2 : count <= 6 ? 3 : 4;
      const topRow = activePresets.slice(0, topCount);
      const bottomRow = activePresets.slice(topCount);
      const cardW = (logicalW - padX * 2 - gap * (topCount - 1)) / topCount;
      const cardH = 374;
      const row1Y = 142;
      const row2Y = row1Y + cardH + gap;

      topRow.forEach((preset, idx) => {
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

      const row2TotalW = cardW * bottomRow.length + gap * (bottomRow.length - 1);
      const row2StartX = (logicalW - row2TotalW) / 2;
      bottomRow.forEach((preset, idx) => {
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
      `INSTANT DIGITAL DOWNLOAD   •   ${targetDpi} DPI PRINT QUALITY   •   NO PHYSICAL FRAME INCLUDED`,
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
  options: { autoCompress1MB?: boolean; printPresets?: PrintPreset[] } = {}
): Promise<Blob> {
  const { autoCompress1MB = true, printPresets = PRINT_PRESETS } = options;

  const canvas = document.createElement('canvas');
  renderSizeGuideToCanvas(canvas, artwork, printState, config, true, printPresets);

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
