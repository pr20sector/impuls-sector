import type {
  LocalFileInfo,
  LocalSyncConfig,
  LocalSyncStatus,
} from '../../shared/syncTypes';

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

export interface ElectronAPI {
  isElectron: true;
  syncGetConfig: () => Promise<LocalSyncConfig>;
  syncSaveConfig: (payload: Partial<LocalSyncConfig>) => Promise<LocalSyncConfig>;
  syncSelectFolder: () => Promise<ElectronFolderSelectResult>;
  syncGetStatus: () => Promise<LocalSyncStatus>;
  syncScanFolder: (folderPath?: string) => Promise<ElectronSyncScanResult>;
  syncReadLatest: (folderPath?: string) => Promise<ElectronSyncReadResult>;
  onSyncAutoUpdated: (callback: (payload: ElectronAutoSyncPayload) => void) => () => void;
  onSyncAutoError: (callback: (message: string) => void) => () => void;
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
    showDirectoryPicker?: (options?: {
      id?: string;
      mode?: 'read' | 'readwrite';
    }) => Promise<FileSystemDirectoryHandle>;
  }
}
