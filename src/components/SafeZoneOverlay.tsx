import React from 'react';

interface SafeZoneOverlayProps {
  visible: boolean;
}

/**
 * Overlays Etsy's 1:1 (Square Search) and 5:4 (Mobile) safe zones
 * on top of a 4:3 Landscape listing photo container.
 */
export const SafeZoneOverlay: React.FC<SafeZoneOverlayProps> = ({ visible }) => {
  if (!visible) return null;

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center overflow-hidden">
      {/* Outer 4:3 Landscape frame label */}
      <div className="absolute inset-0 border-2 border-sky-400/70">
        <span className="absolute bottom-1.5 left-1.5 rounded bg-sky-500/90 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-white shadow-sm">
          4:3 Full Listing
        </span>
      </div>

      {/* 5:4 Mobile / Shop Grid Safe Zone (93.75% width inside a 4:3 frame) */}
      <div
        className="absolute h-full border-x-2 border-dashed border-amber-400/90"
        style={{ width: '93.75%' }}
      >
        <span className="absolute left-1.5 top-1.5 rounded bg-amber-500/90 px-1.5 py-0.5 text-[10px] font-semibold text-black shadow-sm">
          5:4 Mobile
        </span>
      </div>

      {/* 1:1 Square Search Thumbnail Safe Zone (75% width inside a 4:3 frame) */}
      <div
        className="absolute h-full border-x-2 border-emerald-400 bg-emerald-500/5"
        style={{ width: '75%' }}
      >
        <span className="absolute right-1.5 top-1.5 rounded bg-emerald-500/90 px-1.5 py-0.5 text-[10px] font-semibold text-black shadow-sm">
          1:1 Search Safe Zone
        </span>
      </div>
    </div>
  );
};
