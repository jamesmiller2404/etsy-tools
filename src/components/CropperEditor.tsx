import React, { useEffect, useRef } from 'react';
import Cropper from 'cropperjs';
import 'cropperjs/dist/cropper.css';
import { Maximize2, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { CropBox } from '../utils/exportImage';

interface CropperEditorProps {
  imageUrl: string;
  aspectRatio: number;
  presetKey: string;
  initialCrop?: CropBox | null;
  viewMode?: 0 | 1 | 2 | 3;
  bgColor?: string;
  onCropChange: (crop: CropBox) => void;
  stageHeightClass?: string;
}

export const CropperEditor: React.FC<CropperEditorProps> = ({
  imageUrl,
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
  const isApplyingExternalRef = useRef(false);
  const rafIdRef = useRef<number | null>(null);

  onCropChangeRef.current = onCropChange;
  initialCropRef.current = initialCrop;
  aspectRatioRef.current = aspectRatio;

  const emitCrop = (instance: Cropper) => {
    if (isApplyingExternalRef.current) return;
    const data = instance.getData(false);
    if (data.width > 0 && data.height > 0) {
      onCropChangeRef.current({
        x: data.x,
        y: data.y,
        width: data.width,
        height: data.height,
      });
    }
  };

  // Initialize / destroy Cropper when imageUrl or viewMode changes
  useEffect(() => {
    const imgEl = imgRef.current;
    if (!imgEl) return;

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
        const saved = initialCropRef.current;
        if (saved && saved.width > 0 && saved.height > 0) {
          isApplyingExternalRef.current = true;
          cropper.setData(saved);
          isApplyingExternalRef.current = false;
        }
        emitCrop(cropper);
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
          emitCrop(cropperRef.current);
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
  }, [imageUrl, viewMode]);

  // Smoothly update aspect ratio and saved crop box when switching presets or orientation
  useEffect(() => {
    const cropper = cropperRef.current;
    if (!cropper) return;

    isApplyingExternalRef.current = true;
    cropper.setAspectRatio(aspectRatio);

    const saved = initialCropRef.current;
    if (saved && saved.width > 0 && saved.height > 0) {
      cropper.setData(saved);
    }

    isApplyingExternalRef.current = false;
    emitCrop(cropper);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [presetKey, aspectRatio]);

  const handleZoomIn = () => cropperRef.current?.zoom(0.12);
  const handleZoomOut = () => cropperRef.current?.zoom(-0.12);

  const handleFitCenter = () => {
    const cropper = cropperRef.current;
    if (!cropper) return;
    cropper.reset();
    const imgData = cropper.getImageData();
    const natW = imgData.naturalWidth;
    const natH = imgData.naturalHeight;
    if (!natW || !natH) return;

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
    emitCrop(cropper);
  };

  const handleReset = () => {
    const cropper = cropperRef.current;
    if (!cropper) return;
    cropper.reset();
    emitCrop(cropper);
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

      {/* Stage Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 bg-white px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900">
        <span className="text-zinc-500 dark:text-zinc-400">
          Drag frame or artwork to position focal area • Scroll to zoom
        </span>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleZoomOut}
            title="Zoom out"
            className="inline-flex items-center gap-1 rounded-md border border-zinc-200 px-2 py-1 text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleZoomIn}
            title="Zoom in"
            className="inline-flex items-center gap-1 rounded-md border border-zinc-200 px-2 py-1 text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <ZoomIn className="h-3.5 w-3.5" />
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
            title="Reset crop"
            className="inline-flex items-center gap-1 rounded-md border border-zinc-200 px-2 py-1 font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>
      </div>
    </div>
  );
};
