import {
  DEFAULT_LOCAL_SYNC_CONFIG,
  LocalSyncConfig,
} from '../../shared/syncTypes';
import { StoredPayload } from '../types/bi';

const DB_NAME = 'PulsBiznesaDB';
const DB_VERSION = 1;
const STORE_DATASET = 'datasets';
const STORE_SETTINGS = 'settings';
const DATASET_KEY = 'latest_snapshot';
const SYNC_CONFIG_KEY = 'local_sync_config';
const DIR_HANDLE_KEY = 'local_dir_handle';

let memoryDatasetFallback: StoredPayload | null = null;
let memorySyncConfigFallback: LocalSyncConfig | null = null;
let memoryDirHandleFallback: FileSystemDirectoryHandle | null = null;

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_DATASET)) {
        db.createObjectStore(STORE_DATASET);
      }
      if (!db.objectStoreNames.contains(STORE_SETTINGS)) {
        db.createObjectStore(STORE_SETTINGS);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB open error'));
  });
}

export async function saveDatasetToStorage(payload: StoredPayload): Promise<void> {
  memoryDatasetFallback = payload;
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_DATASET, 'readwrite');
      const store = tx.objectStore(STORE_DATASET);
      store.put(payload, DATASET_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Fallback already stored in memoryDatasetFallback
  }
}

export async function loadDatasetFromStorage(): Promise<StoredPayload | null> {
  try {
    const db = await openDatabase();
    const result = await new Promise<StoredPayload | null>((resolve, reject) => {
      const tx = db.transaction(STORE_DATASET, 'readonly');
      const store = tx.objectStore(STORE_DATASET);
      const req = store.get(DATASET_KEY);
      req.onsuccess = () => resolve((req.result as StoredPayload) ?? null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return result ?? memoryDatasetFallback;
  } catch {
    return memoryDatasetFallback;
  }
}

export async function clearDatasetStorage(): Promise<void> {
  memoryDatasetFallback = null;
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_DATASET, 'readwrite');
      const store = tx.objectStore(STORE_DATASET);
      store.delete(DATASET_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // ignore
  }
}

export { DEFAULT_LOCAL_SYNC_CONFIG };

export async function saveSyncConfig(config: LocalSyncConfig): Promise<void> {
  memorySyncConfigFallback = config;
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_SETTINGS, 'readwrite');
      const store = tx.objectStore(STORE_SETTINGS);
      store.put(config, SYNC_CONFIG_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // fallback in memory
  }
}

export async function loadSyncConfig(): Promise<LocalSyncConfig> {
  try {
    const db = await openDatabase();
    const result = await new Promise<Partial<LocalSyncConfig> | null>((resolve, reject) => {
      const tx = db.transaction(STORE_SETTINGS, 'readonly');
      const store = tx.objectStore(STORE_SETTINGS);
      const req = store.get(SYNC_CONFIG_KEY);
      req.onsuccess = () => resolve((req.result as Partial<LocalSyncConfig>) ?? null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (!result) return memorySyncConfigFallback ?? { ...DEFAULT_LOCAL_SYNC_CONFIG };
    return {
      ...DEFAULT_LOCAL_SYNC_CONFIG,
      ...result,
    };
  } catch {
    return memorySyncConfigFallback ?? { ...DEFAULT_LOCAL_SYNC_CONFIG };
  }
}

export async function saveDirectoryHandle(
  handle: FileSystemDirectoryHandle | null
): Promise<void> {
  memoryDirHandleFallback = handle;
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_SETTINGS, 'readwrite');
      const store = tx.objectStore(STORE_SETTINGS);
      if (handle) {
        store.put(handle, DIR_HANDLE_KEY);
      } else {
        store.delete(DIR_HANDLE_KEY);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // ignore
  }
}

export async function loadDirectoryHandle(): Promise<FileSystemDirectoryHandle | null> {
  try {
    const db = await openDatabase();
    const result = await new Promise<FileSystemDirectoryHandle | null>((resolve, reject) => {
      const tx = db.transaction(STORE_SETTINGS, 'readonly');
      const store = tx.objectStore(STORE_SETTINGS);
      const req = store.get(DIR_HANDLE_KEY);
      req.onsuccess = () => resolve((req.result as FileSystemDirectoryHandle) ?? null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return result ?? memoryDirHandleFallback;
  } catch {
    return memoryDirHandleFallback;
  }
}
