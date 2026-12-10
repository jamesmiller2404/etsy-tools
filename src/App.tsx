import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Frame,
  HelpCircle,
  LayoutGrid,
  Printer,
  Settings,
} from 'lucide-react';
import { Dropzone } from './components/Dropzone';
import { HelpModal } from './components/HelpModal';
import { ListingGenerator } from './components/ListingGenerator';
import { PrintPackager } from './components/PrintPackager';
import { SettingsModal } from './components/SettingsModal';
import { getActivePrintPresets } from './config/presets';
import {
  AppSettings,
  DEFAULT_APP_SETTINGS,
  loadAppSettings,
  resolveTargetDimension,
  saveAppSettings,
} from './config/settings';
import {
  createDefaultSharedPrintState,
  SharedPrintState,
  UploadedArtwork,
} from './types/artwork';
import {
  deriveProductTitleFromFilename,
  loadSavedNamingPreferences,
  NamingConfig,
  saveNamingPreferences,
} from './utils/fileNaming';
import {
  DEFAULT_SIZE_GUIDE_CONFIG,
  SizeGuideConfig,
} from './utils/sizeGuideGenerator';


type WorkspaceMode = 'print-packager' | 'listing-generator';

export const App: React.FC = () => {
  const [mode, setMode] = useState<WorkspaceMode>('print-packager');
  const [artwork, setArtwork] = useState<UploadedArtwork | null>(null);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settings, setSettings] = useState<AppSettings>(() => loadAppSettings());
  const [namingConfig, setNamingConfig] = useState<NamingConfig>(() =>
    loadSavedNamingPreferences(settings.defaultShopName)
  );
  const [printState, setPrintState] = useState<SharedPrintState>(() => ({
    ...createDefaultSharedPrintState('portrait', settings.defaultBgColor),
    cropSyncMode: settings.defaultCropSyncMode,
  }));
  const [sizeGuideConfig, setSizeGuideConfig] = useState<SizeGuideConfig>(() => ({
    ...DEFAULT_SIZE_GUIDE_CONFIG,
    aspect: settings.defaultSizeGuideAspect,
    theme: settings.defaultSizeGuideTheme,
    units: settings.defaultSizeGuideUnits,
    shopName: settings.defaultShopName,
    footerText: settings.defaultSizeGuideFooterText,
  }));

  const resolvedTarget = useMemo(() => resolveTargetDimension(settings), [settings]);

  const activePrintPresets = useMemo(
    () =>
      getActivePrintPresets(
        {
          shortInches: resolvedTarget.shortInches,
          longInches: resolvedTarget.longInches,
          targetDpi: resolvedTarget.targetDpi,
        },
        settings.enabledPrintRatioIds
      ),
    [resolvedTarget, settings.enabledPrintRatioIds]
  );

  const resolutionTarget = useMemo(
    () => ({
      shortPx: resolvedTarget.shortPx,
      longPx: resolvedTarget.longPx,
      targetDpi: resolvedTarget.targetDpi,
      label: resolvedTarget.label,
    }),
    [resolvedTarget]
  );

  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveAppSettings(settings);
  }, [settings]);

  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const handleUpdateSettings = useCallback((updater: (prev: AppSettings) => AppSettings) => {
    const prev = settingsRef.current;
    const next = updater(prev);
    settingsRef.current = next;
    setSettings(next);

    // Immediately propagate default branding/size guide changes to active SizeGuideConfig & NamingConfig
    if (
      next.defaultShopName !== prev.defaultShopName ||
      next.defaultSizeGuideTheme !== prev.defaultSizeGuideTheme ||
      next.defaultSizeGuideUnits !== prev.defaultSizeGuideUnits ||
      next.defaultSizeGuideAspect !== prev.defaultSizeGuideAspect ||
      next.defaultSizeGuideFooterText !== prev.defaultSizeGuideFooterText
    ) {
      setSizeGuideConfig((sg) => ({
        ...sg,
        shopName: next.defaultShopName,
        theme: next.defaultSizeGuideTheme,
        units: next.defaultSizeGuideUnits,
        aspect: next.defaultSizeGuideAspect,
        footerText: next.defaultSizeGuideFooterText,
      }));
    }

    if (next.defaultShopName !== prev.defaultShopName) {
      setNamingConfig((nc) => {
        const updated = { ...nc, shopName: next.defaultShopName };
        saveNamingPreferences(updated);
        return updated;
      });
    }

    // Immediately propagate default bgColor / cropSyncMode changes to active printState
    if (
      next.defaultBgColor !== prev.defaultBgColor ||
      next.defaultCropSyncMode !== prev.defaultCropSyncMode
    ) {
      setPrintState((ps) => ({
        ...ps,
        bgColor: next.defaultBgColor,
        cropSyncMode: next.defaultCropSyncMode,
      }));
    }
  }, []);

  const handleResetSettings = useCallback(() => {
    handleUpdateSettings(() => ({ ...DEFAULT_APP_SETTINGS }));
  }, [handleUpdateSettings]);

  const revokeArtworkUrls = (art: UploadedArtwork | null) => {
    if (!art) return;
    if (art.objectUrl) URL.revokeObjectURL(art.objectUrl);
    if (art.previewUrl && art.previewUrl !== art.objectUrl) {
      URL.revokeObjectURL(art.previewUrl);
    }
  };

  // Revoke object URLs on unmount
  useEffect(() => {
    return () => {
      revokeArtworkUrls(artwork);
    };
  }, [artwork]);

  const handleArtworkLoad = useCallback((next: UploadedArtwork) => {
    setArtwork((prev) => {
      if (prev && prev.objectUrl !== next.objectUrl) {
        revokeArtworkUrls(prev);
      }
      return next;
    });
    setNamingConfig((prev) => ({
      ...prev,
      productTitle: deriveProductTitleFromFilename(next.name),
    }));
    setPrintState((prev) => ({
      ...createDefaultSharedPrintState(
        next.width > next.height ? 'landscape' : 'portrait',
        prev.bgColor
      ),
      cropSyncMode: settings.defaultCropSyncMode,
    }));
  }, [settings.defaultCropSyncMode]);

  const handleNamingChange = useCallback((next: NamingConfig) => {
    setNamingConfig(next);
    saveNamingPreferences(next);
  }, []);

  const handleArtworkClear = useCallback(() => {
    setArtwork((prev) => {
      revokeArtworkUrls(prev);
      return null;
    });
  }, []);

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 transition-colors dark:bg-zinc-950 dark:text-zinc-100">
      {/* Studio Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-zinc-200/80 bg-white/85 backdrop-blur-md dark:border-zinc-800/80 dark:bg-zinc-950/85">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          {/* Brand */}
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-amber-600 text-white shadow-sm">
              <Frame className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold tracking-tight text-zinc-900 dark:text-white">
                  EtsyPrep
                </h1>
                <span className="hidden rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 sm:inline-flex dark:text-emerald-400">
                  Local Studio
                </span>
              </div>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                {resolvedTarget.targetDpi} DPI Print Packager &amp; Listing Image Generator
              </p>
            </div>
          </div>

          {/* Mode Switcher */}
          <nav
            aria-label="Workspace mode"
            className="order-3 flex w-full rounded-xl border border-zinc-200 bg-zinc-100 p-1 sm:order-2 sm:w-auto dark:border-zinc-800 dark:bg-zinc-900"
          >
            <button
              type="button"
              onClick={() => setMode('print-packager')}
              className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition sm:flex-initial ${
                mode === 'print-packager'
                  ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-white'
                  : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
            >
              <Printer className="h-3.5 w-3.5 text-orange-500" />
              <span>Digital Print Packager ({resolvedTarget.targetDpi} DPI)</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('listing-generator')}
              className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition sm:flex-initial ${
                mode === 'listing-generator'
                  ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-white'
                  : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5 text-orange-500" />
              <span>Listing &amp; Shop Image Generator</span>
            </button>
          </nav>

          {/* Help & Settings Actions */}
          <div className="order-2 flex items-center gap-2 sm:order-3">
            <button
              type="button"
              onClick={() => setIsHelpOpen(true)}
              aria-label="Open Help & Seller Guide"
              title="Help & Seller Guide"
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <HelpCircle className="h-3.5 w-3.5 text-orange-500" />
              <span className="hidden md:inline">Help &amp; Guide</span>
            </button>
            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              aria-label="Open Studio Settings"
              title="Studio Settings"
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <Settings className="h-3.5 w-3.5 text-orange-500" />
              <span className="hidden md:inline">Settings</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {!artwork ? (
          <div className="space-y-8 py-4 sm:py-8">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl dark:text-white">
                Prepare Etsy prints &amp; listing images in seconds
              </h2>
              <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
                Drop one high-resolution artwork to generate true {resolvedTarget.targetDpi} DPI
                multi-ratio wall art packs and Etsy-ready listing &amp; shop assets — 100% locally
                in your browser.
              </p>
            </div>

            <Dropzone
              artwork={artwork}
              onArtworkLoad={handleArtworkLoad}
              onArtworkClear={handleArtworkClear}
              resolutionTarget={resolutionTarget}
            />

            {/* Feature Overview Cards */}
            <div className="mx-auto grid max-w-3xl grid-cols-1 gap-4 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setMode('print-packager')}
                className={`rounded-xl border p-4 text-left transition ${
                  mode === 'print-packager'
                    ? 'border-orange-500/60 bg-white shadow-xs dark:bg-zinc-900'
                    : 'border-zinc-200 bg-white/60 hover:bg-white dark:border-zinc-800 dark:bg-zinc-900/50'
                }`}
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  <Printer className="h-4 w-4 text-orange-500" />
                  Mode 1: Digital Print Packager
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                  Outputs 2:3, 3:4, 4:5, 5:7, 11×14&quot;, 1:1, and ISO A-Series at true{' '}
                  {resolvedTarget.targetDpi} DPI (target up to {resolvedTarget.label}, patched JFIF
                  / pHYs headers) with Portrait/Landscape toggle and automatic 20 MB Etsy cap.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setMode('listing-generator')}
                className={`rounded-xl border p-4 text-left transition ${
                  mode === 'listing-generator'
                    ? 'border-orange-500/60 bg-white shadow-xs dark:bg-zinc-900'
                    : 'border-zinc-200 bg-white/60 hover:bg-white dark:border-zinc-800 dark:bg-zinc-900/50'
                }`}
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  <LayoutGrid className="h-4 w-4 text-orange-500" />
                  Mode 2: Listing &amp; Shop Generator
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                  Generates 4:3 &amp; 1:1 listings (&lt; 1 MB auto-compressed), Big/Mini Shop Banners,
                  Shop Icon, and Receipt Banner with live 1:1 &amp; 5:4 safe-zone guides and PNG
                  background flattening.
                </p>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Shared Artwork Bar */}
            <Dropzone
              artwork={artwork}
              onArtworkLoad={handleArtworkLoad}
              onArtworkClear={handleArtworkClear}
              compact
              resolutionTarget={resolutionTarget}
            />

            {/* Active Studio Mode */}
            {mode === 'print-packager' ? (
              <PrintPackager
                artwork={artwork}
                namingConfig={namingConfig}
                onNamingChange={handleNamingChange}
                printState={printState}
                onPrintStateChange={setPrintState}
                sizeGuideConfig={sizeGuideConfig}
                onSizeGuideConfigChange={setSizeGuideConfig}
                printPresets={activePrintPresets}
                targetDpi={resolvedTarget.targetDpi}
                defaultPrintFormat={settings.defaultPrintFormat}
                defaultKeepUnder20MB={settings.defaultKeepUnder20MB}
                defaultAutoCompress1MB={settings.defaultAutoCompress1MB}
              />
            ) : (
              <ListingGenerator
                artwork={artwork}
                namingConfig={namingConfig}
                onNamingChange={handleNamingChange}
                printState={printState}
                onPrintStateChange={setPrintState}
                sizeGuideConfig={sizeGuideConfig}
                onSizeGuideConfigChange={setSizeGuideConfig}
                printPresets={activePrintPresets}
                targetDpi={resolvedTarget.targetDpi}
                defaultBgColor={settings.defaultBgColor}
                defaultAutoCompress1MB={settings.defaultAutoCompress1MB}
                defaultShowSafeZones={settings.defaultShowSafeZones}
              />
            )}
          </div>
        )}
      </main>

      {/* Subtle Footer */}
      <footer className="mt-10 border-t border-zinc-200/70 py-5 dark:border-zinc-800/70">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 text-xs text-zinc-500 sm:px-6 dark:text-zinc-400">
          <span>&copy; {new Date().getFullYear()} OffWorld Creations. All rights reserved.</span>
        </div>
      </footer>

      <HelpModal isOpen={isHelpOpen} onClose={() => setIsHelpOpen(false)} />
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        settings={settings}
        onUpdateSettings={handleUpdateSettings}
        onResetSettings={handleResetSettings}
      />
    </div>
  );
};

export default App;
