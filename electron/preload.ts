import { contextBridge, ipcRenderer } from 'electron';
import type {
  LocalFileInfo,
  LocalSyncConfig,
  LocalSyncStatus,
} from '../shared/syncTypes';

export interface ElectronSyncReadResult {
  ok: boolean;
  buffer?: Uint8Array;
  fileName?: string;
  modifiedAt?: string | null;
  loadedAt?: string;
  fileSize?: number;
  totalCandidates?: number;
  error?: string;
}

export interface ElectronSyncScanResult {
  ok: boolean;
  files?: LocalFileInfo[];
  newestFile?: LocalFileInfo | null;
  error?: string;
}

export interface ElectronFolderSelectResult {
  canceled: boolean;
  config?: LocalSyncConfig;
}

export interface ElectronAutoSyncPayload {
  buffer: Uint8Array;
  fileName: string;
  modifiedAt: string | null;
  loadedAt: string;
  fileSize: number;
}

const electronAPI = {
  isElectron: true as const,
  syncGetConfig: (): Promise<LocalSyncConfig> =>
    ipcRenderer.invoke('sync:get-config') as Promise<LocalSyncConfig>,
  syncSaveConfig: (payload: Partial<LocalSyncConfig>): Promise<LocalSyncConfig> =>
    ipcRenderer.invoke('sync:save-config', payload) as Promise<LocalSyncConfig>,
  syncSelectFolder: (): Promise<ElectronFolderSelectResult> =>
    ipcRenderer.invoke('sync:select-folder') as Promise<ElectronFolderSelectResult>,
  syncGetStatus: (): Promise<LocalSyncStatus> =>
    ipcRenderer.invoke('sync:get-status') as Promise<LocalSyncStatus>,
  syncScanFolder: (folderPath?: string): Promise<ElectronSyncScanResult> =>
    ipcRenderer.invoke('sync:scan-folder', folderPath) as Promise<ElectronSyncScanResult>,
  syncReadLatest: (folderPath?: string): Promise<ElectronSyncReadResult> =>
    ipcRenderer.invoke('sync:read-latest', folderPath) as Promise<ElectronSyncReadResult>,
  onSyncAutoUpdated: (callback: (payload: ElectronAutoSyncPayload) => void): (() => void) => {
    const handler = (_event: unknown, payload: unknown) => {
      callback(payload as ElectronAutoSyncPayload);
    };
    ipcRenderer.on('sync:auto-updated', handler);
    return () => {
      ipcRenderer.removeListener('sync:auto-updated', handler);
    };
  },
  onSyncAutoError: (callback: (message: string) => void): (() => void) => {
    const handler = (_event: unknown, message: unknown) => {
      callback(String(message ?? 'Ошибка плановой проверки папки 1С'));
    };
    ipcRenderer.on('sync:auto-error', handler);
    return () => {
      ipcRenderer.removeListener('sync:auto-error', handler);
    };
  },
};

contextBridge.exposeInMainWorld('electronAPI', electronAPI);
