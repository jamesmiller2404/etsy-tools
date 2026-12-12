import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import JSZip from 'jszip';
import {
  AlertOctagon,
  CheckCircle2,
  Download,
  Eye,
  Layers,
  Link2,
  RectangleHorizontal,
  RectangleVertical,
  Sliders,
} from 'lucide-react';
import {
  ETSY_DIGITAL_MAX_MB,
  getOrientedDimensions,
  getOrientedPrintPreset,
  Orientation,
  PRINT_PRESETS,
  PrintPreset,
} from '../config/presets';
import { CropSyncMode, SharedPrintState, UploadedArtwork } from '../types/artwork';
import {
  computeSyncedCropBox,
  CropBox,
  exportUnderSizeLimit,
  extractFocalPoint,
  formatBytes,
  renderCropToCanvas,
} from '../utils/exportImage';
import {
  pickSaveDirectoryTarget,
  pickSaveFileTarget,
  writeFileToDirectoryTarget,
  writeToSaveFileTarget,
} from '../utils/fileSave';
import {
  formatPrintFilename,
  formatPrintZipName,
  NamingConfig,
} from '../utils/fileNaming';
import { assessCropQuality, ResolutionTarget } from '../utils/resolution';
import { resolvePrintCrop, SizeGuideConfig } from '../utils/sizeGuideGenerator';
import { ArtworkInfoCard } from './ArtworkInfoCard';
import { CropLightboxModal, CropPreviewSlide } from './CropLightboxModal';
import { CropperEditor } from './CropperEditor';
import { PrintExportModal } from './PrintExportModal';

interface PrintPackagerProps {
  artwork: UploadedArtwork;
  onArtworkLoad: (next: UploadedArtwork) => void;
  onArtworkClear: () => void;
  resolutionTarget: ResolutionTarget;
  namingConfig: NamingConfig;
  onNamingChange: (next: NamingConfig) => void;
  printState: SharedPrintState;
  onPrintStateChange: React.Dispatch<React.SetStateAction<SharedPrintState>>;
  sizeGuideConfig: SizeGuideConfig;
  onSizeGuideConfigChange: (next: SizeGuideConfig) => void;
  printPresets: PrintPreset[];
  targetDpi: number;
  defaultPrintFormat: 'jpeg' | 'png';
  defaultKeepUnder20MB: boolean;
  defaultAutoCompress1MB: boolean;
}

type ExportFormat = 'jpeg' | 'png';

interface ExportedFileSummary {
  presetId: PrintPreset['id'];
  label: string;
  filename: string;
  width: number;
  height: number;
  sizeBytes: number;
  underLimit: boolean;
}

interface RatioThumbProps {
  artwork: UploadedArtwork;
  cropX: number;
  cropY: number;
  cropW: number;
  cropH: number;
  aspectRatio: number;
  bgColor: string;
}

const RatioPreviewThumb: React.FC<RatioThumbProps> = memo(
  ({ artwork, cropX, cropY, cropW, cropH, aspectRatio, bgColor }) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const maxEdge = 120;
      const w = aspectRatio >= 1 ? maxEdge : Math.max(24, Math.round(maxEdge * aspectRatio));
      const h = aspectRatio >= 1 ? Math.max(24, Math.round(maxEdge / aspectRatio)) : maxEdge;

      // Draw from lightweight <=1600px proxy image directly into visible canvas
      const s = artwork.previewScale;
      const rendered = renderCropToCanvas(
        artwork.previewImage,
        {
          x: cropX * s,
          y: cropY * s,
          width: cropW * s,
          height: cropH * s,
        },
        w,
        h,
        bgColor
      );
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(rendered, 0, 0);
      }
    }, [artwork, cropX, cropY, cropW, cropH, aspectRatio, bgColor]);

    return (
      <canvas
        ref={canvasRef}
        className="max-h-14 max-w-14 rounded border border-zinc-200 shadow-2xs dark:border-zinc-700"
      />
    );
  }
);

export const PrintPackager: React.FC<PrintPackagerProps> = ({
  artwork,
  onArtworkLoad,
  onArtworkClear,
  resolutionTarget,
  namingConfig,
  onNamingChange,
  printState,
  onPrintStateChange,
  sizeGuideConfig,
  onSizeGuideConfigChange,
  printPresets,
  targetDpi,
  defaultPrintFormat,
  defaultKeepUnder20MB,
  defaultAutoCompress1MB,
}) => {
  const { orientation, cropSyncMode, bgColor } = printState;
  const effectivePresets = printPresets.length > 0 ? printPresets : PRINT_PRESETS;
  const ratioCount = effectivePresets.length;

  const [activePresetId, setActivePresetId] = useState<PrintPreset['id']>(
    () => effectivePresets[0].id
  );
  const [keepUnder20MB, setKeepUnder20MB] = useState(defaultKeepUnder20MB);
  const [exportFormat, setExportFormat] = useState<ExportFormat>(defaultPrintFormat);
  const [flattenTransparency, setFlattenTransparency] = useState(false);
  const [cropVersion, setCropVersion] = useState(0);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [lightboxPresetId, setLightboxPresetId] = useState<string | null>(null);

  const [isExporting, setIsExporting] = useState(false);
  const [exportingPresetId, setExportingPresetId] = useState<PrintPreset['id'] | null>(null);
  const [downloadedSizes, setDownloadedSizes] = useState<
    Partial<Record<PrintPreset['id'], number>>
  >({});
  const [progress, setProgress] = useState<{ current: number; total: number; label: string } | null>(
    null
  );
  const [lastExportSummary, setLastExportSummary] = useState<{
    mode: 'zip' | 'individual' | 'single';
    totalZipBytes?: number;
    folderName?: string;
    files: ExportedFileSummary[];
  } | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  // Sync defaults when updated in Settings modal
  useEffect(() => {
    setExportFormat(defaultPrintFormat);
  }, [defaultPrintFormat]);

  useEffect(() => {
    setKeepUnder20MB(defaultKeepUnder20MB);
  }, [defaultKeepUnder20MB]);

  // Keep activePresetId valid if the user disables that ratio in Settings
  useEffect(() => {
    if (!effectivePresets.some((p) => p.id === activePresetId)) {
      setActivePresetId(effectivePresets[0].id);
    }
  }, [effectivePresets, activePresetId]);

  // Reset local export UI & cropper key when a brand-new artwork is uploaded
  useEffect(() => {
    setLastExportSummary(null);
    setDownloadedSizes({});
    setExportError(null);
    setFlattenTransparency(false);
    setCropVersion((v) => v + 1);
  }, [artwork]);

  // Clear stale file-size badges when export settings change
  useEffect(() => {
    setDownloadedSizes({});
  }, [exportFormat, keepUnder20MB, flattenTransparency, bgColor, orientation, targetDpi]);

  const activePreset = useMemo(
    () => effectivePresets.find((p) => p.id === activePresetId) ?? effectivePresets[0],
    [effectivePresets, activePresetId]
  );

  const activeOriented = useMemo(
    () => getOrientedPrintPreset(activePreset, orientation),
    [activePreset, orientation]
  );

  // Resolve effective CropBox via single shared source of truth (matches Size Guide & exports)
  const getCropForPreset = useCallback(
    (preset: PrintPreset): CropBox => resolvePrintCrop(artwork, printState, preset),
    [artwork, printState]
  );

  const activeInitialCrop = useMemo(
    () => getCropForPreset(activePreset),
    // Only recalculate initialCrop fed to CropperEditor on preset/orientation/mode/reset switches
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activePreset.id, orientation, cropSyncMode, cropVersion, artwork]
  );

  const handleCropChange = useCallback(
    (crop: CropBox) => {
      const currentId = activePreset.id;
      onPrintStateChange((prev) => {
        const currentOrient = prev.orientation;
        const orientState = prev.byOrientation[currentOrient];
        const preset = PRINT_PRESETS.find((p) => p.id === currentId) ?? PRINT_PRESETS[0];
        const dims = getOrientedDimensions(preset, currentOrient);
        const maxFit = computeSyncedCropBox(artwork.width, artwork.height, dims.aspectRatio);
        const nextZoomFraction = Math.max(
          0.05,
          Math.min(1, crop.width / Math.max(1, maxFit.width))
        );

        if (prev.cropSyncMode === 'synced') {
          const nextFocal = extractFocalPoint(crop, artwork.width, artwork.height);
          return {
            ...prev,
            byOrientation: {
              ...prev.byOrientation,
              [currentOrient]: {
                focalPoint: nextFocal,
                cropZoomFraction: nextZoomFraction,
                customCrops: { ...orientState.customCrops, [currentId]: crop },
              },
            },
          };
        }

        return {
          ...prev,
          byOrientation: {
            ...prev.byOrientation,
            [currentOrient]: {
              ...orientState,
              customCrops: { ...orientState.customCrops, [currentId]: crop },
            },
          },
        };
      });
    },
    [onPrintStateChange, artwork.width, artwork.height, activePreset.id]
  );

  const handleOrientationChange = (next: Orientation) => {
    if (next === orientation) return;
    onPrintStateChange((prev) => ({
      ...prev,
      orientation: next,
    }));
    setCropVersion((v) => v + 1);
  };

  const handleSyncModeChange = (mode: CropSyncMode) => {
    if (mode === cropSyncMode) return;
    onPrintStateChange((prev) => {
      if (mode === 'per-ratio') {
        const currentOrient = prev.orientation;
        const orientState = prev.byOrientation[currentOrient];
        const seeded: Partial<Record<PrintPreset['id'], CropBox>> = {};
        for (const preset of PRINT_PRESETS) {
          const dims = getOrientedDimensions(preset, currentOrient);
          seeded[preset.id] = computeSyncedCropBox(
            artwork.width,
            artwork.height,
            dims.aspectRatio,
            orientState.focalPoint,
            orientState.cropZoomFraction
          );
        }
        return {
          ...prev,
          cropSyncMode: mode,
          byOrientation: {
            ...prev.byOrientation,
            [currentOrient]: {
              ...orientState,
              customCrops: seeded,
            },
          },
        };
      }
      return { ...prev, cropSyncMode: mode };
    });
    setCropVersion((v) => v + 1);
  };

  const setBgColor = (hex: string) => {
    onPrintStateChange((prev) => ({ ...prev, bgColor: hex }));
  };

  const buildFilename = (preset: PrintPreset, index?: number): string => {
    const ext = exportFormat === 'png' ? 'png' : 'jpg';
    const resolvedIndex =
      index !== undefined
        ? index
        : Math.max(
            0,
            effectivePresets.findIndex((p) => p.id === preset.id)
          );
    return formatPrintFilename(namingConfig, preset, orientation, ext, resolvedIndex);
  };

  const renderPresetBlob = async (
    preset: PrintPreset,
    index?: number
  ): Promise<{ blob: Blob; filename: string; width: number; height: number }> => {
    const dims = getOrientedDimensions(preset, orientation);
    const crop = getCropForPreset(preset);
    const effectiveBgColor =
      artwork.hasAlphaChannel && !flattenTransparency ? null : bgColor;
    const blob = await exportUnderSizeLimit(artwork.image, crop, dims.width, dims.height, {
      dpi: preset.dpi,
      maxSizeMB: ETSY_DIGITAL_MAX_MB,
      bgColor: effectiveBgColor,
      enforceLimit: exportFormat === 'jpeg' && keepUnder20MB,
      format: exportFormat,
    });
    return {
      blob,
      filename: buildFilename(preset, index),
      width: dims.width,
      height: dims.height,
    };
  };

  const handleDownloadSingle = async (preset: PrintPreset) => {
    if (isExporting) return;
    setExportError(null);

    const suggestedName = buildFilename(preset);
    const mimeType = exportFormat === 'png' ? 'image/png' : 'image/jpeg';
    const saveTarget = await pickSaveFileTarget(suggestedName, mimeType);
    if (saveTarget === 'cancelled') return;

    setIsExporting(true);
    setExportingPresetId(preset.id);
    const oriented = getOrientedPrintPreset(preset, orientation);
    setProgress({
      current: 1,
      total: 1,
      label: `Rendering ${oriented.label} (${oriented.width}×${oriented.height} @ ${targetDpi} DPI)...`,
    });

    try {
      // Yield to paint progress UI before heavy 7200x10800 canvas work
      await new Promise((r) => setTimeout(r, 30));
      const { blob, width, height } = await renderPresetBlob(preset);
      await writeToSaveFileTarget(saveTarget, blob);
      setDownloadedSizes((prev) => ({ ...prev, [preset.id]: blob.size }));
      setLastExportSummary({
        mode: 'single',
        files: [
          {
            presetId: preset.id,
            label: oriented.label,
            filename: saveTarget.filename,
            width,
            height,
            sizeBytes: blob.size,
            underLimit: blob.size <= ETSY_DIGITAL_MAX_MB * 1024 * 1024,
          },
        ],
      });
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setIsExporting(false);
      setExportingPresetId(null);
      setProgress(null);
    }
  };

  const handleDownloadZip = async () => {
    if (isExporting) return;
    setExportError(null);

    const zipFilename = formatPrintZipName(namingConfig, orientation, targetDpi);
    const saveTarget = await pickSaveFileTarget(zipFilename, 'application/zip');
    if (saveTarget === 'cancelled') return;

    setIsExporting(true);

    try {
      const zip = new JSZip();
      const summaries: ExportedFileSummary[] = [];

      for (let i = 0; i < effectivePresets.length; i++) {
        const preset = effectivePresets[i];
        const oriented = getOrientedPrintPreset(preset, orientation);
        setProgress({
          current: i + 1,
          total: effectivePresets.length + 1,
          label: `Rendering ${oriented.label} (${oriented.width.toLocaleString()}×${oriented.height.toLocaleString()} @ ${targetDpi} DPI)...`,
        });
        await new Promise((r) => setTimeout(r, 30));

        const { blob, filename, width, height } = await renderPresetBlob(preset, i);
        zip.file(filename, blob, { compression: 'STORE' });
        summaries.push({
          presetId: preset.id,
          label: oriented.label,
          filename,
          width,
          height,
          sizeBytes: blob.size,
          underLimit: blob.size <= ETSY_DIGITAL_MAX_MB * 1024 * 1024,
        });
      }

      setProgress({
        current: effectivePresets.length + 1,
        total: effectivePresets.length + 1,
        label: `Packaging ${targetDpi} DPI ZIP archive...`,
      });
      await new Promise((r) => setTimeout(r, 30));

      const zipBlob = await zip.generateAsync({
        type: 'blob',
        compression: 'STORE',
      });

      await writeToSaveFileTarget(saveTarget, zipBlob);

      setLastExportSummary({
        mode: 'zip',
        totalZipBytes: zipBlob.size,
        files: summaries,
      });
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'Failed to package ZIP archive. Try individual downloads.'
      );
    } finally {
      setIsExporting(false);
      setProgress(null);
    }
  };

  const handleDownloadIndividual = async () => {
    if (isExporting) return;
    setExportError(null);

    const dirTarget = await pickSaveDirectoryTarget();
    if (dirTarget === 'cancelled') return;

    setIsExporting(true);

    try {
      const summaries: ExportedFileSummary[] = [];

      for (let i = 0; i < effectivePresets.length; i++) {
        const preset = effectivePresets[i];
        setExportingPresetId(preset.id);
        const oriented = getOrientedPrintPreset(preset, orientation);
        setProgress({
          current: i + 1,
          total: effectivePresets.length,
          label: `Exporting ${i + 1}/${effectivePresets.length}: ${oriented.label} (${oriented.width.toLocaleString()}×${oriented.height.toLocaleString()})...`,
        });
        await new Promise((r) => setTimeout(r, 30));

        const { blob, filename, width, height } = await renderPresetBlob(preset, i);
        await writeFileToDirectoryTarget(dirTarget, filename, blob);
        setDownloadedSizes((prev) => ({ ...prev, [preset.id]: blob.size }));
        summaries.push({
          presetId: preset.id,
          label: oriented.label,
          filename,
          width,
          height,
          sizeBytes: blob.size,
          underLimit: blob.size <= ETSY_DIGITAL_MAX_MB * 1024 * 1024,
        });

        // Short stagger only when falling back to sequential browser downloads
        if (dirTarget.kind === 'fallback' && i < effectivePresets.length - 1) {
          await new Promise((r) => setTimeout(r, 260));
        }
      }

      setLastExportSummary({
        mode: 'individual',
        folderName: dirTarget.kind === 'handle' ? dirTarget.folderName : undefined,
        files: summaries,
      });
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Failed exporting individual files.');
    } finally {
      setIsExporting(false);
      setExportingPresetId(null);
      setProgress(null);
    }
  };

  const lowResRatios = useMemo(() => {
    return effectivePresets
      .map((preset) => {
        const oriented = getOrientedPrintPreset(preset, orientation);
        const crop = getCropForPreset(preset);
        const quality = assessCropQuality(
          crop.width,
          crop.height,
          oriented.width,
          oriented.height,
          targetDpi,
          true
        );
        return { preset, oriented, quality };
      })
      .filter((item) => item.quality.severity === 'critical');
  }, [effectivePresets, orientation, getCropForPreset, targetDpi]);

  const previewSlides = useMemo<CropPreviewSlide[]>(() => {
    const ext = exportFormat === 'png' ? 'png' : 'jpg';
    return effectivePresets.map((preset, index) => {
      const oriented = getOrientedPrintPreset(preset, orientation);
      const crop = getCropForPreset(preset);
      const quality = assessCropQuality(
        crop.width,
        crop.height,
        oriented.width,
        oriented.height,
        targetDpi,
        true
      );
      return {
        id: preset.id,
        shortLabel: oriented.shortLabel,
        label: oriented.label,
        filename: formatPrintFilename(namingConfig, preset, orientation, ext, index),
        subtitle: oriented.sizesSummary,
        targetWidth: oriented.width,
        targetHeight: oriented.height,
        dpi: targetDpi,
        crop,
        bgColor,
        qualityLabel: quality.label,
        qualitySeverity: quality.severity,
      };
    });
  }, [effectivePresets, orientation, namingConfig, exportFormat, getCropForPreset, targetDpi, bgColor]);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left Column: Interactive Cropper & All-5-Ratios Live Preview */}
      <div className="space-y-4 lg:col-span-8">
        {/* Top Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900">
          {/* Orientation Switcher */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Orientation</span>
            <div className="inline-flex rounded-lg border border-zinc-200 bg-zinc-100 p-0.5 dark:border-zinc-700 dark:bg-zinc-950">
              <button
                type="button"
                onClick={() => handleOrientationChange('portrait')}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  orientation === 'portrait'
                    ? 'bg-white text-zinc-900 shadow-2xs dark:bg-zinc-800 dark:text-white'
                    : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                }`}
              >
                <RectangleVertical className="h-3.5 w-3.5" />
                Portrait
              </button>
              <button
                type="button"
                onClick={() => handleOrientationChange('landscape')}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  orientation === 'landscape'
                    ? 'bg-white text-zinc-900 shadow-2xs dark:bg-zinc-800 dark:text-white'
                    : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                }`}
              >
                <RectangleHorizontal className="h-3.5 w-3.5" />
                Landscape
              </button>
            </div>
          </div>

          {/* Synced vs Per-Ratio Crop Mode */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Focal Crop</span>
            <div className="inline-flex rounded-lg border border-zinc-200 bg-zinc-100 p-0.5 dark:border-zinc-700 dark:bg-zinc-950">
              <button
                type="button"
                onClick={() => handleSyncModeChange('synced')}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  cropSyncMode === 'synced'
                    ? 'bg-white text-zinc-900 shadow-2xs dark:bg-zinc-800 dark:text-white'
                    : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                }`}
              >
                <Link2 className="h-3.5 w-3.5" />
                Synced Center
              </button>
              <button
                type="button"
                onClick={() => handleSyncModeChange('per-ratio')}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  cropSyncMode === 'per-ratio'
                    ? 'bg-white text-zinc-900 shadow-2xs dark:bg-zinc-800 dark:text-white'
                    : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                }`}
              >
                <Sliders className="h-3.5 w-3.5" />
                Per-Ratio
              </button>
            </div>
          </div>
        </div>

        {/* Active Ratio Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center rounded-md bg-orange-500/15 px-2 py-0.5 text-xs font-semibold text-orange-600 dark:text-orange-400">
              Editing {activeOriented.label}
            </span>
            <span className="text-xs text-zinc-600 dark:text-zinc-400">
              {activeOriented.width.toLocaleString()} × {activeOriented.height.toLocaleString()} px @{' '}
              {targetDpi} DPI • {activeOriented.sizesSummary}
            </span>
          </div>
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            {cropSyncMode === 'synced'
              ? `Focal point syncs automatically across ${ratioCount === 1 ? 'this ratio' : `all ${ratioCount} ratios`}`
              : 'Each ratio saves its own custom crop box'}
          </span>
        </div>

        {/* Cropper Stage */}
        <CropperEditor
          imageUrl={artwork.previewUrl}
          coordScale={1 / artwork.previewScale}
          aspectRatio={activeOriented.aspectRatio}
          presetKey={`${activePreset.id}-${orientation}-${cropSyncMode}-${cropVersion}`}
          initialCrop={activeInitialCrop}
          viewMode={1}
          bgColor={bgColor}
          onCropChange={handleCropChange}
        />

        {/* Enabled Ratios Live Preview Grid */}
        <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              <Layers className="h-3.5 w-3.5 text-orange-500" />
              {ratioCount === PRINT_PRESETS.length
                ? `All ${PRINT_PRESETS.length} Standard Etsy Print Ratios`
                : `${ratioCount} Active Etsy Print ${ratioCount === 1 ? 'Ratio' : 'Ratios'}`}{' '}
              (Click to Inspect / Adjust)
            </h3>
            <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
              True {targetDpi} DPI Output
            </span>
          </div>

          <div
            className={`grid grid-cols-2 gap-2.5 ${
              ratioCount <= 2
                ? 'sm:grid-cols-2'
                : ratioCount === 3
                  ? 'sm:grid-cols-3'
                  : ratioCount === 5
                    ? 'sm:grid-cols-5'
                    : 'sm:grid-cols-4'
            }`}
          >
            {effectivePresets.map((preset) => {
              const oriented = getOrientedPrintPreset(preset, orientation);
              const crop = getCropForPreset(preset);
              const isActive = preset.id === activePreset.id;
              const quality = assessCropQuality(
                crop.width,
                crop.height,
                oriented.width,
                oriented.height,
                targetDpi,
                true
              );

              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setActivePresetId(preset.id)}
                  className={`group flex flex-col items-center rounded-xl border p-2.5 text-center transition ${
                    isActive
                      ? 'border-orange-500 bg-orange-50/70 ring-1 ring-orange-500/40 dark:bg-orange-500/10'
                      : 'border-zinc-200 bg-zinc-50/70 hover:border-zinc-300 hover:bg-zinc-100/70 dark:border-zinc-800 dark:bg-zinc-950/60 dark:hover:border-zinc-700'
                  }`}
                >
                  <div className="flex h-16 items-center justify-center">
                    <RatioPreviewThumb
                      artwork={artwork}
                      cropX={Math.round(crop.x)}
                      cropY={Math.round(crop.y)}
                      cropW={Math.round(crop.width)}
                      cropH={Math.round(crop.height)}
                      aspectRatio={oriented.aspectRatio}
                      bgColor={bgColor}
                    />
                  </div>
                  <span className="mt-2 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    {oriented.shortLabel}
                  </span>
                  <span className="text-[10px] text-zinc-500 dark:text-zinc-400">
                    {oriented.width}×{oriented.height}
                  </span>
                  <span
                    className={`mt-1 inline-flex rounded px-1.5 py-0.5 text-[10px] font-medium ${
                      quality.severity === 'critical'
                        ? 'bg-red-500/15 text-red-700 dark:text-red-400'
                        : quality.severity === 'warning'
                          ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                          : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    {quality.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right Column: Master Image Info & Metadata (Top) + Export Card (Lower) */}
      <div className="flex flex-col gap-4 lg:col-span-4">
        <ArtworkInfoCard
          artwork={artwork}
          onArtworkLoad={onArtworkLoad}
          onArtworkClear={onArtworkClear}
          resolutionTarget={resolutionTarget}
        />

        <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-xs lg:mt-auto dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
            {targetDpi} DPI Print Package
          </h2>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Inspect your cropped ratios and open Export when ready to configure file naming, format,
            and downloads.
          </p>

          {/* Low-Resolution Export Quality Warning */}
          {lowResRatios.length > 0 && (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-900 dark:border-red-500/40 dark:bg-red-950/40 dark:text-red-200"
            >
              <div className="flex items-start gap-2">
                <AlertOctagon className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
                <div>
                  <p className="font-semibold">
                    {lowResRatios.length === ratioCount
                      ? `All ${ratioCount} print ${ratioCount === 1 ? 'ratio requires' : 'ratios require'} heavy upscaling (>2×)`
                      : `${lowResRatios.length} of ${ratioCount} print ratios require heavy upscaling (>2×)`}
                  </p>
                  <p className="mt-0.5 text-[11px] opacity-90">
                    Affected: {lowResRatios.map((r) => r.oriented.shortLabel).join(', ')}. Effective
                    print sharpness drops below {Math.round(targetDpi / 2)} DPI and may look blurry
                    when printed large.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Primary Actions */}
          <div className="mt-5 space-y-2.5">
            <button
              type="button"
              onClick={() => setLightboxPresetId(activePreset.id)}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-300 bg-white px-4 py-2 text-xs font-semibold text-zinc-800 transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
            >
              <Eye className="h-3.5 w-3.5 text-orange-500" />
              Proof View (Inspect Cropped Prints)
            </button>

            <button
              type="button"
              onClick={() => setIsExportModalOpen(true)}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-orange-500"
            >
              <Download className="h-4 w-4" />
              Export Print Package
            </button>
          </div>

          {lastExportSummary && (
            <div className="mt-4 flex items-center justify-between gap-2 rounded-lg border border-emerald-500/30 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300">
              <div className="flex items-center gap-1.5 font-semibold">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {lastExportSummary.mode === 'zip'
                    ? `Last ZIP Ready (${formatBytes(lastExportSummary.totalZipBytes ?? 0)})`
                    : `Exported ${lastExportSummary.files.length} file${lastExportSummary.files.length > 1 ? 's' : ''} @ ${targetDpi} DPI`}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Tabbed Print Package Export Modal */}
      <PrintExportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        suspendEscape={lightboxPresetId !== null}
        artwork={artwork}
        printState={printState}
        onOrientationChange={handleOrientationChange}
        sizeGuideConfig={sizeGuideConfig}
        onSizeGuideConfigChange={onSizeGuideConfigChange}
        defaultAutoCompress1MB={defaultAutoCompress1MB}
        ratioCount={ratioCount}
        orientation={orientation}
        targetDpi={targetDpi}
        namingConfig={namingConfig}
        onNamingChange={onNamingChange}
        activePresetId={activePreset.id}
        printPresets={effectivePresets}
        onOpenCropPreview={(id) => setLightboxPresetId(id ?? activePreset.id)}
        exportFormat={exportFormat}
        onExportFormatChange={setExportFormat}
        keepUnder20MB={keepUnder20MB}
        onKeepUnder20MBChange={setKeepUnder20MB}
        hasAlphaChannel={artwork.hasAlphaChannel}
        flattenTransparency={flattenTransparency}
        onFlattenTransparencyChange={setFlattenTransparency}
        bgColor={bgColor}
        onBgColorChange={setBgColor}
        lowResShortLabels={lowResRatios.map((r) => r.oriented.shortLabel)}
        isExporting={isExporting}
        exportingPresetId={exportingPresetId}
        downloadedSizes={downloadedSizes}
        progress={progress}
        exportError={exportError}
        lastExportSummary={lastExportSummary}
        onDownloadZip={handleDownloadZip}
        onDownloadIndividual={handleDownloadIndividual}
        onDownloadSingle={handleDownloadSingle}
      />

      {/* Magnified Full-Screen Crop Proof View Modal */}
      <CropLightboxModal
        isOpen={lightboxPresetId !== null}
        onClose={() => setLightboxPresetId(null)}
        artwork={artwork}
        slides={previewSlides}
        initialSlideId={lightboxPresetId ?? activePreset.id}
        isExporting={isExporting}
        onDownloadSlide={(slideId) => {
          const targetPreset = effectivePresets.find((p) => p.id === slideId);
          if (targetPreset) return handleDownloadSingle(targetPreset);
        }}
      />
    </div>
  );
};
