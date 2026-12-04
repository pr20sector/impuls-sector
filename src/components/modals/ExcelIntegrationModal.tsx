import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Database,
  Download,
  FileSpreadsheet,
  FolderOpen,
  Layers,
  MinusCircle,
  RefreshCw,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import {
  DatasetMetadata,
  LocalFileInfo,
  LocalSyncConfig,
  LocalSyncStatus,
  PulseDataSet,
  SHEET_SCHEMAS,
  SheetValidationReport,
} from '../../types/bi';
import { formatDateTimeRu } from '../../utils/formatters';
import { downloadTemplateWorkbook, parseExcelWorkbook } from '../../utils/excelParser';
import {
  clearSavedBrowserFolderHandle,
  scanLocalFolderFiles,
  selectLocalFolder,
} from '../../utils/syncBridge';

export type ExcelModalTab = 'manual' | 'auto' | 'schema' | 'current';

interface ExcelIntegrationModalProps {
  isOpen: boolean;
  initialTab?: ExcelModalTab;
  onClose: () => void;
  metadata: DatasetMetadata;
  syncConfig: LocalSyncConfig;
  syncStatus: LocalSyncStatus | null;
  isRefreshing: boolean;
  onSaveSyncConfig: (cfg: Partial<LocalSyncConfig>) => Promise<LocalSyncConfig>;
  onRefreshFromFolder: (overrideCfg?: LocalSyncConfig) => Promise<void>;
  onApplyDataset: (data: PulseDataSet, metadata: DatasetMetadata) => void;
  onClearData: () => void;
  onNotify: (type: 'success' | 'error' | 'warning' | 'info', title: string, message?: string) => void;
}

function formatFileSize(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} КБ`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} МБ`;
}

const INTERVAL_PRESETS = [
  { label: '15 мин', minutes: 15 },
  { label: '30 мин', minutes: 30 },
  { label: '1 час', minutes: 60 },
  { label: '2 часа', minutes: 120 },
  { label: '4 часа', minutes: 240 },
];

export function ExcelIntegrationModal({
  isOpen,
  initialTab,
  onClose,
  metadata,
  syncConfig,
  syncStatus,
  isRefreshing,
  onSaveSyncConfig,
  onRefreshFromFolder,
  onApplyDataset,
  onClearData,
  onNotify,
}: ExcelIntegrationModalProps) {
  const [activeTab, setActiveTab] = useState<ExcelModalTab>(initialTab ?? 'manual');
  const [isDragging, setIsDragging] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [lastReport, setLastReport] = useState<SheetValidationReport[] | null>(null);
  const [lastUploadedName, setLastUploadedName] = useState<string | null>(null);

  const [localCfg, setLocalCfg] = useState<LocalSyncConfig>(syncConfig);
  const [isSavingCfg, setIsSavingCfg] = useState(false);
  const [isScanningFolder, setIsScanningFolder] = useState(false);
  const [folderFiles, setFolderFiles] = useState<LocalFileInfo[] | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);

  const [schemaSearch, setSchemaSearch] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const folderFallbackInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setLocalCfg(syncConfig);
  }, [syncConfig]);

  useEffect(() => {
    if (isOpen && initialTab) {
      setActiveTab(initialTab);
    }
    if (isOpen) {
      setScanError(null);
    }
  }, [isOpen, initialTab]);

  const handleFile = async (file: File) => {
    const ext = file.name.toLowerCase();
    if (!ext.endsWith('.pbs')) {
      onNotify(
        'error',
        'Неверный формат файла',
        'Выберите файл выгрузки 1С в фирменном формате .pbs.'
      );
      return;
    }
    setIsParsing(true);
    try {
      const buffer = await file.arrayBuffer();
      const parsed = parseExcelWorkbook(buffer, file.name);
      parsed.metadata.source = 'manual';
      setLastReport(parsed.metadata.validationReport);
      setLastUploadedName(file.name);
      onApplyDataset(parsed.data, parsed.metadata);
      const missingCount = parsed.metadata.validationReport.filter((r) => !r.present).length;
      const filledCount = parsed.metadata.validationReport.filter((r) => r.present && r.rowCount > 0).length;
      onNotify(
        missingCount > 0 ? 'warning' : 'success',
        `Файл «${file.name}» загружен`,
        `Заполнено разделов: ${filledCount} из 23${missingCount > 0 ? `, отсутствует: ${missingCount}` : ''}. Срез: ${parsed.metadata.snapshotDate}.`
      );
    } catch (err) {
      onNotify(
        'error',
        'Ошибка чтения файла .pbs',
        err instanceof Error ? err.message : 'Не удалось разобрать файл выгрузки .pbs.'
      );
    } finally {
      setIsParsing(false);
    }
  };

  const handleBrowseFolder = async () => {
    const res = await selectLocalFolder();
    if (res.mode === 'canceled') return;
    if (res.mode === 'fallback-needed') {
      folderFallbackInputRef.current?.click();
      return;
    }
    if (res.config) {
      const merged: LocalSyncConfig = {
        ...localCfg,
        folderPath: res.config.folderPath,
        folderDisplayName: res.config.folderDisplayName,
      };
      const saved = await onSaveSyncConfig(merged);
      setLocalCfg(saved);
      setFolderFiles(null);
      setScanError(null);
      onNotify(
        'success',
        'Папка выбрана и сохранена',
        `Путь «${saved.folderPath}» сохранён для автоматической проверки.`
      );
    }
  };

  const handleFallbackDirectoryFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const filesArr = Array.from(fileList);
    const firstRel = (filesArr[0] as File & { webkitRelativePath?: string }).webkitRelativePath || '';
    const folderName = firstRel.split('/')[0] || 'Выбранная папка';

    const pbsCandidates = filesArr
      .filter((f) => !f.name.startsWith('~$') && /\.pbs$/i.test(f.name))
      .sort((a, b) => b.lastModified - a.lastModified || b.name.localeCompare(a.name));

    const updated = await onSaveSyncConfig({
      ...localCfg,
      folderPath: folderName,
      folderDisplayName: folderName,
    });
    setLocalCfg(updated);

    const mappedInfos: LocalFileInfo[] = pbsCandidates.map((f) => ({
      name: f.name,
      size: f.size,
      modifiedAt: f.lastModified ? new Date(f.lastModified).toISOString() : null,
      parsedDateMs: f.lastModified || 0,
    }));
    setFolderFiles(mappedInfos);

    if (pbsCandidates.length === 0) {
      onNotify('warning', `Папка «${folderName}» выбрана`, 'Файлы .pbs внутри не найдены.');
      return;
    }

    await handleFile(pbsCandidates[0]);
  };

  const handleSaveConfig = async () => {
    setIsSavingCfg(true);
    try {
      if (localCfg.folderPath !== syncConfig.folderPath) {
        await clearSavedBrowserFolderHandle();
      }
      const saved = await onSaveSyncConfig(localCfg);
      setLocalCfg(saved);
      onNotify(
        'success',
        'Настройки интеграции сохранены',
        saved.folderPath
          ? `Папка: «${saved.folderPath}». Расписание сохранено.`
          : 'Параметры расписания обновлены.'
      );
    } catch (err) {
      onNotify(
        'error',
        'Ошибка сохранения настроек',
        err instanceof Error ? err.message : 'Проверьте заполнение полей.'
      );
    } finally {
      setIsSavingCfg(false);
    }
  };

  const handleScanFolder = async () => {
    setIsScanningFolder(true);
    setScanError(null);
    setFolderFiles(null);
    try {
      const saved = await onSaveSyncConfig(localCfg);
      setLocalCfg(saved);
      const res = await scanLocalFolderFiles(saved, true);
      if (!res.ok) {
        setScanError(res.error || 'Не удалось прочитать папку на ПК.');
        onNotify('error', 'Ошибка чтения папки', res.error);
        return;
      }
      setFolderFiles(res.files);
      onNotify(
        res.files.length > 0 ? 'success' : 'warning',
        `Папка «${saved.folderDisplayName || saved.folderPath}» проверена`,
        res.newestFile
          ? `Найдено файлов .pbs: ${res.files.length}. Самый новый: ${res.newestFile.name}.`
          : 'Файлы .pbs в выбранной папке пока не найдены.'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Ошибка проверки папки.';
      setScanError(msg);
      onNotify('error', 'Ошибка проверки папки', msg);
    } finally {
      setIsScanningFolder(false);
    }
  };

  const handleRefreshNow = async () => {
    try {
      const saved = await onSaveSyncConfig(localCfg);
      setLocalCfg(saved);
      await onRefreshFromFolder(saved);
    } catch (err) {
      onNotify(
        'error',
        'Ошибка обновления данных',
        err instanceof Error ? err.message : 'Не удалось загрузить файл из папки.'
      );
    }
  };

  const filteredSchemas = SHEET_SCHEMAS.filter(
    (s) =>
      s.name.toLowerCase().includes(schemaSearch.toLowerCase()) ||
      s.description.toLowerCase().includes(schemaSearch.toLowerCase()) ||
      s.columns.some((c) => c.toLowerCase().includes(schemaSearch.toLowerCase()))
  );

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl bg-white/95 dark:bg-[#0C1426]/95 backdrop-blur-xl border border-slate-200 dark:border-slate-700/80 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-[#090F1D]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-sky-50 dark:bg-sky-500/15 border border-sky-200 dark:border-sky-400/30 flex items-center justify-center text-sky-600 dark:text-sky-300">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                    Интеграция с 1С
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Загрузка и автоматическое обновление выгрузки 1С в формате .pbs (23 раздела)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-lg text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                aria-label="Закрыть окно"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Tabs */}
            <div className="flex items-center gap-1 px-6 pt-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-[#090F1D]/60 overflow-x-auto">
              {[
                { id: 'manual' as ExcelModalTab, label: 'Загрузка файла (.pbs)', icon: Upload },
                { id: 'auto' as ExcelModalTab, label: 'Папка на ПК и расписание', icon: FolderOpen },
                { id: 'schema' as ExcelModalTab, label: 'Структура 23 разделов (1С)', icon: Layers },
                { id: 'current' as ExcelModalTab, label: 'Текущие данные', icon: Database },
              ].map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`relative flex items-center gap-2 px-3.5 py-3 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'text-sky-700 dark:text-sky-300'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {tab.label}
                    {active && (
                      <motion.div
                        layoutId="excelModalActiveTab"
                        className="absolute bottom-0 left-0 right-0 h-0.5 bg-sky-600 dark:bg-sky-400 rounded-full"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {activeTab === 'manual' && (
                <div className="space-y-5">
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDragging(false);
                      const file = e.dataTransfer.files?.[0];
                      if (file) handleFile(file);
                    }}
                    onClick={() => fileInputRef.current?.click()}
                    className={`rounded-2xl border-2 border-dashed p-8 text-center transition-all cursor-pointer ${
                      isDragging
                        ? 'dropzone-active-glow border-sky-400 bg-sky-50 dark:bg-sky-500/15 shadow-lg shadow-sky-500/15'
                        : 'border-slate-300 dark:border-sky-500/35 hover:border-sky-500 dark:hover:border-sky-400 bg-slate-50/80 dark:bg-[#090F1D]'
                    }`}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pbs"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleFile(file);
                        e.target.value = '';
                      }}
                    />
                    <div className="mx-auto w-14 h-14 rounded-2xl bg-sky-50 dark:bg-sky-500/15 border border-sky-200 dark:border-sky-400/30 flex items-center justify-center text-sky-600 dark:text-sky-300 mb-3.5">
                      {isParsing ? (
                        <RefreshCw className="w-6 h-6 animate-spin" />
                      ) : (
                        <Upload className="w-6 h-6" />
                      )}
                    </div>
                    <div className="text-base font-semibold text-slate-900 dark:text-white">
                      {isParsing
                        ? 'Идёт чтение и проверка 23 разделов…'
                        : 'Перетащите файл выгрузки Puls_Biznesa_YYYYMMDD.pbs сюда'}
                    </div>
                    <div className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                      Фирменный защищённый формат данных 1С · обработка выполняется локально на ПК
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        fileInputRef.current?.click();
                      }}
                      className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-semibold text-sm transition-all active:scale-[0.98] shadow-sm shadow-sky-600/25 cursor-pointer"
                    >
                      <FileSpreadsheet className="w-4 h-4" />
                      Выбрать .pbs файл
                    </button>
                  </div>

                  {(lastReport || metadata.loadedAt) && (
                    <div className="bi-tile rounded-xl p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                        <div className="text-xs uppercase tracking-wider text-slate-600 dark:text-slate-300 font-semibold">
                          {lastUploadedName
                            ? `Отчёт проверки: ${lastUploadedName}`
                            : `Текущий срез: ${metadata.fileName}`}
                        </div>
                        <div className="text-sm text-slate-700 dark:text-slate-300 tabular-nums">
                          Разделов найдено:{' '}
                          <span className="text-slate-900 dark:text-white font-semibold">
                            {(lastReport ?? metadata.validationReport).filter((r) => r.present).length} / 23
                          </span>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                        {(lastReport ?? metadata.validationReport).map((item) => {
                          const hasWarning = !item.present || item.missingColumns.length > 0;
                          const isEmpty = item.present && item.rowCount === 0;
                          return (
                            <div
                              key={item.sheetName}
                              className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg border text-xs ${
                                !item.present
                                  ? 'border-amber-200 dark:border-amber-400/30 bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300'
                                  : isEmpty
                                    ? 'border-slate-200 dark:border-slate-700/80 bg-slate-100/80 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400'
                                    : 'border-slate-200 dark:border-slate-700/70 bg-white dark:bg-[#0D1526] text-slate-800 dark:text-slate-100'
                              }`}
                              title={
                                item.missingColumns.length > 0
                                  ? `Отсутствуют поля: ${item.missingColumns.join(', ')}`
                                  : item.sheetName
                              }
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                {!item.present ? (
                                  <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-300 shrink-0" />
                                ) : isEmpty ? (
                                  <MinusCircle className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                                ) : (
                                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                )}
                                <span className="truncate font-mono text-xs">{item.sheetName}</span>
                              </div>
                              <span
                                className={`tabular-nums shrink-0 text-xs font-semibold ${
                                  !item.present
                                    ? 'text-amber-700 dark:text-amber-300'
                                    : isEmpty
                                      ? 'text-slate-600 dark:text-slate-400'
                                      : hasWarning
                                        ? 'text-amber-700 dark:text-amber-300'
                                        : 'text-emerald-700 dark:text-emerald-300'
                                }`}
                              >
                                {!item.present ? 'Нет раздела' : `${item.rowCount} стр.`}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'auto' && (
                <div className="space-y-5">
                  {/* Hidden webkitdirectory fallback input for sandboxed browsers */}
                  <input
                    ref={(el) => {
                      folderFallbackInputRef.current = el;
                      if (el) {
                        el.setAttribute('webkitdirectory', '');
                        el.setAttribute('directory', '');
                      }
                    }}
                    type="file"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      void handleFallbackDirectoryFiles(e.target.files);
                      e.target.value = '';
                    }}
                  />

                  {/* Folder selection card */}
                  <div className="bi-tile rounded-xl p-5 space-y-4">
                    <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-slate-700 dark:text-slate-300 font-semibold">
                      <FolderOpen className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                      Папка выгрузки 1С на локальном ПК
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      Выберите папку на компьютере, куда 1С выгружает файлы <span className="font-mono font-semibold">.pbs</span>. Выбранный путь сохраняется и используется при каждом запуске и проверке по расписанию, пока вы его не измените.
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                          Путь к папке на ПК
                        </label>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={localCfg.folderPath}
                            onChange={(e) =>
                              setLocalCfg({
                                ...localCfg,
                                folderPath: e.target.value,
                                folderDisplayName: e.target.value,
                              })
                            }
                            placeholder="Например: C:\1C\PulsBiznesa или /Users/name/1C"
                            className="flex-1 rounded-xl bg-white dark:bg-[#0D1526] border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-50 font-mono focus:outline-none focus:border-sky-500"
                          />
                          <button
                            type="button"
                            onClick={() => void handleBrowseFolder()}
                            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-600 text-sm font-medium text-slate-900 dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <FolderOpen className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                            Выбрать папку…
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                          Фильтр имени (опц.)
                        </label>
                        <input
                          type="text"
                          value={localCfg.fileMask}
                          onChange={(e) => setLocalCfg({ ...localCfg, fileMask: e.target.value })}
                          placeholder="Самый новый .pbs"
                          className="w-full rounded-xl bg-white dark:bg-[#0D1526] border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-50 font-mono focus:outline-none focus:border-sky-500"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        disabled={isSavingCfg}
                        onClick={handleSaveConfig}
                        className="px-4 py-2 rounded-xl bg-white dark:bg-[#0D1526] hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-800 dark:text-slate-100 transition-all active:scale-[0.98] cursor-pointer disabled:opacity-60"
                      >
                        {isSavingCfg ? 'Сохранение…' : 'Сохранить папку'}
                      </button>
                      <button
                        type="button"
                        disabled={isScanningFolder}
                        onClick={handleScanFolder}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-600 text-sm font-medium text-slate-900 dark:text-white transition-all active:scale-[0.98] cursor-pointer disabled:opacity-60"
                      >
                        {isScanningFolder ? (
                          <RefreshCw className="w-4 h-4 animate-spin" />
                        ) : (
                          <FolderOpen className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                        )}
                        Проверить папку
                      </button>
                      <button
                        type="button"
                        disabled={isRefreshing}
                        onClick={handleRefreshNow}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-sm font-semibold transition-all active:scale-[0.98] shadow-sm shadow-sky-600/25 cursor-pointer disabled:opacity-60"
                      >
                        <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
                        {isRefreshing ? 'Загрузка…' : 'Обновить данные'}
                      </button>
                    </div>

                    {scanError && (
                      <div className="rounded-xl border border-rose-200 dark:border-rose-400/30 bg-rose-50 dark:bg-rose-500/10 px-4 py-3 text-xs text-rose-800 dark:text-rose-300">
                        {scanError}
                      </div>
                    )}

                    {folderFiles && (
                      <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1526] p-3.5 space-y-2">
                        <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                          Файлы .pbs в папке «{localCfg.folderDisplayName || localCfg.folderPath}» (сверху самый новый):
                        </div>
                        {folderFiles.length === 0 ? (
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            Файлы .pbs не найдены.
                          </div>
                        ) : (
                          <div className="max-h-40 overflow-y-auto divide-y divide-slate-200/70 dark:divide-slate-800">
                            {folderFiles.map((f, idx) => (
                              <div
                                key={`${f.name}-${idx}`}
                                className="py-2 flex items-center justify-between gap-3 text-xs"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  {idx === 0 && (
                                    <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/30 font-semibold shrink-0">
                                      НОВЫЙ
                                    </span>
                                  )}
                                  <span className="font-mono text-slate-900 dark:text-slate-100 truncate">
                                    {f.name}
                                  </span>
                                </div>
                                <div className="flex items-center gap-3 text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                                  <span>{formatFileSize(f.size)}</span>
                                  <span>
                                    {f.modifiedAt ? formatDateTimeRu(f.modifiedAt) : '—'}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Schedule card */}
                  <div className="bi-tile rounded-xl p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-slate-700 dark:text-slate-300 font-semibold">
                        <Clock className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                        Расписание автозагрузки
                      </div>
                      <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-800 dark:text-slate-100 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={localCfg.scheduleEnabled}
                          onChange={(e) =>
                            setLocalCfg({ ...localCfg, scheduleEnabled: e.target.checked })
                          }
                          className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 accent-sky-600"
                        />
                        Включить автопроверку папки
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <button
                        type="button"
                        disabled={!localCfg.scheduleEnabled}
                        onClick={() => setLocalCfg({ ...localCfg, scheduleMode: 'daily' })}
                        className={`text-left rounded-xl border p-4 transition-all cursor-pointer disabled:opacity-50 ${
                          localCfg.scheduleMode === 'daily'
                            ? 'border-sky-500 bg-sky-50/70 dark:bg-sky-500/10'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1526]'
                        }`}
                      >
                        <div className="text-sm font-semibold text-slate-900 dark:text-white">
                          Раз в день по времени
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                          Автоматически забирать свежий .pbs файл в указанный час
                        </div>
                        <div className="mt-3 flex items-center justify-between gap-2">
                          <span className="text-xs text-slate-600 dark:text-slate-300">Время:</span>
                          <input
                            type="time"
                            value={localCfg.scheduleTime}
                            disabled={!localCfg.scheduleEnabled || localCfg.scheduleMode !== 'daily'}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) =>
                              setLocalCfg({
                                ...localCfg,
                                scheduleMode: 'daily',
                                scheduleTime: e.target.value || '06:00',
                              })
                            }
                            className="rounded-lg bg-white dark:bg-[#090F1D] border border-slate-300 dark:border-slate-700 px-3 py-1 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-50 focus:outline-none focus:border-sky-500"
                          />
                        </div>
                      </button>

                      <button
                        type="button"
                        disabled={!localCfg.scheduleEnabled}
                        onClick={() => setLocalCfg({ ...localCfg, scheduleMode: 'interval' })}
                        className={`text-left rounded-xl border p-4 transition-all cursor-pointer disabled:opacity-50 ${
                          localCfg.scheduleMode === 'interval'
                            ? 'border-sky-500 bg-sky-50/70 dark:bg-sky-500/10'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1526]'
                        }`}
                      >
                        <div className="text-sm font-semibold text-slate-900 dark:text-white">
                          Через заданный интервал
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                          Проверять папку каждые N минут
                        </div>
                        <div className="mt-3 space-y-2" onClick={(e) => e.stopPropagation()}>
                          <div className="flex flex-wrap gap-1.5">
                            {INTERVAL_PRESETS.map((preset) => (
                              <button
                                key={preset.minutes}
                                type="button"
                                disabled={!localCfg.scheduleEnabled}
                                onClick={() =>
                                  setLocalCfg({
                                    ...localCfg,
                                    scheduleMode: 'interval',
                                    intervalMinutes: preset.minutes,
                                  })
                                }
                                className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                                  localCfg.scheduleMode === 'interval' &&
                                  localCfg.intervalMinutes === preset.minutes
                                    ? 'bg-sky-600 text-white border-sky-600'
                                    : 'bg-white dark:bg-[#090F1D] text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                                }`}
                              >
                                {preset.label}
                              </button>
                            ))}
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-slate-600 dark:text-slate-300">
                              Свой интервал (мин):
                            </span>
                            <input
                              type="number"
                              min={1}
                              max={1440}
                              disabled={!localCfg.scheduleEnabled}
                              value={localCfg.intervalMinutes}
                              onChange={(e) =>
                                setLocalCfg({
                                  ...localCfg,
                                  scheduleMode: 'interval',
                                  intervalMinutes: Math.max(
                                    1,
                                    Math.min(1440, Number(e.target.value) || 1)
                                  ),
                                })
                              }
                              className="w-24 rounded-lg bg-white dark:bg-[#090F1D] border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-50 focus:outline-none focus:border-sky-500"
                            />
                          </div>
                        </div>
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <label className="inline-flex items-center gap-2 text-sm text-slate-800 dark:text-slate-100 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={localCfg.fetchOnStartup}
                          onChange={(e) =>
                            setLocalCfg({ ...localCfg, fetchOnStartup: e.target.checked })
                          }
                          className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 accent-sky-600"
                        />
                        Проверять папку при запуске приложения
                      </label>

                      <div className="text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                        Следующая проверка:{' '}
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {syncStatus?.nextScheduledAt
                            ? formatDateTimeRu(syncStatus.nextScheduledAt)
                            : !localCfg.scheduleEnabled
                              ? 'Отключено'
                              : localCfg.scheduleMode === 'daily'
                                ? `Ежедневно в ${localCfg.scheduleTime}`
                                : `Каждые ${localCfg.intervalMinutes} мин.`}
                        </span>
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={isSavingCfg}
                        onClick={handleSaveConfig}
                        className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-sm font-semibold transition-all active:scale-[0.98] cursor-pointer disabled:opacity-60"
                      >
                        {isSavingCfg ? 'Сохранение…' : 'Сохранить расписание'}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'schema' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <input
                      type="text"
                      value={schemaSearch}
                      onChange={(e) => setSchemaSearch(e.target.value)}
                      placeholder="Поиск по названию раздела или поля…"
                      className="flex-1 min-w-[240px] rounded-xl bg-white dark:bg-[#0D1526] border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-50 placeholder:text-slate-400 focus:outline-none focus:border-sky-500"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        downloadTemplateWorkbook();
                        onNotify('success', 'Шаблон сформирован', 'Скачан эталонный файл .pbs со всеми 23 разделами.');
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-semibold text-sm transition-all active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      Скачать эталонный шаблон .pbs
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {filteredSchemas.map((schema, idx) => (
                      <div key={schema.name} className="bi-tile rounded-xl p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-mono text-sky-600 dark:text-sky-300 font-semibold tabular-nums">
                              {String(idx + 1).padStart(2, '0')}.
                            </span>
                            <span className="text-sm font-semibold font-mono text-slate-900 dark:text-white">
                              {schema.name}
                            </span>
                          </div>
                          <span className="text-xs text-slate-600 dark:text-slate-300">
                            {schema.description}
                          </span>
                        </div>
                        <div className="text-xs font-mono text-slate-700 dark:text-slate-300 leading-relaxed break-words">
                          {schema.columns.join(' · ')}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === 'current' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="bi-tile rounded-xl p-4">
                      <div className="text-xs uppercase tracking-wider text-slate-600 dark:text-slate-300 font-semibold">
                        Файл источника
                      </div>
                      <div
                        className="text-sm font-semibold text-slate-900 dark:text-white mt-1.5 truncate"
                        title={metadata.fileName}
                      >
                        {metadata.fileName}
                      </div>
                    </div>
                    <div className="bi-tile rounded-xl p-4">
                      <div className="text-xs uppercase tracking-wider text-slate-600 dark:text-slate-300 font-semibold">
                        Дата среза
                      </div>
                      <div className="text-sm font-semibold text-sky-700 dark:text-sky-300 mt-1.5 tabular-nums">
                        {metadata.snapshotDate}
                      </div>
                    </div>
                    <div className="bi-tile rounded-xl p-4">
                      <div className="text-xs uppercase tracking-wider text-slate-600 dark:text-slate-300 font-semibold">
                        Загружен ({metadata.source === 'folder' ? 'Папка 1С' : 'Вручную'})
                      </div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-white mt-1.5 tabular-nums">
                        {metadata.loadedAt ? formatDateTimeRu(metadata.loadedAt) : '—'}
                      </div>
                    </div>
                  </div>

                  <div className="bi-tile rounded-xl overflow-hidden">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 bg-slate-100/80 dark:bg-[#0B1221] text-left">
                          <th className="py-3 px-4 text-xs uppercase tracking-wider font-semibold">Раздел 1С</th>
                          <th className="py-3 px-4 text-xs uppercase tracking-wider font-semibold">Статус</th>
                          <th className="py-3 px-4 text-xs uppercase tracking-wider font-semibold text-right">
                            Записей
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
                        {metadata.validationReport.map((row) => (
                          <tr
                            key={row.sheetName}
                            className="hover:bg-slate-100/70 dark:hover:bg-sky-500/[0.06] transition-colors"
                          >
                            <td className="py-3 px-4 font-mono text-slate-900 dark:text-slate-100">
                              {row.sheetName}
                            </td>
                            <td className="py-3 px-4">
                              {!row.present ? (
                                <span className="inline-flex px-2.5 py-0.5 rounded-md text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-400/30">
                                  Отсутствует в файле
                                </span>
                              ) : row.rowCount === 0 ? (
                                <span className="text-slate-600 dark:text-slate-400 text-xs">
                                  Пустой (0 строк)
                                </span>
                              ) : (
                                <span className="inline-flex px-2.5 py-0.5 rounded-md text-xs font-medium bg-emerald-50 text-emerald-800 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/30">
                                  Загружен
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-right tabular-nums text-slate-900 dark:text-slate-100">
                              {row.rowCount}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <span className="text-xs text-slate-600 dark:text-slate-400">
                      Данные сохраняются в локальном хранилище приложения.
                    </span>
                    <button
                      type="button"
                      disabled={!metadata.loadedAt}
                      onClick={() => {
                        onClearData();
                        setLastReport(null);
                        setLastUploadedName(null);
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-50 dark:bg-rose-500/15 hover:bg-rose-100 dark:hover:bg-rose-500/25 border border-rose-200 dark:border-rose-400/30 text-rose-700 dark:text-rose-300 text-sm font-medium transition-all active:scale-[0.98] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <RotateCcw className="w-4 h-4" />
                      Очистить загруженные данные
                    </button>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
