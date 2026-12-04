import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { Search, X } from 'lucide-react';
import { SignalsDrawer } from './components/drawers/SignalsDrawer';
import { Sidebar, SidebarNavItem } from './components/layout/Sidebar';
import { Topbar } from './components/layout/Topbar';
import { ExcelIntegrationModal, ExcelModalTab } from './components/modals/ExcelIntegrationModal';
import { MorningBriefModal } from './components/modals/MorningBriefModal';
import { Tab01Pulse } from './components/tabs/Tab01Pulse';
import { Tab02MoneyBdds } from './components/tabs/Tab02MoneyBdds';
import { Tab03SalesManagers } from './components/tabs/Tab03SalesManagers';
import { Tab04OrdersOperations } from './components/tabs/Tab04OrdersOperations';
import { Tab05WarehouseProcurement } from './components/tabs/Tab05WarehouseProcurement';
import { Tab06AbcXyz } from './components/tabs/Tab06AbcXyz';
import { Tab07Debts } from './components/tabs/Tab07Debts';
import { SignalsGrid } from './components/ui/SignalsGrid';
import { ToastContainer } from './components/ui/ToastContainer';
import { ThemeContext, ThemeMode } from './context/ThemeContext';
import { createEmptyDataset } from './data/emptyData';
import {
  BddsRow,
  DatasetMetadata,
  LocalSyncConfig,
  LocalSyncStatus,
  PulseDataSet,
  TabId,
  ToastItem,
  UserRole,
} from './types/bi';
import { computeAnalytics, searchAcrossDataset } from './utils/analytics';
import { downloadTemplateWorkbook, parseExcelWorkbook } from './utils/excelParser';
import {
  fetchSyncConfigRemote,
  fetchSyncStatusRemote,
  isElectronRuntime,
  LoadedFolderWorkbook,
  readLatestFromLocalFolder,
  saveSyncConfigRemote,
  subscribeFolderAutoSync,
} from './utils/syncBridge';
import {
  extractSnapshotDateFromFilename,
  formatCompactBYN,
} from './utils/formatters';
import {
  clearDatasetStorage,
  DEFAULT_LOCAL_SYNC_CONFIG,
  loadDatasetFromStorage,
  loadDirectoryHandle,
  loadSyncConfig,
  saveDatasetToStorage,
  saveSyncConfig,
} from './utils/indexedDb';

const THEME_STORAGE_KEY = 'puls_biznesa_theme';
const SIDEBAR_COLLAPSE_KEY = 'puls_biznesa_sidebar_collapsed';

const SECTION_TITLES: Record<TabId, string> = {
  pulse: '01 · Пульс бизнеса',
  money: '02 · Деньги и БДДС',
  sales: '03 · Продажи и менеджеры',
  orders: '04 · Заказы и операции',
  warehouse: '05 · Склад и закупки',
  abc: '06 · ABC / XYZ анализ',
  debts: '07 · Дебиторка / Кредиторка',
};

const SUBTAB_LABELS: Record<string, string> = {
  managers: 'Оптовые менеджеры',
  counterparties: 'Контрагенты',
  nomenclature: 'Номенклатура',
  deficit: 'Дефицит товаров',
  recommendations: 'Рекомендации к закупке',
  frozen: 'Замороженные деньги',
};

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // ignore storage read error
    }
    return 'dark';
  });

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(SIDEBAR_COLLAPSE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage write error
    }
  }, [theme]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SIDEBAR_COLLAPSE_KEY, String(isSidebarCollapsed));
    } catch {
      // ignore storage write error
    }
  }, [isSidebarCollapsed]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const initialEmpty = useMemo(() => createEmptyDataset(), []);
  const [data, setData] = useState<PulseDataSet>(initialEmpty.data);
  const [metadata, setMetadata] = useState<DatasetMetadata>(initialEmpty.metadata);
  const [syncConfig, setSyncConfig] = useState<LocalSyncConfig>({
    ...DEFAULT_LOCAL_SYNC_CONFIG,
  });
  const [syncStatus, setSyncStatus] = useState<LocalSyncStatus | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [activeTab, setActiveTab] = useState<TabId>('pulse');
  const [subTabHint, setSubTabHint] = useState<string | undefined>(undefined);
  const [role, setRole] = useState<UserRole>('owner');

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [importInitialTab, setImportInitialTab] = useState<ExcelModalTab>('manual');
  const [isBriefOpen, setIsBriefOpen] = useState(false);
  const [isSignalsOpen, setIsSignalsOpen] = useState(false);

  const [globalQuery, setGlobalQuery] = useState('');
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const notify = useCallback(
    (type: ToastItem['type'], title: string, message?: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, type, title, message }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4800);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const applyFolderWorkbook = useCallback(
    async (wb: LoadedFolderWorkbook, notifyUser = true) => {
      const parsed = parseExcelWorkbook(wb.buffer, wb.fileName);
      parsed.metadata.source = 'folder';
      parsed.metadata.remoteModifiedAt = wb.modifiedAt;
      setData(parsed.data);
      setMetadata(parsed.metadata);
      await saveDatasetToStorage({ data: parsed.data, metadata: parsed.metadata });

      try {
        const status = await fetchSyncStatusRemote();
        setSyncStatus(status);
      } catch {
        // ignore status refresh error
      }

      if (notifyUser) {
        notify(
          'success',
          `Данные обновлены: ${wb.fileName}`,
          `Срез: ${parsed.metadata.snapshotDate}. Прочитано разделов: ${parsed.metadata.validationReport.filter((r) => r.present).length} из 23.`
        );
      }
    },
    [notify]
  );

  // Hydrate dataset & local folder sync settings on mount
  useEffect(() => {
    let mounted = true;
    (async () => {
      const [stored, savedLocalCfg] = await Promise.all([
        loadDatasetFromStorage(),
        loadSyncConfig(),
      ]);
      if (!mounted) return;

      setSyncConfig(savedLocalCfg);

      if (stored && stored.data && stored.metadata) {
        if (stored.metadata.isDemo) {
          await clearDatasetStorage();
        } else {
          setData(stored.data);
          setMetadata(stored.metadata);
        }
      }

      try {
        const [remoteCfg, remoteStatus] = await Promise.all([
          fetchSyncConfigRemote(),
          fetchSyncStatusRemote(),
        ]);
        if (!mounted) return;
        const effectiveCfg =
          remoteCfg.folderPath || !savedLocalCfg.folderPath ? remoteCfg : savedLocalCfg;
        setSyncConfig(effectiveCfg);
        setSyncStatus(remoteStatus);
        await saveSyncConfig(effectiveCfg);

        const dirHandle = await loadDirectoryHandle();
        if (
          effectiveCfg.fetchOnStartup &&
          (effectiveCfg.folderPath.trim() || dirHandle)
        ) {
          setIsRefreshing(true);
          try {
            const loaded = await readLatestFromLocalFolder(effectiveCfg, false);
            if (mounted) {
              await applyFolderWorkbook(loaded, false);
            }
          } catch {
            // Silent on startup if folder is temporarily unavailable
          } finally {
            if (mounted) setIsRefreshing(false);
          }
        }
      } catch {
        // Keep local IndexedDB settings if backend unavailable
      }
    })();

    const unsubscribe = subscribeFolderAutoSync(
      (wb) => {
        void applyFolderWorkbook(wb, true);
      },
      (msg) => {
        notify('warning', 'Плановая проверка папки не выполнена', msg);
      }
    );

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [applyFolderWorkbook, notify]);

  // Browser-mode scheduler when using a persisted FileSystemDirectoryHandle
  useEffect(() => {
    if (isElectronRuntime()) return;
    if (!syncConfig.scheduleEnabled) return;

    let lastDailyRun = '';
    let lastIntervalRun = Date.now();

    const timer = window.setInterval(async () => {
      const dirHandle = await loadDirectoryHandle();
      if (!dirHandle) return;

      const now = new Date();
      let shouldRun = false;

      if (syncConfig.scheduleMode === 'interval') {
        const intervalMs = Math.max(1, syncConfig.intervalMinutes) * 60 * 1000;
        if (now.getTime() - lastIntervalRun >= intervalMs) {
          lastIntervalRun = now.getTime();
          shouldRun = true;
        }
      } else {
        const y = now.getFullYear();
        const m = String(now.getMonth() + 1).padStart(2, '0');
        const d = String(now.getDate()).padStart(2, '0');
        const todayStr = `${y}-${m}-${d}`;
        const match = syncConfig.scheduleTime.match(/^([01]\d|2[0-3]):([0-5]\d)$/);
        if (match && lastDailyRun !== todayStr) {
          if (now.getHours() === Number(match[1]) && now.getMinutes() === Number(match[2])) {
            lastDailyRun = todayStr;
            shouldRun = true;
          }
        }
      }

      if (!shouldRun) return;
      try {
        const loaded = await readLatestFromLocalFolder(syncConfig, false);
        await applyFolderWorkbook(loaded, true);
      } catch {
        // ignore silent background check error
      }
    }, 20000);

    return () => window.clearInterval(timer);
  }, [syncConfig, applyFolderWorkbook]);

  const summary = useMemo(() => computeAnalytics(data), [data]);

  const searchHits = useMemo(
    () => searchAcrossDataset(data, globalQuery),
    [data, globalQuery]
  );

  const handleNavigate = useCallback((tab: TabId, subTab?: string) => {
    setActiveTab(tab);
    setSubTabHint(subTab);
  }, []);

  const handleApplyDataset = useCallback(
    async (newData: PulseDataSet, newMetadata: DatasetMetadata) => {
      setData(newData);
      setMetadata(newMetadata);
      await saveDatasetToStorage({ data: newData, metadata: newMetadata });
    },
    []
  );

  const handleUpdateBdds = useCallback(
    async (updatedBdds: BddsRow[], sourceFileName: string) => {
      const nextData: PulseDataSet = {
        ...data,
        БДДС: updatedBdds,
      };
      const hasMainFile = Boolean(metadata.loadedAt) && !metadata.isDemo;
      const nextMetadata: DatasetMetadata = {
        ...metadata,
        loadedAt: new Date().toISOString(),
        isDemo: false,
        snapshotDate: hasMainFile
          ? metadata.snapshotDate
          : extractSnapshotDateFromFilename(sourceFileName),
        validationReport: metadata.validationReport.map((item) =>
          item.sheetName === 'БДДС'
            ? {
                ...item,
                present: true,
                rowCount: updatedBdds.length,
                missingColumns: [],
              }
            : item
        ),
        fileName: hasMainFile ? metadata.fileName : sourceFileName,
      };
      setData(nextData);
      setMetadata(nextMetadata);
      await saveDatasetToStorage({ data: nextData, metadata: nextMetadata });
    },
    [data, metadata]
  );

  const handleClearData = useCallback(async () => {
    const fresh = createEmptyDataset();
    setData(fresh.data);
    setMetadata(fresh.metadata);
    await clearDatasetStorage();
    notify('info', 'Данные очищены', 'Все таблицы очищены. Загрузите файл выгрузки (.pbs) для анализа.');
  }, [notify]);

  const handleSaveSyncConfig = useCallback(
    async (cfg: Partial<LocalSyncConfig>): Promise<LocalSyncConfig> => {
      const saved = await saveSyncConfigRemote(cfg);
      setSyncConfig(saved);
      await saveSyncConfig(saved);
      try {
        const status = await fetchSyncStatusRemote();
        setSyncStatus(status);
      } catch {
        // ignore
      }
      return saved;
    },
    []
  );

  const handleRefreshFromFolder = useCallback(
    async (overrideCfg?: LocalSyncConfig) => {
      const targetCfg = overrideCfg ?? syncConfig;
      const dirHandle = await loadDirectoryHandle();
      if (!targetCfg.folderPath.trim() && !dirHandle) {
        setImportInitialTab('auto');
        setIsImportOpen(true);
        notify(
          'info',
          'Выберите папку на ПК',
          'Укажите локальную папку, из которой приложение будет забирать файлы .pbs.'
        );
        return;
      }

      setIsRefreshing(true);
      try {
        const loaded = await readLatestFromLocalFolder(targetCfg, true);
        await applyFolderWorkbook(loaded, true);
      } catch (err) {
        try {
          const status = await fetchSyncStatusRemote();
          setSyncStatus(status);
        } catch {
          // ignore
        }
        notify(
          'error',
          'Не удалось обновить данные из папки',
          err instanceof Error
            ? err.message
            : 'Проверьте путь к папке и наличие файла .pbs.'
        );
      } finally {
        setIsRefreshing(false);
      }
    },
    [applyFolderWorkbook, notify, syncConfig]
  );

  const navTabs: SidebarNavItem[] = useMemo(() => {
    const hasMoneyAlert =
      summary.totalCashBalance < 0 || summary.bddsDeviationTotal > 0;
    return [
      { id: 'pulse', shortNum: '01', label: 'Пульс бизнеса' },
      {
        id: 'money',
        shortNum: '02',
        label: 'Деньги и БДДС',
        badge: hasMoneyAlert
          ? {
              text:
                summary.totalCashBalance < 0
                  ? 'Минус'
                  : `+${formatCompactBYN(summary.bddsDeviationTotal)}`,
              tone: 'rose',
            }
          : undefined,
      },
      { id: 'sales', shortNum: '03', label: 'Продажи и менеджеры' },
      {
        id: 'orders',
        shortNum: '04',
        label: 'Заказы и операции',
        badge:
          summary.operationsTotalCount > 0
            ? { text: String(summary.operationsTotalCount), tone: 'slate' }
            : undefined,
      },
      {
        id: 'warehouse',
        shortNum: '05',
        label: 'Склад и закупки',
        badge:
          summary.deficitCount > 0
            ? { text: `${summary.deficitCount} деф.`, tone: 'amber' }
            : undefined,
      },
      { id: 'abc', shortNum: '06', label: 'ABC / XYZ анализ' },
      {
        id: 'debts',
        shortNum: '07',
        label: 'Дебиторка / Кредиторка',
        badge:
          summary.weOwe > 0 || summary.totalOverdueDebtors > 0
            ? {
                text: formatCompactBYN(
                  summary.totalOverdueDebtors > 0
                    ? summary.totalOverdueDebtors
                    : summary.weOwe
                ),
                tone: 'rose',
              }
            : undefined,
      },
    ];
  }, [summary]);

  const criticalSignalsCount = useMemo(
    () => summary.signals.filter((s) => s.severity === 'critical').length,
    [summary.signals]
  );

  const activeBreadcrumbSub = subTabHint ? SUBTAB_LABELS[subTabHint] : undefined;

  return (
    <ThemeContext.Provider value={{ theme, isDark: theme === 'dark', toggleTheme }}>
      <MotionConfig reducedMotion="user">
        <div className="min-h-screen text-slate-900 dark:text-slate-50 flex overflow-x-hidden">
          {/* Left Fixed Sidebar */}
          <Sidebar
            navTabs={navTabs}
            activeTab={activeTab}
            onSelectTab={(tab) => handleNavigate(tab)}
            isCollapsed={isSidebarCollapsed}
            onToggleCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
            isMobileOpen={isMobileMenuOpen}
            onCloseMobile={() => setIsMobileMenuOpen(false)}
            metadata={metadata}
            onOpenImport={() => {
              setImportInitialTab('manual');
              setIsImportOpen(true);
            }}
            onDownloadTemplate={() => {
              downloadTemplateWorkbook();
              notify(
                'success',
                'Шаблон .pbs скачан',
                'Эталонная выгрузка с 23 разделами сохранена на устройство.'
              );
            }}
            role={role}
            onChangeRole={setRole}
            theme={theme}
            onToggleTheme={toggleTheme}
          />

          {/* Main Area (Topbar + Content Viewport) */}
          <div className="flex-1 min-w-0 flex flex-col">
            <Topbar
              sectionTitle={SECTION_TITLES[activeTab]}
              breadcrumbSub={activeBreadcrumbSub}
              onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
              globalQuery={globalQuery}
              onChangeQuery={setGlobalQuery}
              searchHits={searchHits}
              onNavigate={handleNavigate}
              onOpenBrief={() => setIsBriefOpen(true)}
              onOpenSignals={() => setIsSignalsOpen(true)}
              onRefreshData={() => void handleRefreshFromFolder()}
              isRefreshingData={isRefreshing}
              signalsCount={summary.signals.length}
              criticalSignalsCount={criticalSignalsCount}
              metadata={metadata}
            />

            <main className="flex-1 w-full max-w-[1600px] mx-auto px-4 sm:px-6 py-6 min-w-0">
              {/* Mobile Search Bar (< md) */}
              <div className="relative mb-5 md:hidden">
                <Search className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={globalQuery}
                  onChange={(e) => setGlobalQuery(e.target.value)}
                  placeholder="Поиск товара, клиента, статьи…"
                  className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-white dark:bg-[#0D1526] border border-slate-200 dark:border-slate-700/80 text-sm text-slate-900 dark:text-slate-50 placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:border-sky-500"
                />
                {globalQuery && (
                  <button
                    type="button"
                    onClick={() => setGlobalQuery('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400 cursor-pointer"
                    aria-label="Очистить поиск"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
                {globalQuery.trim().length >= 2 && (
                  <div className="mt-1.5 rounded-xl bg-white dark:bg-[#0B1221] border border-slate-300 dark:border-slate-700 shadow-xl max-h-64 overflow-y-auto divide-y divide-slate-200/70 dark:divide-slate-800">
                    {searchHits.length === 0 ? (
                      <div className="px-4 py-4 text-sm text-slate-600 dark:text-slate-300 text-center">
                        Ничего не найдено
                      </div>
                    ) : (
                      searchHits.map((hit) => (
                        <button
                          key={hit.id}
                          type="button"
                          onClick={() => {
                            handleNavigate(hit.targetTab, hit.subTab);
                            setGlobalQuery('');
                          }}
                          className="w-full text-left px-4 py-3 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs text-sky-700 dark:text-sky-300 font-semibold">
                              {hit.categoryLabel}
                            </div>
                            <div className="text-sm font-medium text-slate-900 dark:text-white truncate">
                              {hit.title}
                            </div>
                          </div>
                          {hit.metric && (
                            <span className="text-sm tabular-nums font-semibold shrink-0">
                              {hit.metric}
                            </span>
                          )}
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>

              {/* Adaptive Collapsible Signals Grid */}
              <SignalsGrid
                signals={summary.signals}
                onNavigate={handleNavigate}
                onOpenDrawer={() => setIsSignalsOpen(true)}
              />

              {/* Active Tab Content */}
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTab}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  className="min-w-0"
                >
                  {activeTab === 'pulse' && (
                    <Tab01Pulse
                      data={data}
                      summary={summary}
                      role={role}
                      hasLoadedFile={Boolean(metadata.loadedAt)}
                      onOpenImport={() => setIsImportOpen(true)}
                      onNavigate={handleNavigate}
                    />
                  )}
                  {activeTab === 'money' && (
                    <Tab02MoneyBdds
                      data={data}
                      summary={summary}
                      onOpenImport={() => setIsImportOpen(true)}
                      onUpdateBdds={handleUpdateBdds}
                      onNotify={notify}
                    />
                  )}
                  {activeTab === 'sales' && (
                    <Tab03SalesManagers
                      data={data}
                      initialSubTab={subTabHint}
                      onSubTabChange={(st) => setSubTabHint(st)}
                    />
                  )}
                  {activeTab === 'orders' && (
                    <Tab04OrdersOperations data={data} />
                  )}
                  {activeTab === 'warehouse' && (
                    <Tab05WarehouseProcurement
                      data={data}
                      summary={summary}
                      initialSubTab={subTabHint}
                      onSubTabChange={(st) => setSubTabHint(st)}
                      onNotify={notify}
                    />
                  )}
                  {activeTab === 'abc' && <Tab06AbcXyz data={data} />}
                  {activeTab === 'debts' && (
                    <Tab07Debts data={data} summary={summary} />
                  )}
                </motion.div>
              </AnimatePresence>
            </main>
          </div>

          {/* Modals, Drawer & Toasts */}
          <ExcelIntegrationModal
            isOpen={isImportOpen}
            initialTab={importInitialTab}
            onClose={() => setIsImportOpen(false)}
            metadata={metadata}
            syncConfig={syncConfig}
            syncStatus={syncStatus}
            isRefreshing={isRefreshing}
            onSaveSyncConfig={handleSaveSyncConfig}
            onRefreshFromFolder={handleRefreshFromFolder}
            onApplyDataset={handleApplyDataset}
            onClearData={handleClearData}
            onNotify={notify}
          />

          <MorningBriefModal
            isOpen={isBriefOpen}
            onClose={() => setIsBriefOpen(false)}
            snapshotDate={metadata.snapshotDate}
            summary={summary}
            data={data}
            onNavigate={handleNavigate}
          />

          <SignalsDrawer
            isOpen={isSignalsOpen}
            onClose={() => setIsSignalsOpen(false)}
            signals={summary.signals}
            onNavigate={handleNavigate}
          />

          <ToastContainer toasts={toasts} onDismiss={dismissToast} />
        </div>
      </MotionConfig>
    </ThemeContext.Provider>
  );
}
