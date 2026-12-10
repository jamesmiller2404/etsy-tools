import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Eye,
  FolderCog,
  Info,
  SlidersHorizontal,
} from 'lucide-react';
import { LISTING_PRESETS, Orientation, PRINT_PRESETS, PrintPreset } from '../config/presets';
import {
  applyPreset,
  clampMaxLength,
  getListingNamingPreview,
  getPrintNamingPreview,
  LetterCase,
  MAX_LENGTH_MAX,
  MAX_LENGTH_MIN,
  NamingConfig,
  PART_LABELS,
  PRESETS,
  Separator,
} from '../utils/fileNaming';

interface FileNamingPanelProps {
  mode: 'print' | 'listing';
  layout?: 'two-column' | 'stacked';
  config: NamingConfig;
  onChange: (next: NamingConfig) => void;
  orientation?: Orientation;
  printExt?: 'jpg' | 'png';
  activePresetId?: string;
  printPresets?: PrintPreset[];
  targetDpi?: number;
  onOpenCropPreview?: (presetId?: string) => void;
}

const SEPARATORS: ReadonlyArray<{ value: Separator; label: string }> = [
  { value: '-', label: 'Hyphen' },
  { value: '_', label: 'Underscore' },
  { value: ' ', label: 'Space' },
  { value: '', label: 'None' },
];

const LETTER_CASES: ReadonlyArray<{ value: LetterCase; label: string }> = [
  { value: 'lower', label: 'lowercase' },
  { value: 'title', label: 'Title Case' },
  { value: 'upper', label: 'UPPERCASE' },
  { value: 'keep', label: 'As typed' },
];

async function copyText(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
    } catch {
      // Ignore fallback failures
    }
    ta.remove();
  }
}

function matchesPreset(config: NamingConfig, presetId: string): boolean {
  const preset = PRESETS.find((p) => p.id === presetId);
  if (!preset) return false;
  if (config.separator !== preset.separator || config.letterCase !== preset.letterCase) {
    return false;
  }
  const enabledOrder = config.parts.filter((p) => p.enabled).map((p) => p.id);
  return (
    enabledOrder.length === preset.order.length &&
    enabledOrder.every((id, idx) => id === preset.order[idx])
  );
}

function SegmentedControl<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: ReadonlyArray<{ value: T; label: string }>;
  onChange: (next: T) => void;
}) {
  const groupId = useId();
  return (
    <div>
      <span
        id={groupId}
        className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400"
      >
        {label}
      </span>
      <div
        role="group"
        aria-labelledby={groupId}
        className="mt-1.5 inline-flex flex-wrap overflow-hidden rounded-lg border border-zinc-200 bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900"
      >
        {options.map((opt, idx) => {
          const active = value === opt.value;
          return (
            <button
              key={opt.label}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(opt.value)}
              className={`px-2.5 py-1.5 text-xs transition ${
                idx < options.length - 1 ? 'border-r border-zinc-200 dark:border-zinc-700' : ''
              } ${
                active
                  ? 'bg-orange-500/15 font-semibold text-orange-700 dark:bg-orange-500/20 dark:text-orange-300'
                  : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-200'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export const FileNamingPanel: React.FC<FileNamingPanelProps> = ({
  mode,
  layout = 'two-column',
  config,
  onChange,
  orientation = 'portrait',
  printExt = 'jpg',
  activePresetId,
  printPresets = PRINT_PRESETS,
  targetDpi = printPresets[0]?.dpi ?? 300,
  onOpenCropPreview,
}) => {
  const uid = useId();
  const [maxText, setMaxText] = useState(() => String(config.maxLength));
  const [status, setStatus] = useState('');
  const [showAdvancedStacked, setShowAdvancedStacked] = useState(false);
  const statusTimerRef = useRef<number | undefined>(undefined);
  const partsRef = useRef<HTMLDivElement | null>(null);
  const pendingFocusRef = useRef<string | null>(null);

  // Sync maxText if config.maxLength changes externally (e.g., reset)
  useEffect(() => {
    setMaxText(String(config.maxLength));
  }, [config.maxLength]);

  useEffect(() => () => window.clearTimeout(statusTimerRef.current), []);

  // Preserve keyboard focus on the pressed ↑ / ↓ button after reordering
  useEffect(() => {
    const key = pendingFocusRef.current;
    const root = partsRef.current;
    if (!key || !root) return;
    pendingFocusRef.current = null;
    const partId = key.split(':')[0];
    (
      root.querySelector<HTMLButtonElement>(`[data-focus="${key}"]:not(:disabled)`) ??
      root.querySelector<HTMLButtonElement>(`[data-part="${partId}"] button:not(:disabled)`)
    )?.focus();
  }, [config.parts]);

  const preview = useMemo(() => {
    if (mode === 'print') {
      return getPrintNamingPreview(config, printPresets, orientation, printExt, targetDpi);
    }
    return getListingNamingPreview(config, LISTING_PRESETS);
  }, [mode, config, printPresets, orientation, printExt, targetDpi]);

  const flash = (msg: string) => {
    setStatus(msg);
    window.clearTimeout(statusTimerRef.current);
    statusTimerRef.current = window.setTimeout(() => setStatus(''), 2200);
  };

  const togglePart = (index: number) => {
    onChange({
      ...config,
      parts: config.parts.map((p, i) => (i === index ? { ...p, enabled: !p.enabled } : p)),
    });
  };

  const movePart = (index: number, dir: -1 | 1) => {
    const nextIdx = index + dir;
    if (nextIdx < 0 || nextIdx >= config.parts.length) return;
    pendingFocusRef.current = `${config.parts[index].id}:${dir}`;
    const nextParts = [...config.parts];
    [nextParts[index], nextParts[nextIdx]] = [nextParts[nextIdx], nextParts[index]];
    onChange({ ...config, parts: nextParts });
  };

  const handleCopyOne = async (filename: string) => {
    await copyText(filename);
    flash(`Copied ${filename}`);
  };

  const handleCopyAll = async () => {
    if (preview.files.length === 0) return;
    const text = [preview.zipName, ...preview.files.map((f) => f.filename)].join('\n');
    await copyText(text);
    flash(`Copied ${preview.files.length + 1} names`);
  };

  const isTwoCol = layout === 'two-column';

  const ruleControls = (
    <div className="space-y-4">
      {/* Name parts, in order */}
      <div>
        <span className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400">
          Name parts, in order
        </span>
        <div ref={partsRef} className="mt-1.5 space-y-1.5">
          {config.parts
            .filter((p) => (mode === 'listing' ? p.id !== 'dpi' : true))
            .map((part) => {
              const realIndex = config.parts.findIndex((x) => x.id === part.id);
              const isFirst = realIndex === 0;
              const isLast = realIndex === config.parts.length - 1;
              return (
                <div
                  key={part.id}
                  data-part={part.id}
                  className={`flex items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs transition dark:border-zinc-800 dark:bg-zinc-900 ${
                    part.enabled ? 'text-zinc-900 dark:text-zinc-100' : 'opacity-55'
                  }`}
                >
                  <label className="flex flex-1 cursor-pointer items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={part.enabled}
                      onChange={() => togglePart(realIndex)}
                      className="h-3.5 w-3.5 rounded accent-orange-600"
                    />
                    <span className="font-medium">{PART_LABELS[part.id]}</span>
                    {part.id === 'resolution' && (
                      <span className="font-mono text-[10px] text-zinc-400 dark:text-zinc-500">
                        W×H px
                      </span>
                    )}
                    {part.id === 'dpi' && (
                      <span className="font-mono text-[10px] text-zinc-400 dark:text-zinc-500">
                        {targetDpi}dpi
                      </span>
                    )}
                  </label>

                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      data-focus={`${part.id}:-1`}
                      disabled={isFirst}
                      aria-label={`Move ${PART_LABELS[part.id]} up`}
                      onClick={() => movePart(realIndex, -1)}
                      className="rounded-md p-1 text-zinc-500 transition hover:bg-zinc-200/70 hover:text-zinc-900 disabled:cursor-default disabled:opacity-25 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      data-focus={`${part.id}:1`}
                      disabled={isLast}
                      aria-label={`Move ${PART_LABELS[part.id]} down`}
                      onClick={() => movePart(realIndex, 1)}
                      className="rounded-md p-1 text-zinc-500 transition hover:bg-zinc-200/70 hover:text-zinc-900 disabled:cursor-default disabled:opacity-25 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
        </div>
      </div>

      {/* Separator & Letter Case */}
      <SegmentedControl
        label="Separator"
        value={config.separator}
        options={SEPARATORS}
        onChange={(separator) => onChange({ ...config, separator })}
      />

      <SegmentedControl
        label="Letter case"
        value={config.letterCase}
        options={LETTER_CASES}
        onChange={(letterCase) => onChange({ ...config, letterCase })}
      />

      {/* Remove Special Characters */}
      <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300">
        <input
          type="checkbox"
          checked={config.stripSpecial}
          onChange={(e) => onChange({ ...config, stripSpecial: e.target.checked })}
          className="h-3.5 w-3.5 rounded accent-orange-600"
        />
        <span>Remove special characters such as &amp; % # ?</span>
      </label>

      {/* Maximum Name Length */}
      <div>
        <label
          htmlFor={`${uid}-max`}
          className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400"
        >
          Maximum name length ({MAX_LENGTH_MIN}–{MAX_LENGTH_MAX})
        </label>
        <input
          id={`${uid}-max`}
          type="number"
          min={MAX_LENGTH_MIN}
          max={MAX_LENGTH_MAX}
          value={maxText}
          onChange={(e) => {
            setMaxText(e.target.value);
            const parsed = parseInt(e.target.value, 10);
            if (Number.isFinite(parsed)) {
              onChange({ ...config, maxLength: clampMaxLength(parsed) });
            }
          }}
          onBlur={() => {
            const clamped = clampMaxLength(parseInt(maxText, 10));
            setMaxText(String(clamped));
            if (clamped !== config.maxLength) {
              onChange({ ...config, maxLength: clamped });
            }
          }}
          className="mt-1 w-28 rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs text-zinc-900 outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
        />
      </div>
    </div>
  );

  const settingsColumn = (
    <div className="space-y-4">
      {/* Shop Name & Product Title */}
      <div className={isTwoCol ? 'space-y-3' : 'grid grid-cols-1 gap-2.5 sm:grid-cols-2'}>
        <div>
          <label
            htmlFor={`${uid}-shop`}
            className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400"
          >
            Shop name
          </label>
          <input
            id={`${uid}-shop`}
            type="text"
            autoComplete="off"
            value={config.shopName}
            onChange={(e) => onChange({ ...config, shopName: e.target.value })}
            placeholder="e.g. OffWorld Creations"
            className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs text-zinc-900 outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
          />
        </div>

        <div>
          <label
            htmlFor={`${uid}-title`}
            className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400"
          >
            Product title
          </label>
          <input
            id={`${uid}-title`}
            type="text"
            autoComplete="off"
            value={config.productTitle}
            onChange={(e) => onChange({ ...config, productTitle: e.target.value })}
            placeholder="e.g. Boho Floral Botanical Wall Art"
            className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs text-zinc-900 outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
          />
        </div>
      </div>

      {/* Start from a preset */}
      <div>
        <span className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400">
          Start from a preset
        </span>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {PRESETS.map((preset) => {
            const isMatched = matchesPreset(config, preset.id);
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={isMatched}
                onClick={() => onChange(applyPreset(config, preset.id))}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                  isMatched
                    ? 'border-orange-500 bg-orange-600 text-white shadow-2xs'
                    : 'border-zinc-300 bg-white text-zinc-700 hover:border-zinc-400 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Rule controls: inline in two-column modal, collapsible in narrow stacked sidebar */}
      {isTwoCol ? (
        ruleControls
      ) : (
        <div>
          <button
            type="button"
            onClick={() => setShowAdvancedStacked((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-orange-500" />
            <span>Customize name parts &amp; format</span>
            {showAdvancedStacked ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
          {showAdvancedStacked && (
            <div className="mt-3 rounded-xl border border-zinc-200 bg-white p-3.5 dark:border-zinc-800 dark:bg-zinc-950/60">
              {ruleControls}
            </div>
          )}
        </div>
      )}
    </div>
  );

  const previewColumn = (
    <div className="space-y-3.5">
      {/* Pattern */}
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-400">
            Pattern
          </span>
          <div className="flex items-center gap-1.5">
            {onOpenCropPreview && (
              <button
                type="button"
                onClick={() => onOpenCropPreview(activePresetId)}
                title="Open magnified full-screen proof view of every cropped image"
                className="inline-flex items-center gap-1 rounded-md border border-orange-500/40 bg-orange-500/10 px-2 py-0.5 text-[11px] font-semibold text-orange-700 transition hover:bg-orange-500/20 dark:text-orange-300"
              >
                <Eye className="h-3 w-3" />
                <span>Proof View</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleCopyAll}
              disabled={preview.files.length === 0}
              className="inline-flex items-center gap-1 rounded-md border border-zinc-300 bg-white px-2 py-0.5 text-[11px] font-medium text-zinc-700 transition hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <Copy className="h-3 w-3" />
              <span>Copy all</span>
            </button>
          </div>
        </div>
        <div className="mt-1.5 break-all rounded-lg border border-orange-500/25 bg-orange-50/70 px-3 py-2 font-mono text-xs font-medium text-orange-800 dark:bg-orange-500/10 dark:text-orange-300">
          {preview.pattern}
        </div>
      </div>

      {/* File names list (ZIP + all individual files) */}
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-400">
            Live Output Preview ({preview.files.length}{' '}
            {preview.files.length === 1 ? 'file' : 'files'})
          </span>
          {status && (
            <span
              role="status"
              aria-live="polite"
              className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400"
            >
              {status}
            </span>
          )}
        </div>

        <ul className="mt-1.5 divide-y divide-zinc-200/80 overflow-hidden rounded-xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900/60">
          {/* ZIP Row */}
          <li className="flex items-center gap-2.5 bg-zinc-50/80 px-3 py-2 dark:bg-zinc-900">
            <span className="inline-flex w-10 shrink-0 items-center justify-center gap-0.5 rounded bg-orange-500/15 py-1 font-mono text-[10px] font-semibold uppercase text-orange-700 dark:text-orange-300">
              <Archive className="h-2.5 w-2.5" />
              zip
            </span>
            <span className="min-w-0 flex-1 break-all font-mono text-xs text-zinc-900 dark:text-zinc-100">
              {preview.zipName}
            </span>
            <span className="shrink-0 font-mono text-[11px] tabular-nums text-zinc-400">
              {preview.zipName.length}
            </span>
            <button
              type="button"
              aria-label={`Copy ${preview.zipName}`}
              onClick={() => void handleCopyOne(preview.zipName)}
              className="shrink-0 rounded-md border border-zinc-200 bg-white px-2 py-0.5 text-[11px] font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Copy
            </button>
          </li>

          {/* Output Files */}
          {preview.files.map((file) => {
            const isActive = file.id === activePresetId;
            return (
              <li
                key={file.id}
                className={`flex items-center gap-2.5 px-3 py-2 transition ${
                  isActive ? 'bg-orange-50/50 dark:bg-orange-500/10' : ''
                }`}
              >
                <span className="w-10 shrink-0 rounded bg-rose-500/12 py-1 text-center font-mono text-[10px] font-semibold uppercase text-rose-700 dark:bg-rose-500/20 dark:text-rose-300">
                  {file.extension}
                </span>

                <button
                  type="button"
                  disabled={!onOpenCropPreview}
                  onClick={() => onOpenCropPreview?.(file.id)}
                  title={
                    onOpenCropPreview
                      ? `Inspect magnified ${file.label} crop in Proof View`
                      : undefined
                  }
                  className={`min-w-0 flex-1 text-left ${
                    onOpenCropPreview ? 'cursor-pointer hover:underline' : 'cursor-default'
                  }`}
                >
                  <span className="block break-all font-mono text-xs text-zinc-900 dark:text-zinc-100">
                    {file.filename}
                  </span>
                  <span className="block text-[10px] text-zinc-500 dark:text-zinc-400">
                    {file.label} • {file.width.toLocaleString()}×{file.height.toLocaleString()} px
                  </span>
                </button>

                <span className="shrink-0 font-mono text-[11px] tabular-nums text-zinc-400">
                  {file.length}
                </span>

                <button
                  type="button"
                  aria-label={`Copy ${file.filename}`}
                  onClick={() => void handleCopyOne(file.filename)}
                  className="shrink-0 rounded-md border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[11px] font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  Copy
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Analysis Notices */}
      <div className="space-y-2">
        {preview.notices.map((notice) => (
          <div
            key={notice.code}
            className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
              notice.level === 'warn'
                ? 'border-amber-400/60 bg-amber-50/70 text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-300'
                : notice.level === 'ok'
                  ? 'border-emerald-500/30 bg-emerald-50/60 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300'
                  : 'border-zinc-200 bg-zinc-50 text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400'
            }`}
          >
            {notice.level === 'warn' ? (
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            ) : notice.level === 'ok' ? (
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            ) : (
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            )}
            <span>{notice.message}</span>
          </div>
        ))}
      </div>
    </div>
  );

  if (isTwoCol) {
    return (
      <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
        <section className="md:col-span-5 md:border-r md:border-zinc-200 md:pr-6 dark:md:border-zinc-800">
          {settingsColumn}
        </section>
        <section className="md:col-span-7">{previewColumn}</section>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-950/60">
      <div className="mb-3 flex items-center gap-1.5 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
        <FolderCog className="h-3.5 w-3.5 text-orange-500" />
        <span>File Naming &amp; Organization</span>
      </div>
      <div className="space-y-4">
        {settingsColumn}
        {previewColumn}
      </div>
    </div>
  );
};
