import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  Menu,
  nativeImage,
  Tray,
} from 'electron';
import fs from 'fs';
import path from 'path';
import { LocalFolderSyncService } from '../shared/localSyncService';
import { LocalSyncConfig } from '../shared/syncTypes';

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let isQuitting = false;


function resolveAppIconPath(): string | undefined {
  const candidates = [
    path.join(process.cwd(), 'resources', 'iconFind.ico'),
    path.join(__dirname, '..', '..', 'resources', 'iconFind.ico'),
    path.join(process.cwd(), 'resources', 'icon.png'),
    path.join(__dirname, '..', '..', 'resources', 'icon.png'),
  ];

  return candidates.find((p) => fs.existsSync(p));
}

let syncService: LocalFolderSyncService;

function registerIpcHandlers(): void {
  ipcMain.handle('sync:get-config', () => {
    return syncService.getConfig();
  });

  ipcMain.handle('sync:save-config', (_event, payload: unknown) => {
    return syncService.saveConfig((payload ?? {}) as Partial<LocalSyncConfig>);
  });

  ipcMain.handle('sync:select-folder', async () => {
    const current = syncService.getConfig();
    const options = {
      title: 'Выберите папку на ПК с выгрузкой 1С (.pbs)',
      defaultPath: current.folderPath || undefined,
      properties: ['openDirectory'] as Array<'openDirectory'>,
    };
    const result = mainWindow
      ? await dialog.showOpenDialog(mainWindow, options)
      : await dialog.showOpenDialog(options);

    if (result.canceled || result.filePaths.length === 0) {
      return { canceled: true };
    }

    const selectedPath = result.filePaths[0];
    const updated = syncService.saveConfig({
      folderPath: selectedPath,
      folderDisplayName: path.basename(selectedPath) || selectedPath,
    });
    return { canceled: false, config: updated };
  });

  ipcMain.handle('sync:get-status', () => {
    return syncService.getStatus();
  });

  ipcMain.handle('sync:scan-folder', async (_event, folderPathArg: unknown) => {
    try {
      const overridePath =
        typeof folderPathArg === 'string' && folderPathArg.trim().length > 0
          ? folderPathArg
          : undefined;
      const files = await syncService.listFolderFiles(overridePath);
      return {
        ok: true,
        files,
        newestFile: files[0] ?? null,
      };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Не удалось прочитать папку 1С.',
      };
    }
  });

  ipcMain.handle('sync:read-latest', async (_event, folderPathArg: unknown) => {
    try {
      const overridePath =
        typeof folderPathArg === 'string' && folderPathArg.trim().length > 0
          ? folderPathArg
          : undefined;
      const result = await syncService.readLatestFile(overridePath);
      return {
        ok: true,
        buffer: new Uint8Array(result.buffer),
        fileName: result.fileName,
        modifiedAt: result.modifiedAt,
        loadedAt: result.loadedAt,
        fileSize: result.fileSize,
        totalCandidates: result.totalCandidates,
      };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Не удалось загрузить файл .pbs.',
      };
    }
  });
}

function createMainWindow(): void {
  const iconPath = resolveAppIconPath();
  const iconImg = iconPath ? nativeImage.createFromPath(iconPath) : undefined;

  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1080,
    minHeight: 700,
    title: 'Пульс Бизнеса — Интеграция с 1С',
    icon: iconImg,
    backgroundColor: '#070B14',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

  mainWindow.on('close', (event) => {
    if (!isQuitting && tray) {
      (event as { preventDefault: () => void }).preventDefault();
      mainWindow?.hide();
    }
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (!app.isPackaged && devUrl) {
    void mainWindow.loadURL(devUrl);
  } else {
    const prodHtml = path.join(__dirname, '..', '..', 'dist', 'index.html');
    void mainWindow.loadFile(prodHtml);
  }
}

function setupTray(): void {
  const iconPath = resolveAppIconPath();
  if (!iconPath) return;
  const img = nativeImage.createFromPath(iconPath).resize({ width: 20, height: 20 });
  tray = new Tray(img);
  tray.setToolTip('ПУЛЬС БИЗНЕСА — Интеграция с 1С');

  const menu = Menu.buildFromTemplate([
    {
      label: 'Открыть Пульс бизнеса',
      click: () => {
        mainWindow?.show();
        mainWindow?.focus();
      },
    },
    {
      label: 'Обновить данные из папки 1С',
      click: async () => {
        try {
          const result = await syncService.readLatestFile();
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('sync:auto-updated', {
              buffer: new Uint8Array(result.buffer),
              fileName: result.fileName,
              modifiedAt: result.modifiedAt,
              loadedAt: result.loadedAt,
              fileSize: result.fileSize,
            });
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Ошибка чтения папки 1С';
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('sync:auto-error', msg);
          }
        }
      },
    },
    { type: 'separator' },
    {
      label: 'Выход',
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(menu);
  tray.on('double-click', () => {
    mainWindow?.show();
    mainWindow?.focus();
  });
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });

  void app.whenReady().then(() => {
    Menu.setApplicationMenu(null);

    const userDataDir = app.getPath('userData');
    syncService = new LocalFolderSyncService(userDataDir);

    registerIpcHandlers();
    createMainWindow();
    setupTray();

    syncService.startScheduler(
      (result) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('sync:auto-updated', {
            buffer: new Uint8Array(result.buffer),
            fileName: result.fileName,
            modifiedAt: result.modifiedAt,
            loadedAt: result.loadedAt,
            fileSize: result.fileSize,
          });
        }
      },
      (message) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('sync:auto-error', message);
        }
      }
    );
  });

  app.on('before-quit', () => {
    isQuitting = true;
    syncService?.stopScheduler();
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin' && !tray) {
      app.quit();
    }
  });
}
