import React, { useEffect, useState } from 'react';
import {
  X,
  BookOpen,
  Sparkles,
  HelpCircle,
  ShieldCheck,
  AlertTriangle,
  Layers,
  Image as ImageIcon,
  FolderArchive,
} from 'lucide-react';

interface HelpModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type HelpTab = 'modes' | 'best-practices' | 'faq';

const PRINT_RATIOS = [
  {
    ratio: '2:3 Ratio',
    dims: '7200 × 10800 px',
    sizes: '4×6", 8×12", 12×18", 16×24", 20×30", 24×36"',
  },
  {
    ratio: '3:4 Ratio',
    dims: '5400 × 7200 px',
    sizes: '6×8", 9×12", 12×16", 15×20", 18×24"',
  },
  {
    ratio: '4:5 Ratio',
    dims: '4800 × 6000 px',
    sizes: '4×5", 8×10", 12×15", 16×20"',
  },
  {
    ratio: '5:7 Ratio',
    dims: '6000 × 8400 px',
    sizes: '5×7", 10×14", 15×21", 20×28"',
  },
  {
    ratio: '11×14"',
    dims: '3300 × 4200 px',
    sizes: '11×14" (unique frame ratio)',
  },
  {
    ratio: '1:1 Square',
    dims: '7200 × 7200 px',
    sizes: '8×8", 10×10", 12×12", 16×16", 20×20", 24×24"',
  },
  {
    ratio: 'ISO A-Series',
    dims: '7016 × 9933 px',
    sizes: 'A5, A4, A3, A2, A1, 50×70 cm',
  },
];

export const HelpModal: React.FC<HelpModalProps> = ({ isOpen, onClose }) => {
  const [activeTab, setActiveTab] = useState<HelpTab>('modes');

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-modal-title"
    >
      <div
        className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 text-zinc-200 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-800 px-6 py-4">
          <div>
            <h2 id="help-modal-title" className="text-lg font-semibold text-white">
              EtsyPrep Help & Seller Guide
            </h2>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-emerald-400">
              <ShieldCheck className="h-3.5 w-3.5" />
              100% local browser processing — your artwork never leaves your device
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close help modal"
            className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 border-b border-zinc-800 bg-zinc-900/50 px-6 pt-3">
          <button
            onClick={() => setActiveTab('modes')}
            className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition ${
              activeTab === 'modes'
                ? 'border-emerald-400 text-emerald-400'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <BookOpen className="h-4 w-4" />
            How to Use
          </button>
          <button
            onClick={() => setActiveTab('best-practices')}
            className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition ${
              activeTab === 'best-practices'
                ? 'border-emerald-400 text-emerald-400'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Sparkles className="h-4 w-4" />
            Etsy Best Practices
          </button>
          <button
            onClick={() => setActiveTab('faq')}
            className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition ${
              activeTab === 'faq'
                ? 'border-emerald-400 text-emerald-400'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <HelpCircle className="h-4 w-4" />
            FAQ & Troubleshooting
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5 text-sm leading-relaxed">
          {activeTab === 'modes' && (
            <>
              {/* Mode 1 */}
              <section className="space-y-3">
                <h3 className="flex items-center gap-2 text-base font-semibold text-white">
                  <Layers className="h-4 w-4 text-emerald-400" />
                  Mode 1: Digital Print Packager (300 DPI)
                </h3>
                <p className="text-zinc-400">
                  Use this mode when selling downloadable wall art, posters, or printable designs.
                </p>
                <ol className="list-decimal space-y-1.5 pl-5 text-zinc-300">
                  <li>
                    <strong className="text-white">Upload your master artwork:</strong> Drag and drop your highest-resolution file (PNG, JPG, or WebP).
                  </li>
                  <li>
                    <strong className="text-white">Choose orientation:</strong> Toggle between Portrait and Landscape.
                  </li>
                  <li>
                    <strong className="text-white">Adjust your crop:</strong> Drag the crop box to set your focal point across all ratios or fine-tune each one individually.
                  </li>
                  <li>
                    <strong className="text-white">Keep under 20 MB:</strong> Leave the Etsy 20 MB limit toggle enabled so files upload cleanly.
                  </li>
                  <li>
                    <strong className="text-white">Export:</strong> Download all enabled ratios as a single ZIP, or export individual files (Etsy allows up to 5 digital files per listing; customize active ratios in Settings).
                  </li>
                </ol>

                <div className="overflow-x-auto rounded-lg border border-zinc-800">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-zinc-900 text-zinc-400">
                      <tr>
                        <th className="px-3 py-2 font-medium">Ratio</th>
                        <th className="px-3 py-2 font-medium">300 DPI Dimensions</th>
                        <th className="px-3 py-2 font-medium">Print Sizes Included</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800/80">
                      {PRINT_RATIOS.map((row) => (
                        <tr key={row.ratio} className="bg-zinc-950/60">
                          <td className="px-3 py-2 font-medium text-white">{row.ratio}</td>
                          <td className="px-3 py-2 font-mono text-emerald-400">{row.dims}</td>
                          <td className="px-3 py-2 text-zinc-300">{row.sizes}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Mode 2 */}
              <section className="space-y-2 border-t border-zinc-800 pt-5">
                <h3 className="flex items-center gap-2 text-base font-semibold text-white">
                  <ImageIcon className="h-4 w-4 text-emerald-400" />
                  Mode 2: Listing & Shop Image Generator
                </h3>
                <ol className="list-decimal space-y-1.5 pl-5 text-zinc-300">
                  <li>
                    <strong className="text-white">Pick a preset:</strong> Choose Listing Landscape (4:3, 3000×2250), Listing Square (1:1, 2000×2000), or Shop Branding (Big Banner 1600×400, Mini Banner 1600×213, Shop Icon 500×500, Receipt Banner 760×100).
                  </li>
                  <li>
                    <strong className="text-white">Use the Safe-Zone Overlay:</strong> On 4:3 listing photos, keep your main product and text inside the <span className="text-emerald-400">green 1:1 center box</span> (search grid) and <span className="text-amber-400">amber 5:4 box</span> (mobile/shop grid).
                  </li>
                  <li>
                    <strong className="text-white">Set Background Fill:</strong> Choose a fill color (default <code className="rounded bg-zinc-800 px-1 py-0.5 text-xs">#FFFFFF</code>) so transparent PNGs do not turn black on Etsy.
                  </li>
                  <li>
                    <strong className="text-white">Export:</strong> Automatically saves as a web-ready JPEG strictly under 1 MB.
                  </li>
                </ol>
              </section>

              {/* Mode 3 */}
              <section className="space-y-2 border-t border-zinc-800 pt-5">
                <h3 className="flex items-center gap-2 text-base font-semibold text-white">
                  <FolderArchive className="h-4 w-4 text-emerald-400" />
                  Mode 3: Batch Listing Prep (10+ Photos)
                </h3>
                <ol className="list-decimal space-y-1.5 pl-5 text-zinc-300">
                  <li>
                    <strong className="text-white">Choose aspect ratio:</strong> Square 1:1 (2000×2000) or Landscape 4:3 (2667×2000).
                  </li>
                  <li>
                    <strong className="text-white">Pick Crop Behavior:</strong> Use <em>Auto-Center Crop (Fill)</em> for lifestyle mockups, or <em>Fit Inside (Add Padding)</em> for tight product shots so edges are never clipped.
                  </li>
                  <li>
                    <strong className="text-white">Add an SEO Prefix (optional):</strong> Entering <code className="rounded bg-zinc-800 px-1 py-0.5 text-xs">boho-wall-art</code> exports clean sequential filenames (<code className="rounded bg-zinc-800 px-1 py-0.5 text-xs">boho-wall-art-01.jpg</code>).
                  </li>
                  <li>
                    <strong className="text-white">Export ZIP:</strong> Drop 10–30+ photos and download them all flattened and compressed under 1 MB.
                  </li>
                </ol>
              </section>
            </>
          )}

          {activeTab === 'best-practices' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
                <h3 className="font-semibold text-white">Start with High-Resolution Master Files</h3>
                <p className="mt-1 text-zinc-300">
                  For digital wall art, start with at least <strong>7200 px</strong> on the long edge (or 4800×6000 px minimum if you do not sell 24×36&quot; posters). Upscaling a small 1000 px image into a 300 DPI canvas will still print blurry. For listing photos, start at <strong>2000 px+</strong> so Etsy&apos;s zoom feature stays sharp.
                </p>
              </div>

              <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
                <h3 className="font-semibold text-white">Leave &quot;Frame Breathing Room&quot;</h3>
                <p className="mt-1 text-zinc-300">
                  Standard picture frames and mat boards cover <strong>0.25&quot; to 0.5&quot;</strong> around all four edges. Keep signatures, quotes, and key focal details away from the outer border—especially when switching between wider ratios (4:5, 11×14) and taller ratios (2:3).
                </p>
              </div>

              <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4">
                <h3 className="flex items-center gap-2 font-semibold text-amber-300">
                  <AlertTriangle className="h-4 w-4" />
                  Never Upload Transparent PNGs as Listing Photos
                </h3>
                <p className="mt-1 text-zinc-300">
                  Etsy&apos;s thumbnail processor does not support transparency and replaces transparent pixels with <strong>solid black</strong>. Always flatten transparent PNGs onto white (<code className="rounded bg-zinc-800 px-1 py-0.5 text-xs">#FFFFFF</code>) or a soft neutral and export listing photos as JPEG.
                </p>
              </div>

              <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
                <h3 className="font-semibold text-white">Respect the 1 MB &amp; 20 MB Caps</h3>
                <p className="mt-1 text-zinc-300">
                  Keep <strong>listing photos under 1 MB</strong> so Etsy&apos;s servers do not aggressively re-compress them and muddy your colors. Keep <strong>digital download files under 20 MB</strong>—if your combined 5-ratio ZIP exceeds 20 MB, upload the 5 individual ratio files instead.
                </p>
              </div>

              <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
                <h3 className="font-semibold text-white">Use Clear Filenames for Buyers</h3>
                <p className="mt-1 text-zinc-300">
                  Descriptive filenames like <code className="rounded bg-zinc-800 px-1 py-0.5 text-xs">AutumnForest_2x3_Ratio_24x36in_300dpi.jpg</code> help buyers immediately pick the right file for their frame without messaging you for support.
                </p>
              </div>
            </div>
          )}

          {activeTab === 'faq' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
                <h3 className="font-semibold text-white">
                  How do I verify my print files are truly 300 DPI?
                </h3>
                <p className="mt-1.5 text-zinc-300">
                  <strong>Windows:</strong> Right-click the exported JPEG → <em>Properties</em> → <em>Details</em> and check Horizontal/Vertical resolution (300 dpi).
                  <br />
                  <strong>Mac:</strong> Open in <em>Preview</em> → <em>Tools</em> → <em>Show Inspector</em> (300 pixels/inch).
                </p>
              </div>

              <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
                <h3 className="font-semibold text-white">
                  Why does my browser slow down when exporting all 5 print ratios?
                </h3>
                <p className="mt-1.5 text-zinc-300">
                  Rendering a 7200×10800 px canvas at 300 DPI uses a large amount of device RAM. Close extra browser tabs while exporting large bundles, or export ratios one at a time on older laptops and phones.
                </p>
              </div>

              <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
                <h3 className="font-semibold text-white">
                  Why do printed colors look slightly different from my screen?
                </h3>
                <p className="mt-1.5 text-zinc-300">
                  Screens emit light (RGB), while printers lay down ink (CMYK). Very bright neons and electric blues naturally print slightly softer on paper. Keep your master files in <strong>sRGB</strong> and add a brief note in your Etsy listing description that colors may vary slightly by monitor and printer.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end border-t border-zinc-800 bg-zinc-900/40 px-6 py-3">
          <button
            onClick={onClose}
            className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-black transition hover:bg-emerald-400"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
};