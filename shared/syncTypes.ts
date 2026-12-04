export type SyncScheduleMode = 'daily' | 'interval';

export interface LocalSyncConfig {
  folderPath: string;
  folderDisplayName: string;
  fileMask: string;
  scheduleEnabled: boolean;
  scheduleMode: SyncScheduleMode;
  scheduleTime: string; // HH:MM (24h), e.g. "06:00"
  intervalMinutes: number; // e.g. 15, 30, 60, 120, 240
  fetchOnStartup: boolean;
}

export interface LocalFileInfo {
  name: string;
  size: number;
  modifiedAt: string | null;
  parsedDateMs: number;
}

export interface LocalSyncStatus {
  isSyncing: boolean;
  lastSyncAt: string | null;
  lastSyncOk: boolean | null;
  lastError: string | null;
  lastFileName: string | null;
  lastFileModifiedAt: string | null;
  nextScheduledAt: string | null;
}

export const DEFAULT_LOCAL_SYNC_CONFIG: LocalSyncConfig = {
  folderPath: '',
  folderDisplayName: '',
  fileMask: '',
  scheduleEnabled: true,
  scheduleMode: 'daily',
  scheduleTime: '06:00',
  intervalMinutes: 60,
  fetchOnStartup: true,
};
