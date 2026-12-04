import fs from 'fs';
import path from 'path';
import {
  DEFAULT_LOCAL_SYNC_CONFIG,
  LocalFileInfo,
  LocalSyncConfig,
  LocalSyncStatus,
} from './syncTypes.ts';

const CONFIG_FILE_NAME = 'sync-config.json';
const MAX_WORKBOOK_BYTES = 60 * 1024 * 1024; // 60 MB safety cap

function ensureDir(dirPath: string): void {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true, mode: 0o700 });
  }
}

function writeFileAtomic(targetPath: string, data: string): void {
  const dir = path.dirname(targetPath);
  ensureDir(dir);
  const tmpPath = `${targetPath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, data, 'utf8');
  fs.renameSync(tmpPath, targetPath);
}

function extractDateMsFromFilename(fileName: string): number {
  const yyyymmdd = fileName.match(/(20\d{2})[-_.]?(\d{2})[-_.]?(\d{2})/);
  if (yyyymmdd) {
    const year = Number(yyyymmdd[1]);
    const month = Number(yyyymmdd[2]);
    const day = Number(yyyymmdd[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return new Date(year, month - 1, day, 12, 0, 0).getTime();
    }
  }
  const ddmmyyyy = fileName.match(/(\d{2})[._-](\d{2})[._-](20\d{2})/);
  if (ddmmyyyy) {
    const day = Number(ddmmyyyy[1]);
    const month = Number(ddmmyyyy[2]);
    const year = Number(ddmmyyyy[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return new Date(year, month - 1, day, 12, 0, 0).getTime();
    }
  }
  return 0;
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

export function getLocalTodayDateStr(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function computeNextScheduledAt(
  cfg: LocalSyncConfig,
  lastScheduledRunDate: string | null,
  lastIntervalRunMs: number | null,
  now = new Date()
): string | null {
  if (!cfg.scheduleEnabled) return null;

  if (cfg.scheduleMode === 'interval') {
    const intervalMin = Math.max(1, Math.min(1440, Number(cfg.intervalMinutes) || 60));
    const baseMs = lastIntervalRunMs ?? now.getTime();
    return new Date(baseMs + intervalMin * 60 * 1000).toISOString();
  }

  const match = cfg.scheduleTime.match(/^([01]\d|2[0-3]):([0-5]\d)$/);
  if (!match) return null;
  const targetHour = Number(match[1]);
  const targetMinute = Number(match[2]);

  const candidate = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    targetHour,
    targetMinute,
    0,
    0
  );

  const todayStr = getLocalTodayDateStr(now);
  if (candidate.getTime() <= now.getTime() || lastScheduledRunDate === todayStr) {
    candidate.setDate(candidate.getDate() + 1);
  }
  return candidate.toISOString();
}

export function sanitizeSyncConfig(
  input: Partial<LocalSyncConfig>,
  existing: LocalSyncConfig
): LocalSyncConfig {
  const folderPath = String(input.folderPath ?? existing.folderPath ?? '').trim();
  const folderDisplayName =
    String(input.folderDisplayName ?? existing.folderDisplayName ?? '').trim() ||
    (folderPath ? path.basename(folderPath) || folderPath : '');
  const fileMask = String(input.fileMask ?? existing.fileMask ?? '').trim();
  const scheduleEnabled =
    typeof input.scheduleEnabled === 'boolean'
      ? input.scheduleEnabled
      : existing.scheduleEnabled;
  const scheduleMode =
    input.scheduleMode === 'interval' || input.scheduleMode === 'daily'
      ? input.scheduleMode
      : existing.scheduleMode;
  const rawTime = String(input.scheduleTime ?? existing.scheduleTime ?? '06:00').trim();
  const scheduleTime = /^([01]\d|2[0-3]):[0-5]\d$/.test(rawTime) ? rawTime : '06:00';
  const rawInterval = Number(input.intervalMinutes ?? existing.intervalMinutes ?? 60);
  const intervalMinutes = Number.isFinite(rawInterval)
    ? Math.max(1, Math.min(1440, Math.round(rawInterval)))
    : 60;
  const fetchOnStartup =
    typeof input.fetchOnStartup === 'boolean'
      ? input.fetchOnStartup
      : existing.fetchOnStartup;

  return {
    folderPath,
    folderDisplayName,
    fileMask,
    scheduleEnabled,
    scheduleMode,
    scheduleTime,
    intervalMinutes,
    fetchOnStartup,
  };
}

export interface LocalFileReadResult {
  buffer: Buffer;
  fileName: string;
  modifiedAt: string | null;
  loadedAt: string;
  fileSize: number;
  totalCandidates: number;
}

export class LocalFolderSyncService {
  private readonly configPath: string;
  private isSyncing = false;
  private lastSyncAt: string | null = null;
  private lastSyncOk: boolean | null = null;
  private lastError: string | null = null;
  private lastFileName: string | null = null;
  private lastFileModifiedAt: string | null = null;
  private lastScheduledRunDate: string | null = null;
  private lastIntervalRunMs: number | null = null;
  private schedulerTimer: NodeJS.Timeout | null = null;

  constructor(dataDir: string) {
    const resolvedDir = path.resolve(dataDir);
    ensureDir(resolvedDir);
    this.configPath = path.resolve(resolvedDir, CONFIG_FILE_NAME);
  }

  getConfig(): LocalSyncConfig {
    try {
      if (!fs.existsSync(this.configPath)) {
        return { ...DEFAULT_LOCAL_SYNC_CONFIG };
      }
      const raw = fs.readFileSync(this.configPath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<LocalSyncConfig>;
      return sanitizeSyncConfig(parsed, DEFAULT_LOCAL_SYNC_CONFIG);
    } catch {
      return { ...DEFAULT_LOCAL_SYNC_CONFIG };
    }
  }

  saveConfig(input: Partial<LocalSyncConfig>): LocalSyncConfig {
    const existing = this.getConfig();
    const next = sanitizeSyncConfig(input, existing);
    writeFileAtomic(this.configPath, JSON.stringify(next, null, 2));
    return next;
  }

  getStatus(): LocalSyncStatus {
    const cfg = this.getConfig();
    return {
      isSyncing: this.isSyncing,
      lastSyncAt: this.lastSyncAt,
      lastSyncOk: this.lastSyncOk,
      lastError: this.lastError,
      lastFileName: this.lastFileName,
      lastFileModifiedAt: this.lastFileModifiedAt,
      nextScheduledAt: computeNextScheduledAt(
        cfg,
        this.lastScheduledRunDate,
        this.lastIntervalRunMs
      ),
    };
  }

  async listFolderFiles(overrideFolderPath?: string): Promise<LocalFileInfo[]> {
    const cfg = this.getConfig();
    const targetDir = (overrideFolderPath ?? cfg.folderPath).trim();
    if (!targetDir) {
      throw new Error('Папка на ПК не выбрана. Укажите путь к папке с выгрузкой .pbs.');
    }

    const resolvedDir = path.resolve(targetDir);
    if (!fs.existsSync(resolvedDir)) {
      throw new Error(`Папка не найдена: ${resolvedDir}`);
    }
    const dirStat = await fs.promises.stat(resolvedDir);
    if (!dirStat.isDirectory()) {
      throw new Error(`Указанный путь не является папкой: ${resolvedDir}`);
    }

    const entries = await fs.promises.readdir(resolvedDir, { withFileTypes: true });
    const files: LocalFileInfo[] = [];

    for (const entry of entries) {
      if (!entry.isFile()) continue;
      const name = entry.name;
      if (name.startsWith('~$')) continue;
      if (!/\.pbs$/i.test(name)) continue;
      if (!matchesMask(name, cfg.fileMask)) continue;

      const fullPath = path.resolve(resolvedDir, name);
      if (!fullPath.startsWith(resolvedDir + path.sep)) continue;

      const stat = await fs.promises.stat(fullPath);
      const parsedDateMs =
        stat.mtimeMs > 0 ? stat.mtimeMs : extractDateMsFromFilename(name);
      files.push({
        name,
        size: stat.size,
        modifiedAt: stat.mtime ? stat.mtime.toISOString() : null,
        parsedDateMs,
      });
    }

    files.sort((a, b) => b.parsedDateMs - a.parsedDateMs || b.name.localeCompare(a.name));
    return files;
  }

  async readLatestFile(overrideFolderPath?: string): Promise<LocalFileReadResult> {
    if (this.isSyncing) {
      throw new Error('Проверка папки уже выполняется.');
    }

    this.isSyncing = true;
    try {
      const cfg = this.getConfig();
      const targetDir = (overrideFolderPath ?? cfg.folderPath).trim();
      const files = await this.listFolderFiles(targetDir);

      if (files.length === 0) {
        throw new Error(
          `В папке «${targetDir}» не найдено файлов выгрузки (.pbs)${
            cfg.fileMask ? ` по маске «${cfg.fileMask}»` : ''
          }.`
        );
      }

      const newest = files[0];
      const resolvedDir = path.resolve(targetDir);
      const safeFileName = path.basename(newest.name);
      const fullPath = path.resolve(resolvedDir, safeFileName);
      if (!fullPath.startsWith(resolvedDir + path.sep)) {
        throw new Error('Недопустимый путь к файлу.');
      }

      const stat = await fs.promises.stat(fullPath);
      if (stat.size > MAX_WORKBOOK_BYTES) {
        throw new Error('Размер файла превышает допустимый лимит 60 МБ.');
      }
      if (stat.size === 0) {
        throw new Error(`Файл «${safeFileName}» пуст.`);
      }

      const buffer = await fs.promises.readFile(fullPath);
      const loadedAt = new Date().toISOString();

      this.lastSyncAt = loadedAt;
      this.lastSyncOk = true;
      this.lastError = null;
      this.lastFileName = safeFileName;
      this.lastFileModifiedAt = newest.modifiedAt;
      this.lastIntervalRunMs = Date.now();

      return {
        buffer,
        fileName: safeFileName,
        modifiedAt: newest.modifiedAt,
        loadedAt,
        fileSize: buffer.length,
        totalCandidates: files.length,
      };
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Не удалось прочитать файл из папки 1С.';
      this.lastSyncAt = new Date().toISOString();
      this.lastSyncOk = false;
      this.lastError = msg;
      throw new Error(msg);
    } finally {
      this.isSyncing = false;
    }
  }

  startScheduler(
    onAutoSyncSuccess: (result: LocalFileReadResult) => void,
    onAutoSyncError?: (message: string) => void
  ): void {
    if (this.schedulerTimer) {
      clearInterval(this.schedulerTimer);
    }

    const tick = async () => {
      const cfg = this.getConfig();
      if (!cfg.scheduleEnabled || !cfg.folderPath.trim() || this.isSyncing) {
        return;
      }

      const now = new Date();
      let shouldRun = false;

      if (cfg.scheduleMode === 'interval') {
        const intervalMs = Math.max(1, cfg.intervalMinutes) * 60 * 1000;
        if (this.lastIntervalRunMs === null) {
          this.lastIntervalRunMs = now.getTime();
        } else if (now.getTime() - this.lastIntervalRunMs >= intervalMs) {
          shouldRun = true;
        }
      } else {
        const todayStr = getLocalTodayDateStr(now);
        if (this.lastScheduledRunDate !== todayStr) {
          const match = cfg.scheduleTime.match(/^([01]\d|2[0-3]):([0-5]\d)$/);
          if (match) {
            const targetHour = Number(match[1]);
            const targetMin = Number(match[2]);
            if (now.getHours() === targetHour && now.getMinutes() === targetMin) {
              this.lastScheduledRunDate = todayStr;
              shouldRun = true;
            }
          }
        }
      }

      if (!shouldRun) return;

      try {
        const result = await this.readLatestFile();
        onAutoSyncSuccess(result);
      } catch (err) {
        this.lastIntervalRunMs = Date.now();
        const msg = err instanceof Error ? err.message : 'Ошибка плановой проверки папки 1С';
        onAutoSyncError?.(msg);
      }
    };

    this.schedulerTimer = setInterval(() => {
      void tick();
    }, 15000);
  }

  stopScheduler(): void {
    if (this.schedulerTimer) {
      clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
  }
}
