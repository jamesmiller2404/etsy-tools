import React, { memo, useEffect, useRef, useState } from 'react';
import Cropper from 'cropperjs';
import 'cropperjs/dist/cropper.css';
import { Crop, Magnet, Maximize2, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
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

interface ScreenBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface SnapGuides {
  left?: number;
  right?: number;
  top?: number;
  bottom?: number;
}

const MAX_ZOOM_PERCENT = 400;
const SNAP_THRESHOLD_PX = 12;
const RESIZE_ACTIONS = new Set(['e', 'w', 'n', 's', 'ne', 'nw', 'se', 'sw']);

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
  const viewModeRef = useRef(viewMode);
  const baseRatioRef = useRef<number | null>(null);
  const isApplyingExternalRef = useRef(false);
  const isSnappingRef = useRef(false);
  const isReadyRef = useRef(false);
  const rafIdRef = useRef<number | null>(null);
  const lastEmittedRef = useRef<CropBox | null>(null);

  // Magnetic snapping state & virtual unsnapped tracking (prevents edge stickiness)
  const [snapEnabled, setSnapEnabled] = useState(true);
  const snapEnabledRef = useRef(snapEnabled);
  snapEnabledRef.current = snapEnabled;

  const activeActionRef = useRef<string | null>(null);
  const virtualBoxRef = useRef<ScreenBox | null>(null);
  const lastObservedBoxRef = useRef<ScreenBox | null>(null);
  const [snapGuides, setSnapGuides] = useState<SnapGuides>({});

  const minZoomPercent = viewMode === 0 ? 25 : 100;
  const [zoomPercent, setZoomPercent] = useState(100);
  const [cropPixels, setCropPixels] = useState<{ width: number; height: number } | null>(null);

  onCropChangeRef.current = onCropChange;
  initialCropRef.current = initialCrop;
  aspectRatioRef.current = aspectRatio;
  coordScaleRef.current = coordScale;
  viewModeRef.current = viewMode;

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

  /**
   * Computes magnetic edge snap against the 4 rendered image edges in screen pixels
   * for both moving (`all`) and aspect-locked resizing (`e|w|n|s|ne|nw|se|sw`).
   */
  const applyMagneticSnap = (instance: Cropper) => {
    if (!snapEnabledRef.current || isApplyingExternalRef.current || isSnappingRef.current) return;
    const action = activeActionRef.current;
    if (!action || (action !== 'all' && !RESIZE_ACTIONS.has(action))) return;

    const currentBox = instance.getCropBoxData();
    const prevObserved = lastObservedBoxRef.current;
    const vBox = virtualBoxRef.current;
    if (!prevObserved || !vBox) return;

    // Accumulate raw user pointer delta onto the virtual unsnapped box
    vBox.left += currentBox.left - prevObserved.left;
    vBox.top += currentBox.top - prevObserved.top;
    vBox.width += currentBox.width - prevObserved.width;
    vBox.height += currentBox.height - prevObserved.height;

    const canvasData = instance.getCanvasData();
    const imgLeft = canvasData.left;
    const imgTop = canvasData.top;
    const imgRight = canvasData.left + canvasData.width;
    const imgBottom = canvasData.top + canvasData.height;

    let target: ScreenBox = {
      left: vBox.left,
      top: vBox.top,
      width: vBox.width,
      height: vBox.height,
    };
    let didSnap = false;

    if (action === 'all') {
      // Moving the crop rectangle: snap any of the 4 edges independently
      if (Math.abs(target.left - imgLeft) <= SNAP_THRESHOLD_PX) {
        target.left = imgLeft;
        didSnap = true;
      } else if (Math.abs(target.left + target.width - imgRight) <= SNAP_THRESHOLD_PX) {
        target.left = imgRight - target.width;
        didSnap = true;
      }

      if (Math.abs(target.top - imgTop) <= SNAP_THRESHOLD_PX) {
        target.top = imgTop;
        didSnap = true;
      } else if (Math.abs(target.top + target.height - imgBottom) <= SNAP_THRESHOLD_PX) {
        target.top = imgBottom - target.height;
        didSnap = true;
      }
    } else if (RESIZE_ACTIONS.has(action)) {
      // Resizing the crop rectangle while preserving locked aspect ratio
      const ar = aspectRatioRef.current;
      const vRight = vBox.left + vBox.width;
      const vBottom = vBox.top + vBox.height;

      type Candidate = { box: ScreenBox; dist: number };
      const candidates: Candidate[] = [];

      const isValidInBounds = (b: ScreenBox): boolean => {
        if (b.width < 12 || b.height < 12) return false;
        if (viewModeRef.current === 0) return true;
        const eps = 1.5;
        return (
          b.left >= imgLeft - eps &&
          b.top >= imgTop - eps &&
          b.left + b.width <= imgRight + eps &&
          b.top + b.height <= imgBottom + eps
        );
      };

      if (action.includes('e')) {
        const dist = Math.abs(vRight - imgRight);
        if (dist <= SNAP_THRESHOLD_PX) {
          const w = imgRight - vBox.left;
          const h = w / ar;
          const top = action.includes('n')
            ? vBottom - h
            : action.includes('s')
              ? vBox.top
              : vBox.top + (vBox.height - h) / 2;
          const box = { left: vBox.left, top, width: w, height: h };
          if (isValidInBounds(box)) candidates.push({ box, dist });
        }
      }

      if (action.includes('w')) {
        const dist = Math.abs(vBox.left - imgLeft);
        if (dist <= SNAP_THRESHOLD_PX) {
          const w = vRight - imgLeft;
          const h = w / ar;
          const top = action.includes('n')
            ? vBottom - h
            : action.includes('s')
              ? vBox.top
              : vBox.top + (vBox.height - h) / 2;
          const box = { left: imgLeft, top, width: w, height: h };
          if (isValidInBounds(box)) candidates.push({ box, dist });
        }
      }

      if (action.includes('s')) {
        const dist = Math.abs(vBottom - imgBottom);
        if (dist <= SNAP_THRESHOLD_PX) {
          const h = imgBottom - vBox.top;
          const w = h * ar;
          const left = action.includes('w')
            ? vRight - w
            : action.includes('e')
              ? vBox.left
              : vBox.left + (vBox.width - w) / 2;
          const box = { left, top: vBox.top, width: w, height: h };
          if (isValidInBounds(box)) candidates.push({ box, dist });
        }
      }

      if (action.includes('n')) {
        const dist = Math.abs(vBox.top - imgTop);
        if (dist <= SNAP_THRESHOLD_PX) {
          const h = vBottom - imgTop;
          const w = h * ar;
          const left = action.includes('w')
            ? vRight - w
            : action.includes('e')
              ? vBox.left
              : vBox.left + (vBox.width - w) / 2;
          const box = { left, top: imgTop, width: w, height: h };
          if (isValidInBounds(box)) candidates.push({ box, dist });
        }
      }

      if (candidates.length > 0) {
        candidates.sort((a, b) => a.dist - b.dist);
        target = candidates[0].box;
        didSnap = true;
      }
    }

    // Apply snapped (or released virtual) coordinates if different from Cropper's current box
    const needsUpdate =
      Math.abs(target.left - currentBox.left) > 0.25 ||
      Math.abs(target.top - currentBox.top) > 0.25 ||
      Math.abs(target.width - currentBox.width) > 0.25 ||
      Math.abs(target.height - currentBox.height) > 0.25;

    if (needsUpdate) {
      isSnappingRef.current = true;
      instance.setCropBoxData(target);
      isSnappingRef.current = false;
    }

    const appliedBox = instance.getCropBoxData();
    lastObservedBoxRef.current = {
      left: appliedBox.left,
      top: appliedBox.top,
      width: appliedBox.width,
      height: appliedBox.height,
    };

    // Show crisp visual guide lines along any currently snapped image edge
    if (didSnap) {
      const guides: SnapGuides = {};
      const tol = 1.75;
      if (Math.abs(appliedBox.left - imgLeft) <= tol) guides.left = imgLeft;
      if (Math.abs(appliedBox.left + appliedBox.width - imgRight) <= tol) guides.right = imgRight;
      if (Math.abs(appliedBox.top - imgTop) <= tol) guides.top = imgTop;
      if (Math.abs(appliedBox.top + appliedBox.height - imgBottom) <= tol)
        guides.bottom = imgBottom;
      setSnapGuides(guides);
    } else {
      setSnapGuides((prev) => (Object.keys(prev).length === 0 ? prev : {}));
    }
  };

  const clearInteractionState = () => {
    if (rafIdRef.current !== null) {
      window.cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    activeActionRef.current = null;
    virtualBoxRef.current = null;
    lastObservedBoxRef.current = null;
    setSnapGuides({});
  };

  /**
   * Fits and dead-centers the image canvas inside the stage container at 100% zoom.
   * Must be called while the crop box is cleared (or smaller than the target canvas)
   * so viewMode=1 never prevents the canvas from shrinking/recentering.
   */
  const fitCanvasCentered = (cropper: Cropper): Cropper.CanvasData | null => {
    const container = cropper.getContainerData();
    const imgData = cropper.getImageData();
    const natW = imgData.naturalWidth;
    const natH = imgData.naturalHeight;
    if (!natW || !natH || !container.width || !container.height) return null;

    const imgAspect = natW / natH;
    const containerAspect = container.width / container.height;
    let targetW: number;
    let targetH: number;
    if (imgAspect > containerAspect) {
      targetW = container.width;
      targetH = container.width / imgAspect;
    } else {
      targetH = container.height;
      targetW = container.height * imgAspect;
    }

    cropper.setCanvasData({
      left: (container.width - targetW) / 2,
      top: (container.height - targetH) / 2,
      width: targetW,
      height: targetH,
    });

    const settledCanvas = cropper.getCanvasData();
    const settledImg = cropper.getImageData();
    if (settledImg.naturalWidth > 0 && settledImg.width > 0) {
      baseRatioRef.current = settledImg.width / settledImg.naturalWidth;
    }
    setZoomPercent(100);
    return settledCanvas;
  };

  /**
   * Reliably resets canvas zoom/pan to 100% centered and applies an aspect-locked
   * crop box centered to sub-pixel precision inside the image bounds.
   */
  const applyCenteredCropBox = (cropper: Cropper, fillFraction: number) => {
    clearInteractionState();
    isApplyingExternalRef.current = true;
    try {
      const ar = aspectRatioRef.current;
      // Reset internal transforms and clear the crop box first so viewMode=1 never
      // blocks shrinking/centering the canvas when coming from a zoomed-in state.
      cropper.reset();
      cropper.clear();

      const canvas = fitCanvasCentered(cropper);
      cropper.crop();
      cropper.setAspectRatio(ar);

      const liveCanvas = cropper.getCanvasData();
      const targetCanvas = canvas && liveCanvas.width > 0 ? liveCanvas : canvas;
      if (!targetCanvas || targetCanvas.width <= 0 || targetCanvas.height <= 0) return;

      const frac = Math.max(0.1, Math.min(1, fillFraction));
      let boxW: number;
      let boxH: number;
      if (targetCanvas.width / targetCanvas.height > ar) {
        boxH = targetCanvas.height * frac;
        boxW = boxH * ar;
      } else {
        boxW = targetCanvas.width * frac;
        boxH = boxW / ar;
      }

      if (boxW > targetCanvas.width) {
        boxW = targetCanvas.width;
        boxH = boxW / ar;
      }
      if (boxH > targetCanvas.height) {
        boxH = targetCanvas.height;
        boxW = boxH * ar;
      }

      // Pass 1: place crop box centered on canvas
      cropper.setCropBoxData({
        left: targetCanvas.left + (targetCanvas.width - boxW) / 2,
        top: targetCanvas.top + (targetCanvas.height - boxH) / 2,
        width: boxW,
        height: boxH,
      });

      // Pass 2: verify settled dimensions are dead-center after Cropper aspect rounding
      const settledCanvas = cropper.getCanvasData();
      const settledBox = cropper.getCropBoxData();
      const exactLeft = settledCanvas.left + (settledCanvas.width - settledBox.width) / 2;
      const exactTop = settledCanvas.top + (settledCanvas.height - settledBox.height) / 2;
      if (
        Math.abs(settledBox.left - exactLeft) > 0.05 ||
        Math.abs(settledBox.top - exactTop) > 0.05
      ) {
        cropper.setCropBoxData({
          left: exactLeft,
          top: exactTop,
          width: settledBox.width,
          height: settledBox.height,
        });
      }
    } finally {
      isApplyingExternalRef.current = false;
    }

    emitCrop(cropper, true);
  };

  /**
   * Restores a saved CropBox onto a freshly centered 100% canvas so switching presets
   * or orientations never inherits stale zoom/pan drift.
   */
  const applySavedCropCleanly = (cropper: Cropper, saved: CropBox | null | undefined) => {
    if (!saved || saved.width <= 0 || saved.height <= 0) {
      applyCenteredCropBox(cropper, 1);
      return;
    }

    clearInteractionState();
    isApplyingExternalRef.current = true;
    try {
      const ar = aspectRatioRef.current;
      cropper.clear();
      const canvas = fitCanvasCentered(cropper);
      cropper.crop();
      cropper.setAspectRatio(ar);

      const imgData = cropper.getImageData();
      const natW = imgData.naturalWidth;
      const natH = imgData.naturalHeight;
      const preview = toPreviewData(saved);

      const liveCanvas = cropper.getCanvasData();
      const isInBounds =
        natW > 0 &&
        natH > 0 &&
        preview.x >= -0.5 &&
        preview.y >= -0.5 &&
        preview.x + preview.width <= natW + 0.5 &&
        preview.y + preview.height <= natH + 0.5;

      if (canvas && liveCanvas.width > 0 && isInBounds) {
        const ratio = liveCanvas.width / natW;
        const boxW = Math.min(liveCanvas.width, preview.width * ratio);
        const boxH = Math.min(liveCanvas.height, preview.height * ratio);
        const boxLeft = Math.max(
          liveCanvas.left,
          Math.min(liveCanvas.left + liveCanvas.width - boxW, liveCanvas.left + preview.x * ratio)
        );
        const boxTop = Math.max(
          liveCanvas.top,
          Math.min(liveCanvas.top + liveCanvas.height - boxH, liveCanvas.top + preview.y * ratio)
        );
        cropper.setCropBoxData({
          left: boxLeft,
          top: boxTop,
          width: boxW,
          height: boxH,
        });
      } else {
        cropper.setData(preview);
      }
    } finally {
      isApplyingExternalRef.current = false;
    }

    emitCrop(cropper, true);
  };

  // Initialize / destroy Cropper when imageUrl or viewMode changes
  useEffect(() => {
    const imgEl = imgRef.current;
    if (!imgEl) return;
    isReadyRef.current = false;
    lastEmittedRef.current = null;
    baseRatioRef.current = null;
    clearInteractionState();
    setZoomPercent(100);

    const cropper = new Cropper(imgEl, {
      aspectRatio: aspectRatioRef.current,
      viewMode,
      dragMode: 'move',
      autoCropArea: 1,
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
        isReadyRef.current = true;
        applySavedCropCleanly(cropper, initialCropRef.current);
      },
      cropstart(e) {
        const action = e.detail.action;
        activeActionRef.current = action;
        if (action === 'all' || RESIZE_ACTIONS.has(action)) {
          const box = cropper.getCropBoxData();
          const snapshot: ScreenBox = {
            left: box.left,
            top: box.top,
            width: box.width,
            height: box.height,
          };
          virtualBoxRef.current = { ...snapshot };
          lastObservedBoxRef.current = { ...snapshot };
        }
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
        if (isApplyingExternalRef.current || isSnappingRef.current) return;
        applyMagneticSnap(cropper);

        if (rafIdRef.current !== null) return;
        rafIdRef.current = window.requestAnimationFrame(() => {
          rafIdRef.current = null;
          if (cropperRef.current) {
            emitCrop(cropperRef.current);
          }
        });
      },
      cropend() {
        activeActionRef.current = null;
        virtualBoxRef.current = null;
        lastObservedBoxRef.current = null;
        setSnapGuides({});
        if (cropperRef.current) {
          emitCrop(cropperRef.current, true);
        }
      },
    });

    cropperRef.current = cropper;

    return () => {
      isReadyRef.current = false;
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
    if (!cropper || !isReadyRef.current) return;

    applySavedCropCleanly(cropper, initialCropRef.current);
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
    applyCenteredCropBox(cropper, 1);
  };

  const handleReset = () => {
    const cropper = cropperRef.current;
    if (!cropper) return;
    applyCenteredCropBox(cropper, 1);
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

        {/* Visual Magnetic Edge-Snap Guide Lines */}
        <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
          {snapGuides.left !== undefined && (
            <div
              className="absolute inset-y-0 w-0.5 bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.95)]"
              style={{ left: `${snapGuides.left}px` }}
            />
          )}
          {snapGuides.right !== undefined && (
            <div
              className="absolute inset-y-0 w-0.5 bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.95)]"
              style={{ left: `${snapGuides.right - 1}px` }}
            />
          )}
          {snapGuides.top !== undefined && (
            <div
              className="absolute inset-x-0 h-0.5 bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.95)]"
              style={{ top: `${snapGuides.top}px` }}
            />
          )}
          {snapGuides.bottom !== undefined && (
            <div
              className="absolute inset-x-0 h-0.5 bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.95)]"
              style={{ top: `${snapGuides.bottom - 1}px` }}
            />
          )}
        </div>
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
              onClick={() => setSnapEnabled((prev) => !prev)}
              aria-pressed={snapEnabled}
              title={
                snapEnabled
                  ? 'Magnetic edge snapping is ON (click to disable)'
                  : 'Magnetic edge snapping is OFF (click to enable)'
              }
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 font-medium transition ${
                snapEnabled
                  ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-400'
                  : 'border-zinc-200 text-zinc-500 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800'
              }`}
            >
              <Magnet className="h-3.5 w-3.5" />
              Snap
            </button>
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
