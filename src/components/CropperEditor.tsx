import React, { memo, useEffect, useRef, useState } from 'react';
import Cropper from 'cropperjs';
import 'cropperjs/dist/cropper.css';
import { Crop, Maximize2, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { CropBox } from '../utils/exportImage';

interface CropperEditorProps {
  imageUrl: string;
  /**
   * Multiplier to convert from preview image pixel space (used by Cropper.js)
   * back into full-resolution source pixel space: `fullWidth / previewWidth`.
   */
  coordScale?: number;
  aspectRatio: number;
  presetKey: string;
  initialCrop?: CropBox | null;
  viewMode?: 0 | 1 | 2 | 3;
  bgColor?: string;
  onCropChange: (crop: CropBox) => void;
  stageHeightClass?: string;
}

const MAX_ZOOM_PERCENT = 400;

const CropperEditorInner: React.FC<CropperEditorProps> = ({
  imageUrl,
  coordScale = 1,
  aspectRatio,
  presetKey,
  initialCrop,
  viewMode = 1,
  bgColor = '#FFFFFF',
  onCropChange,
  stageHeightClass = 'h-[400px] sm:h-[460px]',
}) => {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const cropperRef = useRef<Cropper | null>(null);
  const onCropChangeRef = useRef(onCropChange);
  const initialCropRef = useRef(initialCrop);
  const aspectRatioRef = useRef(aspectRatio);
  const coordScaleRef = useRef(coordScale);
  const baseRatioRef = useRef<number | null>(null);
  const isApplyingExternalRef = useRef(false);
  const rafIdRef = useRef<number | null>(null);
  const lastEmittedRef = useRef<CropBox | null>(null);

  const minZoomPercent = viewMode === 0 ? 25 : 100;
  const [zoomPercent, setZoomPercent] = useState(100);
  const [cropPixels, setCropPixels] = useState<{ width: number; height: number } | null>(null);

  onCropChangeRef.current = onCropChange;
  initialCropRef.current = initialCrop;
  aspectRatioRef.current = aspectRatio;
  coordScaleRef.current = coordScale;

  const toPreviewData = (crop: CropBox): CropBox => {
    const s = coordScaleRef.current || 1;
    return {
      x: crop.x / s,
      y: crop.y / s,
      width: crop.width / s,
      height: crop.height / s,
    };
  };

  const syncZoomReadout = (instance: Cropper) => {
    const imgData = instance.getImageData();
    if (!imgData.naturalWidth || !imgData.width) return;
    const currentRatio = imgData.width / imgData.naturalWidth;
    if (!baseRatioRef.current || baseRatioRef.current <= 0) {
      baseRatioRef.current = currentRatio;
    }
    const pct = Math.max(
      minZoomPercent,
      Math.min(MAX_ZOOM_PERCENT, Math.round((currentRatio / baseRatioRef.current) * 100))
    );
    setZoomPercent((prev) => (prev === pct ? prev : pct));
  };

  const emitCrop = (instance: Cropper, force = false) => {
    syncZoomReadout(instance);
    if (isApplyingExternalRef.current) return;
    const data = instance.getData(false);
    if (data.width <= 0 || data.height <= 0) return;

    const s = coordScaleRef.current || 1;
    const next: CropBox = {
      x: data.x * s,
      y: data.y * s,
      width: data.width * s,
      height: data.height * s,
    };

    const roundedW = Math.max(1, Math.round(next.width));
    const roundedH = Math.max(1, Math.round(next.height));
    setCropPixels((prev) =>
      prev && prev.width === roundedW && prev.height === roundedH
        ? prev
        : { width: roundedW, height: roundedH }
    );

    const prev = lastEmittedRef.current;
    if (
      !force &&
      prev &&
      Math.abs(prev.x - next.x) < 1 &&
      Math.abs(prev.y - next.y) < 1 &&
      Math.abs(prev.width - next.width) < 1 &&
      Math.abs(prev.height - next.height) < 1
    ) {
      return;
    }

    lastEmittedRef.current = next;
    onCropChangeRef.current(next);
  };

  // Initialize / destroy Cropper when imageUrl or viewMode changes
  useEffect(() => {
    const imgEl = imgRef.current;
    if (!imgEl) return;
    lastEmittedRef.current = null;
    baseRatioRef.current = null;
    setZoomPercent(100);

    const cropper = new Cropper(imgEl, {
      aspectRatio: aspectRatioRef.current,
      viewMode,
      dragMode: 'move',
      autoCropArea: 0.92,
      restore: false,
      guides: true,
      center: true,
      highlight: false,
      cropBoxMovable: true,
      cropBoxResizable: true,
      toggleDragModeOnDblclick: false,
      background: false,
      responsive: true,
      ready() {
        const imgData = cropper.getImageData();
        if (imgData.naturalWidth > 0 && imgData.width > 0) {
          baseRatioRef.current = imgData.width / imgData.naturalWidth;
        }
        const saved = initialCropRef.current;
        if (saved && saved.width > 0 && saved.height > 0) {
          isApplyingExternalRef.current = true;
          cropper.setData(toPreviewData(saved));
          isApplyingExternalRef.current = false;
        }
        emitCrop(cropper, true);
      },
      zoom(e) {
        const base = baseRatioRef.current;
        if (!base || base <= 0) return;
        const nextPct = (e.detail.ratio / base) * 100;
        if (nextPct > MAX_ZOOM_PERCENT) {
          e.preventDefault();
          cropper.zoomTo(base * (MAX_ZOOM_PERCENT / 100));
        } else if (nextPct < minZoomPercent && e.detail.ratio < e.detail.oldRatio) {
          e.preventDefault();
          cropper.zoomTo(base * (minZoomPercent / 100));
        }
      },
      crop() {
        if (isApplyingExternalRef.current) return;
        if (rafIdRef.current !== null) return;
        rafIdRef.current = window.requestAnimationFrame(() => {
          rafIdRef.current = null;
          if (cropperRef.current) {
            emitCrop(cropperRef.current);
          }
        });
      },
      cropend() {
        if (cropperRef.current) {
          emitCrop(cropperRef.current, true);
        }
      },
    });

    cropperRef.current = cropper;

    return () => {
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      cropper.destroy();
      cropperRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imageUrl, viewMode]);

  // Smoothly update aspect ratio and saved crop box when switching presets or orientation
  useEffect(() => {
    const cropper = cropperRef.current;
    if (!cropper) return;

    isApplyingExternalRef.current = true;
    cropper.setAspectRatio(aspectRatio);

    const saved = initialCropRef.current;
    if (saved && saved.width > 0 && saved.height > 0) {
      cropper.setData(toPreviewData(saved));
    }

    isApplyingExternalRef.current = false;
    emitCrop(cropper, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [presetKey, aspectRatio]);

  const applyZoomPercent = (targetPercent: number) => {
    const cropper = cropperRef.current;
    const base = baseRatioRef.current;
    if (!cropper || !base || base <= 0) return;
    const clamped = Math.max(minZoomPercent, Math.min(MAX_ZOOM_PERCENT, Math.round(targetPercent)));
    cropper.zoomTo(base * (clamped / 100));
    syncZoomReadout(cropper);
  };

  const handleZoomIn = () => applyZoomPercent(zoomPercent + 15);
  const handleZoomOut = () => applyZoomPercent(zoomPercent - 15);

  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    applyZoomPercent(Number(e.target.value));
  };

  const handleFitCenter = () => {
    const cropper = cropperRef.current;
    if (!cropper) return;
    cropper.reset();
    const imgData = cropper.getImageData();
    const natW = imgData.naturalWidth;
    const natH = imgData.naturalHeight;
    if (!natW || !natH) return;

    baseRatioRef.current = imgData.width / natW;

    const imgAspect = natW / natH;
    let w: number;
    let h: number;
    if (imgAspect > aspectRatio) {
      h = natH;
      w = h * aspectRatio;
    } else {
      w = natW;
      h = w / aspectRatio;
    }
    cropper.setData({
      x: (natW - w) / 2,
      y: (natH - h) / 2,
      width: w,
      height: h,
    });
    emitCrop(cropper, true);
  };

  const handleReset = () => {
    const cropper = cropperRef.current;
    if (!cropper) return;
    cropper.reset();
    const imgData = cropper.getImageData();
    if (imgData.naturalWidth > 0 && imgData.width > 0) {
      baseRatioRef.current = imgData.width / imgData.naturalWidth;
    }
    emitCrop(cropper, true);
  };

  return (
    <div className="overflow-hidden rounded-xl border border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950">
      {/* Cropper Stage */}
      <div
        className={`relative w-full overflow-hidden ${stageHeightClass}`}
        style={{ backgroundColor: bgColor }}
      >
        <img
          ref={imgRef}
          src={imageUrl}
          alt="Artwork crop stage"
          className="block max-h-full max-w-full opacity-0"
        />
      </div>

      {/* Studio Zoom Slider, Pixel Readout & Stage Controls */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-zinc-200 bg-white px-3.5 py-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-900">
        {/* Zoom Slider + Percentage Readout */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleZoomOut}
            disabled={zoomPercent <= minZoomPercent}
            title="Zoom out"
            aria-label="Zoom out"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-zinc-200 text-zinc-700 transition hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>

          <input
            type="range"
            min={minZoomPercent}
            max={MAX_ZOOM_PERCENT}
            step={1}
            value={zoomPercent}
            onChange={handleSliderChange}
            aria-label="Image zoom level"
            className="studio-zoom-slider w-28 cursor-pointer sm:w-36"
          />

          <button
            type="button"
            onClick={handleZoomIn}
            disabled={zoomPercent >= MAX_ZOOM_PERCENT}
            title="Zoom in"
            aria-label="Zoom in"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-zinc-200 text-zinc-700 transition hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => applyZoomPercent(100)}
            title="Click to reset zoom to 100%"
            className="min-w-[3.25rem] rounded-md bg-zinc-100 px-2 py-1 text-center font-mono text-[11px] font-semibold tabular-nums text-zinc-800 transition hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
          >
            {zoomPercent}%
          </button>
        </div>

        {/* Pixel Dimension Readout + Frame Actions */}
        <div className="flex flex-wrap items-center gap-2">
          {cropPixels && (
            <span
              title="Active cropped region in original source pixels"
              className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-zinc-50 px-2 py-1 font-mono text-[11px] font-medium tabular-nums text-zinc-700 dark:border-zinc-700/80 dark:bg-zinc-950 dark:text-zinc-300"
            >
              <Crop className="h-3 w-3 text-orange-500" />
              {cropPixels.width.toLocaleString()} × {cropPixels.height.toLocaleString()} px
            </span>
          )}

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleFitCenter}
              title="Maximize and center crop"
              className="inline-flex items-center gap-1 rounded-md border border-zinc-200 px-2 py-1 font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              Max Center
            </button>
            <button
              type="button"
              onClick={handleReset}
              title="Reset crop and zoom"
              className="inline-flex items-center gap-1 rounded-md border border-zinc-200 px-2 py-1 font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const CropperEditor = memo(CropperEditorInner);
