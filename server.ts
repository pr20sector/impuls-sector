import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { LocalFolderSyncService } from './shared/localSyncService.ts';
import { LocalSyncConfig } from './shared/syncTypes.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(__dirname, '.data');

const syncService = new LocalFolderSyncService(DATA_DIR);
const sseClients = new Set<Response>();

function broadcastSse(event: string, data: unknown): void {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(payload);
    } catch {
      sseClients.delete(res);
    }
  }
}

syncService.startScheduler(
  (result) => {
    broadcastSse('sync-auto-updated', {
      fileName: result.fileName,
      modifiedAt: result.modifiedAt,
      loadedAt: result.loadedAt,
      fileSize: result.fileSize,
    });
  },
  (message) => {
    broadcastSse('sync-auto-error', { message });
  }
);

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/sync/events', (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();
    sseClients.add(res);

    const keepAlive = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(keepAlive);
        sseClients.delete(res);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(keepAlive);
      sseClients.delete(res);
    });
  });

  app.get('/api/sync/config', (_req: Request, res: Response) => {
    res.json(syncService.getConfig());
  });

  app.post('/api/sync/config', (req: Request, res: Response) => {
    try {
      const body = req.body as Partial<LocalSyncConfig>;
      if (!body || typeof body !== 'object') {
        res.status(400).json({ error: 'Некорректное тело запроса.' });
        return;
      }
      const saved = syncService.saveConfig(body);
      res.json(saved);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Ошибка сохранения настроек папки 1С.',
      });
    }
  });

  app.get('/api/sync/status', (_req: Request, res: Response) => {
    res.json(syncService.getStatus());
  });

  app.post('/api/sync/scan', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as { folderPath?: string };
      const files = await syncService.listFolderFiles(
        typeof body.folderPath === 'string' && body.folderPath.trim().length > 0
          ? body.folderPath
          : undefined
      );
      res.json({
        ok: true,
        files,
        newestFile: files[0] ?? null,
      });
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Не удалось прочитать папку 1С.',
      });
    }
  });

  app.post('/api/sync/read-latest', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as { folderPath?: string };
      const result = await syncService.readLatestFile(
        typeof body.folderPath === 'string' && body.folderPath.trim().length > 0
          ? body.folderPath
          : undefined
      );

      res.setHeader('Content-Type', 'application/octet-stream');
      res.setHeader('X-File-Name', encodeURIComponent(result.fileName));
      res.setHeader('X-File-Modified-At', result.modifiedAt ?? '');
      res.setHeader('X-Loaded-At', result.loadedAt);
      res.setHeader('X-Total-Candidates', String(result.totalCandidates));
      res.send(result.buffer);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Не удалось загрузить файл .pbs из папки.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ПУЛЬС БИЗНЕСА server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
