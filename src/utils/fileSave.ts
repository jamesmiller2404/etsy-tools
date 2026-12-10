import { triggerDownload } from './exportImage';

// Minimal WICG File System Access API types (not always present in lib.dom.d.ts)
interface FSWritableStream {
  write(data: Blob | BufferSource | string): Promise<void>;
  close(): Promise<void>;
}

interface FSFileHandle {
  readonly kind: 'file';
  readonly name: string;
  createWritable(): Promise<FSWritableStream>;
}

interface FSDirectoryHandle {
  readonly kind: 'directory';
  readonly name: string;
  getFileHandle(name: string, options?: { create?: boolean }): Promise<FSFileHandle>;
}

interface SaveFilePickerOptions {
  id?: string;
  suggestedName?: string;
  startIn?: FSDirectoryHandle | 'desktop' | 'documents' | 'downloads' | 'music' | 'pictures' | 'videos';
  types?: Array<{
    description?: string;
    accept: Record<string, string[]>;
  }>;
}

interface DirectoryPickerOptions {
  id?: string;
  mode?: 'read' | 'readwrite';
  startIn?: FSDirectoryHandle | 'desktop' | 'documents' | 'downloads' | 'music' | 'pictures' | 'videos';
}

interface WindowWithFS extends Window {
  showSaveFilePicker?: (options?: SaveFilePickerOptions) => Promise<FSFileHandle>;
  showDirectoryPicker?: (options?: DirectoryPickerOptions) => Promise<FSDirectoryHandle>;
}

export type SaveFileTarget =
  | { kind: 'handle'; handle: FSFileHandle; filename: string }
  | { kind: 'fallback'; filename: string };

export type SaveDirectoryTarget =
  | { kind: 'handle'; handle: FSDirectoryHandle; folderName: string }
  | { kind: 'fallback' };

interface StoredLocationRecord {
  handle: FSDirectoryHandle | null;
  folderName: string | null;
  /** True when the most recent location came from a directory picker (so startIn should prefer handle) */
  useHandleAsStartIn: boolean;
}

const PICKER_ID = 'etsyprep-export';
const IDB_NAME = 'etsyprep-file-locations';
const IDB_STORE = 'locations';
const IDB_KEY = 'last-export-location';

let cachedRecord: StoredLocationRecord = {
  handle: null,
  folderName: null,
  useHandleAsStartIn: false,
};

const listeners = new Set<() => void>();

function notifyListeners(): void {
  listeners.forEach((fn) => fn());
}

function openLocationDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function loadStoredLocation(): Promise<void> {
  const db = await openLocationDb();
  if (!db) return;
  try {
    const record = await new Promise<StoredLocationRecord | null>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(IDB_KEY);
      req.onsuccess = () => resolve((req.result as StoredLocationRecord | undefined) ?? null);
      req.onerror = () => resolve(null);
    });
    if (record) {
      cachedRecord = {
        handle: record.handle ?? null,
        folderName: record.folderName ?? null,
        useHandleAsStartIn: Boolean(record.useHandleAsStartIn && record.handle),
      };
      notifyListeners();
    }
  } catch {
    // Ignore IDB read issues
  } finally {
    db.close();
  }
}

async function persistStoredLocation(next: StoredLocationRecord): Promise<void> {
  cachedRecord = next;
  notifyListeners();

  const db = await openLocationDb();
  if (!db) return;
  try {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(next, IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore IDB persistence issues (e.g., private browsing)
  } finally {
    db.close();
  }
}

// Preload stored handle immediately at module load so click handlers stay synchronous
// and never lose transient user activation before calling showSaveFilePicker / showDirectoryPicker.
if (typeof window !== 'undefined') {
  void loadStoredLocation();
}

export function supportsSaveFilePicker(): boolean {
  return typeof window !== 'undefined' && typeof (window as WindowWithFS).showSaveFilePicker === 'function';
}

export function supportsDirectoryPicker(): boolean {
  return typeof window !== 'undefined' && typeof (window as WindowWithFS).showDirectoryPicker === 'function';
}

export function getRememberedFolderName(): string | null {
  return cachedRecord.useHandleAsStartIn ? cachedRecord.folderName : null;
}

export function subscribeRememberedLocation(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getFileTypesForMime(
  mimeType: 'image/jpeg' | 'image/png' | 'application/zip'
): SaveFilePickerOptions['types'] {
  if (mimeType === 'application/zip') {
    return [{ description: 'ZIP Archive', accept: { 'application/zip': ['.zip'] } }];
  }
  if (mimeType === 'image/png') {
    return [{ description: 'PNG Image', accept: { 'image/png': ['.png'] } }];
  }
  return [{ description: 'JPEG Image', accept: { 'image/jpeg': ['.jpg', '.jpeg'] } }];
}

function isAbortError(err: unknown): boolean {
  return err instanceof DOMException
    ? err.name === 'AbortError'
    : typeof err === 'object' &&
        err !== null &&
        'name' in err &&
        (err as { name?: string }).name === 'AbortError';
}

/**
 * Opens the native OS Save As dialog immediately within the user's click gesture,
 * starting at the last used download location remembered by the app/browser.
 * Returns `'cancelled'` if the user cancels the dialog.
 */
export async function pickSaveFileTarget(
  suggestedName: string,
  mimeType: 'image/jpeg' | 'image/png' | 'application/zip'
): Promise<SaveFileTarget | 'cancelled'> {
  const win = window as WindowWithFS;
  if (typeof win.showSaveFilePicker !== 'function') {
    return { kind: 'fallback', filename: suggestedName };
  }

  const types = getFileTypesForMime(mimeType);
  const usedHandleStartIn = Boolean(cachedRecord.useHandleAsStartIn && cachedRecord.handle);

  const attemptPick = (useHandle: boolean) =>
    win.showSaveFilePicker!({
      id: PICKER_ID,
      suggestedName,
      startIn: useHandle && cachedRecord.handle ? cachedRecord.handle : 'downloads',
      types,
    });

  try {
    const handle = await attemptPick(usedHandleStartIn);
    // The user may have navigated to a different directory inside Save As; let Chrome's
    // shared PICKER_ID remember that newest directory rather than overriding with an older dir handle.
    if (usedHandleStartIn) {
      void persistStoredLocation({
        handle: null,
        folderName: null,
        useHandleAsStartIn: false,
      });
    }
    return { kind: 'handle', handle, filename: handle.name || suggestedName };
  } catch (err) {
    if (isAbortError(err)) return 'cancelled';

    // If a stored directory handle became stale (folder deleted/moved), clear it and retry once
    if (usedHandleStartIn) {
      void persistStoredLocation({
        handle: null,
        folderName: null,
        useHandleAsStartIn: false,
      });
      try {
        const handle = await attemptPick(false);
        return { kind: 'handle', handle, filename: handle.name || suggestedName };
      } catch (retryErr) {
        if (isAbortError(retryErr)) return 'cancelled';
      }
    }

    return { kind: 'fallback', filename: suggestedName };
  }
}

/**
 * Writes a rendered Blob to the file chosen in `pickSaveFileTarget` (or falls back to
 * standard browser download on unsupported browsers).
 */
export async function writeToSaveFileTarget(
  target: SaveFileTarget,
  blob: Blob
): Promise<void> {
  if (target.kind === 'handle') {
    const writable = await target.handle.createWritable();
    try {
      await writable.write(blob);
    } finally {
      await writable.close();
    }
    return;
  }

  triggerDownload(blob, target.filename);
}

/**
 * Opens the native OS Folder Picker immediately within the user's click gesture
 * (used for saving multiple individual files or choosing a default save folder),
 * starting at the last used download location and persisting the chosen folder handle.
 */
export async function pickSaveDirectoryTarget(): Promise<SaveDirectoryTarget | 'cancelled'> {
  const win = window as WindowWithFS;
  if (typeof win.showDirectoryPicker !== 'function') {
    return { kind: 'fallback' };
  }

  const usedHandleStartIn = Boolean(cachedRecord.useHandleAsStartIn && cachedRecord.handle);

  const attemptPick = (useHandle: boolean) =>
    win.showDirectoryPicker!({
      id: PICKER_ID,
      mode: 'readwrite',
      startIn: useHandle && cachedRecord.handle ? cachedRecord.handle : 'downloads',
    });

  try {
    const handle = await attemptPick(usedHandleStartIn);
    void persistStoredLocation({
      handle,
      folderName: handle.name,
      useHandleAsStartIn: true,
    });
    return { kind: 'handle', handle, folderName: handle.name };
  } catch (err) {
    if (isAbortError(err)) return 'cancelled';

    if (usedHandleStartIn) {
      void persistStoredLocation({
        handle: null,
        folderName: null,
        useHandleAsStartIn: false,
      });
      try {
        const handle = await attemptPick(false);
        void persistStoredLocation({
          handle,
          folderName: handle.name,
          useHandleAsStartIn: true,
        });
        return { kind: 'handle', handle, folderName: handle.name };
      } catch (retryErr) {
        if (isAbortError(retryErr)) return 'cancelled';
      }
    }

    return { kind: 'fallback' };
  }
}

/**
 * Writes a single file into a picked folder (or triggers a standard browser download on fallback).
 */
export async function writeFileToDirectoryTarget(
  target: SaveDirectoryTarget,
  filename: string,
  blob: Blob
): Promise<void> {
  if (target.kind === 'handle') {
    const fileHandle = await target.handle.getFileHandle(filename, { create: true });
    const writable = await fileHandle.createWritable();
    try {
      await writable.write(blob);
    } finally {
      await writable.close();
    }
    return;
  }

  triggerDownload(blob, filename);
}
