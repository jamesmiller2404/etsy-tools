import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  EyeOff,
  Loader2,
  X,
} from 'lucide-react';
import { UploadedArtwork } from '../types/artwork';
import { CropBox, renderCropToCanvas } from '../utils/exportImage';
import { ResolutionSeverity } from '../utils/resolution';
import { SafeZoneOverlay } from './SafeZoneOverlay';

export interface CropPreviewSlide {
  id: string;
  shortLabel: string;
  label: string;
  filename: string;
  subtitle: string;
  targetWidth: number;
  targetHeight: number;
  dpi?: number;
  crop: CropBox;
  bgColor: string;
  qualityLabel?: string;
  qualitySeverity?: ResolutionSeverity;
  supportsSafeZone?: boolean;
}

interface CropLightboxModalProps {
  isOpen: boolean;
  onClose: () => void;
  artwork: UploadedArtwork;
  slides: CropPreviewSlide[];
  initialSlideId?: string;
  onDownloadSlide?: (slideId: string) => Promise<void> | void;
  isExporting?: boolean;
}

export const CropLightboxModal: React.FC<CropLightboxModalProps> = ({
  isOpen,
  onClose,
  artwork,
  slides,
  initialSlideId,
  onDownloadSlide,
  isExporting = false,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showSafeZones, setShowSafeZones] = useState(true);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Jump to requested slide whenever the modal opens
  useEffect(() => {
    if (!isOpen) return;
    if (initialSlideId) {
      const idx = slides.findIndex((s) => s.id === initialSlideId);
      setCurrentIndex(idx >= 0 ? idx : 0);
    } else {
      setCurrentIndex(0);
    }
  }, [isOpen, initialSlideId, slides]);

  // Keep index in range if slide count changes
  const safeIndex = slides.length > 0 ? Math.min(currentIndex, slides.length - 1) : 0;
  const activeSlide = slides[safeIndex];

  const handlePrev = () => {
    if (slides.length <= 1) return;
    setCurrentIndex((prev) => (prev - 1 + slides.length) % slides.length);
  };

  const handleNext = () => {
    if (slides.length <= 1) return;
    setCurrentIndex((prev) => (prev + 1) % slides.length);
  };

  // Keyboard navigation (Left/Right arrows & Escape)
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        setCurrentIndex((prev) => (prev - 1 + slides.length) % Math.max(1, slides.length));
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        setCurrentIndex((prev) => (prev + 1) % Math.max(1, slides.length));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose, slides.length]);

  // Render high-resolution magnified crop directly from the master artwork
  useEffect(() => {
    if (!isOpen || !activeSlide) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const aspect = activeSlide.targetWidth / Math.max(1, activeSlide.targetHeight);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const maxEdge = Math.min(2200, Math.max(1200, Math.round(Math.max(window.innerWidth, window.innerHeight) * dpr)));

    const renderW = aspect >= 1 ? maxEdge : Math.max(200, Math.round(maxEdge * aspect));
    const renderH = aspect >= 1 ? Math.max(200, Math.round(maxEdge / aspect)) : maxEdge;

    const rendered = renderCropToCanvas(
      artwork.image,
      activeSlide.crop,
      renderW,
      renderH,
      activeSlide.bgColor
    );

    canvas.width = renderW;
    canvas.height = renderH;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, renderW, renderH);
      ctx.drawImage(rendered, 0, 0);
    }
  }, [isOpen, activeSlide, artwork.image]);

  if (!isOpen || !activeSlide) return null;

  const aspect = activeSlide.targetWidth / Math.max(1, activeSlide.targetHeight);

  return (
    <div
      className="fixed inset-0 z-[60] flex flex-col bg-zinc-950/95 text-zinc-100 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`Magnified crop preview: ${activeSlide.label}`}
      onClick={onClose}
    >
      {/* Top Bar */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800/90 bg-zinc-950/90 px-4 py-3 sm:px-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-md bg-orange-500/20 px-2 py-0.5 text-xs font-semibold text-orange-400">
              {safeIndex + 1} / {slides.length}
            </span>
            <h2 className="text-sm font-semibold text-white sm:text-base">{activeSlide.label}</h2>
            <span className="font-mono text-xs text-zinc-400">
              {activeSlide.targetWidth.toLocaleString()} × {activeSlide.targetHeight.toLocaleString()} px
              {activeSlide.dpi ? ` @ ${activeSlide.dpi} DPI` : ''}
            </span>
            {activeSlide.qualityLabel && (
              <span
                className={`inline-flex rounded px-1.5 py-0.5 text-[11px] font-medium ${
                  activeSlide.qualitySeverity === 'critical'
                    ? 'bg-red-500/20 text-red-300'
                    : activeSlide.qualitySeverity === 'warning'
                      ? 'bg-amber-500/20 text-amber-300'
                      : 'bg-emerald-500/20 text-emerald-300'
                }`}
              >
                {activeSlide.qualityLabel}
              </span>
            )}
          </div>
          <p className="mt-0.5 truncate font-mono text-xs text-zinc-400">
            {activeSlide.filename}
            {activeSlide.subtitle ? `  •  ${activeSlide.subtitle}` : ''}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {activeSlide.supportsSafeZone && (
            <button
              type="button"
              onClick={() => setShowSafeZones((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                showSafeZones
                  ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                  : 'border-zinc-700 bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
              }`}
            >
              {showSafeZones ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">Safe Zones</span>
            </button>
          )}

          {onDownloadSlide && (
            <button
              type="button"
              disabled={isExporting}
              onClick={() => void onDownloadSlide(activeSlide.id)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-orange-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-orange-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isExporting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">Download This Crop</span>
              <span className="sm:hidden">Save</span>
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Close magnified preview"
            className="rounded-lg border border-zinc-800 bg-zinc-900 p-1.5 text-zinc-400 transition hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Magnified Center Stage */}
      <div
        className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden p-4 sm:px-16 sm:py-6"
        onClick={onClose}
      >
        {/* Previous Button */}
        {slides.length > 1 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handlePrev();
            }}
            aria-label="Previous cropped print"
            title="Previous (←)"
            className="absolute left-3 top-1/2 z-20 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-zinc-700/80 bg-zinc-900/85 text-zinc-100 shadow-lg backdrop-blur-xs transition hover:scale-105 hover:border-orange-500/60 hover:bg-zinc-800 sm:left-5 sm:h-12 sm:w-12"
          >
            <ChevronLeft className="h-6 w-6" />
          </button>
        )}

        {/* Cropped Canvas Frame */}
        <div
          className="relative flex max-h-full max-w-full items-center justify-center"
          onClick={(e) => e.stopPropagation()}
        >
          <div
            className="relative overflow-hidden rounded-lg border border-zinc-700/80 shadow-[0_24px_80px_rgba(0,0,0,0.75)]"
            style={{
              aspectRatio: `${aspect}`,
              maxHeight: 'calc(100vh - 180px)',
              maxWidth: 'calc(100vw - 140px)',
              width: aspect >= 1 ? 'min(calc(100vw - 140px), calc((100vh - 180px) * ' + aspect + '))' : 'auto',
              height: aspect < 1 ? 'min(calc(100vh - 180px), calc((100vw - 140px) / ' + aspect + '))' : 'auto',
              backgroundColor: activeSlide.bgColor,
            }}
          >
            <canvas ref={canvasRef} className="block h-full w-full object-contain" />
            {activeSlide.supportsSafeZone && <SafeZoneOverlay visible={showSafeZones} />}
          </div>
        </div>

        {/* Next Button */}
        {slides.length > 1 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleNext();
            }}
            aria-label="Next cropped print"
            title="Next (→)"
            className="absolute right-3 top-1/2 z-20 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-zinc-700/80 bg-zinc-900/85 text-zinc-100 shadow-lg backdrop-blur-xs transition hover:scale-105 hover:border-orange-500/60 hover:bg-zinc-800 sm:right-5 sm:h-12 sm:w-12"
          >
            <ChevronRight className="h-6 w-6" />
          </button>
        )}
      </div>

      {/* Bottom Filmstrip / Ratio Switcher & Nav Controls */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800/90 bg-zinc-950/90 px-4 py-3 sm:px-6"
        onClick={(e) => e.stopPropagation()}
      >
        <span className="hidden text-[11px] text-zinc-500 md:inline">
          Use <kbd className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 text-[10px] text-zinc-300">←</kbd>{' '}
          <kbd className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 text-[10px] text-zinc-300">→</kbd> to step through crops •{' '}
          <kbd className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 text-[10px] text-zinc-300">Esc</kbd> to close
        </span>

        {/* Ratio / Asset Quick Jump Pills */}
        <div className="flex flex-1 flex-wrap items-center justify-center gap-1.5">
          {slides.map((slide, idx) => {
            const isActive = idx === safeIndex;
            return (
              <button
                key={slide.id}
                type="button"
                onClick={() => setCurrentIndex(idx)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                  isActive
                    ? 'border-orange-500 bg-orange-500 text-white shadow-xs'
                    : 'border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700 hover:bg-zinc-800 hover:text-white'
                }`}
              >
                {slide.shortLabel}
              </button>
            );
          })}
        </div>

        {/* Mobile / Explicit Prev-Next Controls */}
        {slides.length > 1 && (
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={handlePrev}
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs font-medium text-zinc-200 transition hover:bg-zinc-800"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev
            </button>
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs font-medium text-zinc-200 transition hover:bg-zinc-800"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
