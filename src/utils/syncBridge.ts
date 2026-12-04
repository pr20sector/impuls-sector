import type {
  LocalFileInfo,
  LocalSyncConfig,
  LocalSyncStatus,
} from '../../shared/syncTypes';
import { loadDirectoryHandle, saveDirectoryHandle } from './indexedDb';

export type { LocalFileInfo, LocalSyncConfig, LocalSyncStatus };

export interface LoadedFolderWorkbook {
  buffer: ArrayBuffer;
  fileName: string;
  modifiedAt: string | null;
  loadedAt: string;
  totalCandidates: number;
}

export function isElectronRuntime(): boolean {
  return typeof window !== 'undefined' && Boolean(window.electronAPI?.isElectron);
}

function uint8ToArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

function matchesMask(fileName: string, mask: string): boolean {
  const trimmed = mask.trim();
  if (!trimmed) return true;
  if (trimmed.includes('*') || trimmed.includes('?')) {
    const escaped = trimmed
      .replace(/[.+^${}()|[\]\\]/g, '\\$&')
      .replace(/\*/g, '.*')
      .replace(/\?/g, '.');
    return new RegExp(`^${escaped}$`, 'i').test(fileName);
  }
  return fileName.toLowerCase().includes(trimmed.toLowerCase());
}

async function ensureDirHandlePermission(
  handle: FileSystemDirectoryHandle,
  requestIfNeeded: boolean
): Promise<boolean> {
  type HandleWithPerm = FileSystemDirectoryHandle & {
    queryPermission?: (opts: { mode: 'read' }) => Promise<'granted' | 'denied' | 'prompt'>;
    requestPermission?: (opts: { mode: 'read' }) => Promise<'granted' | 'denied' | 'prompt'>;
  };
  const h = handle as HandleWithPerm;
  if (typeof h.queryPermission !== 'function') return true;
  const state = await h.queryPermission({ mode: 'read' });
  if (state === 'granted') return true;
  if (requestIfNeeded && typeof h.requestPermission === 'function') {
    const next = await h.requestPermission({ mode: 'read' });
    return next === 'granted';
  }
  return false;
}

export async function fetchSyncConfigRemote(): Promise<LocalSyncConfig> {
  if (isElectronRuntime() && window.electronAPI) {
    return window.electronAPI.syncGetConfig();
  }
  const res = await fetch('/api/sync/config');
  if (!res.ok) {
    throw new Error('Не удалось загрузить настройки папки 1С.');
  }
  return (await res.json()) as LocalSyncConfig;
}

export async function saveSyncConfigRemote(
  cfg: Partial<LocalSyncConfig>
): Promise<LocalSyncConfig> {
  if (isElectronRuntime() && window.electronAPI) {
    return window.electronAPI.syncSaveConfig(cfg);
  }
  const res = await fetch('/api/sync/config', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(cfg),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Не удалось сохранить настройки папки 1С.');
  }
  return (await res.json()) as LocalSyncConfig;
}

export async function fetchSyncStatusRemote(): Promise<LocalSyncStatus> {
  if (isElectronRuntime() && window.electronAPI) {
    return window.electronAPI.syncGetStatus();
  }
  const res = await fetch('/api/sync/status');
  if (!res.ok) {
    throw new Error('Не удалось получить статус расписания.');
  }
  return (await res.json()) as LocalSyncStatus;
}

export async function selectLocalFolder(): Promise<{
  mode: 'electron' | 'browser-handle' | 'fallback-needed' | 'canceled';
  config?: LocalSyncConfig;
  dirHandle?: FileSystemDirectoryHandle;
}> {
  if (isElectronRuntime() && window.electronAPI) {
    const res = await window.electronAPI.syncSelectFolder();
    if (res.canceled || !res.config) {
      return { mode: 'canceled' };
    }
    return { mode: 'electron', config: res.config };
  }

  if (typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function') {
    try {
      const dirHandle = await window.showDirectoryPicker({
        id: 'puls_biznesa_1c_folder',
        mode: 'read',
      });
      await saveDirectoryHandle(dirHandle);
      const saved = await saveSyncConfigRemote({
        folderPath: dirHandle.name,
        folderDisplayName: dirHandle.name,
      });
      return { mode: 'browser-handle', config: saved, dirHandle };
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return { mode: 'canceled' };
      }
      // SecurityError in restricted iframe -> caller can fallback to webkitdirectory or manual path
      return { mode: 'fallback-needed' };
    }
  }

  return { mode: 'fallback-needed' };
}

export async function clearSavedBrowserFolderHandle(): Promise<void> {
  await saveDirectoryHandle(null);
}

async function scanBrowserDirHandle(
  handle: FileSystemDirectoryHandle,
  fileMask: string,
  requestPermission: boolean
): Promise<{ files: LocalFileInfo[]; newestFileObj: File | null }> {
  const allowed = await ensureDirHandlePermission(handle, requestPermission);
  if (!allowed) {
    throw new Error('Нет разрешения на чтение выбранной папки в браузере.');
  }

  type DirEntries = FileSystemDirectoryHandle & {
    values: () => AsyncIterable<FileSystemHandle>;
  };

  const candidates: Array<{ info: LocalFileInfo; file: File }> = [];
  for await (const entry of (handle as DirEntries).values()) {
    if (entry.kind !== 'file') continue;
    const name = entry.name;
    if (name.startsWith('~$') || !/\.pbs$/i.test(name)) continue;
    if (!matchesMask(name, fileMask)) continue;

    const fileHandle = entry as FileSystemFileHandle;
    const file = await fileHandle.getFile();
    candidates.push({
      file,
      info: {
        name: file.name,
        size: file.size,
        modifiedAt: file.lastModified ? new Date(file.lastModified).toISOString() : null,
        parsedDateMs: file.lastModified || 0,
      },
    });
  }

  candidates.sort(
    (a, b) => b.info.parsedDateMs - a.info.parsedDateMs || b.info.name.localeCompare(a.info.name)
  );

  return {
    files: candidates.map((c) => c.info),
    newestFileObj: candidates[0]?.file ?? null,
  };
}

export async function scanLocalFolderFiles(
  cfg: LocalSyncConfig,
  requestBrowserPerm = true
): Promise<{
  ok: boolean;
  files: LocalFileInfo[];
  newestFile: LocalFileInfo | null;
  error?: string;
}> {
  if (isElectronRuntime() && window.electronAPI) {
    const res = await window.electronAPI.syncScanFolder(cfg.folderPath);
    return {
      ok: res.ok,
      files: res.files ?? [],
      newestFile: res.newestFile ?? null,
      error: res.error,
    };
  }

  // Try persisted browser FileSystemDirectoryHandle first
  const browserHandle = await loadDirectoryHandle();
  if (browserHandle && (!cfg.folderPath || cfg.folderPath === browserHandle.name)) {
    try {
      const scanned = await scanBrowserDirHandle(
        browserHandle,
        cfg.fileMask,
        requestBrowserPerm
      );
      return {
        ok: true,
        files: scanned.files,
        newestFile: scanned.files[0] ?? null,
      };
    } catch (err) {
      return {
        ok: false,
        files: [],
        newestFile: null,
        error: err instanceof Error ? err.message : 'Не удалось прочитать папку.',
      };
    }
  }

  // Otherwise scan via local Node server path
  const res = await fetch('/api/sync/scan', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ folderPath: cfg.folderPath }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    files?: LocalFileInfo[];
    newestFile?: LocalFileInfo | null;
    error?: string;
  };
  if (!res.ok || !data.ok) {
    return {
      ok: false,
      files: [],
      newestFile: null,
      error: data.error || `HTTP ${res.status}`,
    };
  }
  return {
    ok: true,
    files: data.files ?? [],
    newestFile: data.newestFile ?? null,
  };
}

export async function readLatestFromLocalFolder(
  cfg: LocalSyncConfig,
  requestBrowserPerm = true
): Promise<LoadedFolderWorkbook> {
  if (isElectronRuntime() && window.electronAPI) {
    const res = await window.electronAPI.syncReadLatest(cfg.folderPath);
    if (!res.ok || !res.buffer || !res.fileName) {
      throw new Error(res.error || 'Не удалось прочитать файл .pbs из папки.');
    }
    return {
      buffer: uint8ToArrayBuffer(res.buffer),
      fileName: res.fileName,
      modifiedAt: res.modifiedAt ?? null,
      loadedAt: res.loadedAt ?? new Date().toISOString(),
      totalCandidates: res.totalCandidates ?? 1,
    };
  }

  const browserHandle = await loadDirectoryHandle();
  if (browserHandle && (!cfg.folderPath || cfg.folderPath === browserHandle.name)) {
    const scanned = await scanBrowserDirHandle(
      browserHandle,
      cfg.fileMask,
      requestBrowserPerm
    );
    if (!scanned.newestFileObj) {
      throw new Error(`В папке «${browserHandle.name}» не найдено файлов .pbs.`);
    }
    const buffer = await scanned.newestFileObj.arrayBuffer();
    return {
      buffer,
      fileName: scanned.newestFileObj.name,
      modifiedAt: scanned.newestFileObj.lastModified
        ? new Date(scanned.newestFileObj.lastModified).toISOString()
        : null,
      loadedAt: new Date().toISOString(),
      totalCandidates: scanned.files.length,
    };
  }

  const res = await fetch('/api/sync/read-latest', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ folderPath: cfg.folderPath }),
  });

  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || `Ошибка чтения папки (${res.status})`);
  }

  const buffer = await res.arrayBuffer();
  const rawName = res.headers.get('X-File-Name');
  return {
    buffer,
    fileName: rawName ? decodeURIComponent(rawName) : 'Puls_Biznesa.pbs',
    modifiedAt: res.headers.get('X-File-Modified-At') || null,
    loadedAt: res.headers.get('X-Loaded-At') || new Date().toISOString(),
    totalCandidates: Number(res.headers.get('X-Total-Candidates') || 1),
  };
}

export function subscribeFolderAutoSync(
  onUpdated: (workbook: LoadedFolderWorkbook) => void,
  onError?: (message: string) => void
): () => void {
  if (isElectronRuntime() && window.electronAPI) {
    const offOk = window.electronAPI.onSyncAutoUpdated((payload) => {
      onUpdated({
        buffer: uint8ToArrayBuffer(payload.buffer),
        fileName: payload.fileName,
        modifiedAt: payload.modifiedAt,
        loadedAt: payload.loadedAt,
        totalCandidates: 1,
      });
    });
    const offErr = window.electronAPI.onSyncAutoError((msg) => {
      onError?.(msg);
    });
    return () => {
      offOk();
      offErr();
    };
  }

  if (typeof EventSource === 'undefined') {
    return () => {};
  }

  const es = new EventSource('/api/sync/events');
  es.addEventListener('sync-auto-updated', async () => {
    try {
      const cfg = await fetchSyncConfigRemote();
      if (!cfg.folderPath) return;
      const latest = await readLatestFromLocalFolder(cfg, false);
      onUpdated(latest);
    } catch {
      // ignore background error
    }
  });
  es.addEventListener('sync-auto-error', (evt) => {
    try {
      const parsed = JSON.parse((evt as MessageEvent<string>).data) as { message?: string };
      if (parsed.message) onError?.(parsed.message);
    } catch {
      // ignore
    }
  });

  return () => {
    es.close();
  };
}
