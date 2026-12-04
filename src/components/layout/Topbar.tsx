import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bell,
  Calendar,
  ChevronRight,
  Menu,
  RefreshCw,
  Search,
  Sun,
  X,
} from 'lucide-react';
import { DatasetMetadata, TabId } from '../../types/bi';
import { SearchHit } from '../../utils/analytics';

interface TopbarProps {
  sectionTitle: string;
  breadcrumbSub?: string;
  onOpenMobileMenu: () => void;
  globalQuery: string;
  onChangeQuery: (val: string) => void;
  searchHits: SearchHit[];
  onNavigate: (tab: TabId, subTab?: string) => void;
  onOpenBrief: () => void;
  onOpenSignals: () => void;
  onRefreshData: () => void;
  isRefreshingData: boolean;
  signalsCount: number;
  criticalSignalsCount: number;
  metadata: DatasetMetadata;
}

export function Topbar({
  sectionTitle,
  breadcrumbSub,
  onOpenMobileMenu,
  globalQuery,
  onChangeQuery,
  searchHits,
  onNavigate,
  onOpenBrief,
  onOpenSignals,
  onRefreshData,
  isRefreshingData,
  signalsCount,
  criticalSignalsCount,
  metadata,
}: TopbarProps) {
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setIsSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  return (
    <header className="sticky top-0 z-20 h-16 bg-white/85 dark:bg-[#080E1B]/85 backdrop-blur-xl border-b border-slate-200 dark:border-slate-800/80 px-4 sm:px-6 flex items-center justify-between gap-3">
      {/* Left: Mobile Menu + Breadcrumb */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-[#0D1526] text-slate-700 dark:text-slate-200 hover:bg-slate-200/80 dark:hover:bg-slate-800 cursor-pointer shrink-0"
          aria-label="Открыть навигацию"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="min-w-0 flex items-center gap-1.5 text-sm">
          <span className="hidden xl:inline text-slate-500 dark:text-slate-400 font-medium whitespace-nowrap">
            Пульс бизнеса
          </span>
          <ChevronRight className="hidden xl:inline w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0" />
          <h1 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
            {sectionTitle}
          </h1>
          {breadcrumbSub && (
            <>
              <ChevronRight className="hidden sm:inline w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0" />
              <span className="hidden sm:inline text-sm text-sky-700 dark:text-sky-300 font-medium truncate">
                {breadcrumbSub}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Center: Global Search */}
      <div
        ref={searchContainerRef}
        className="relative flex-1 min-w-0 max-w-md hidden md:block"
      >
        <Search className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={globalQuery}
          onFocus={() => setIsSearchFocused(true)}
          onChange={(e) => {
            onChangeQuery(e.target.value);
            setIsSearchFocused(true);
          }}
          placeholder="Поиск товара, клиента, статьи БДДС…"
          className="w-full pl-10 pr-9 py-2 rounded-xl bg-slate-100 dark:bg-[#0D1526] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-50 placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:bg-white dark:focus:bg-[#111C33] focus:border-sky-500 transition-colors"
        />
        {globalQuery && (
          <button
            type="button"
            onClick={() => onChangeQuery('')}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            aria-label="Очистить поиск"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        <AnimatePresence>
          {isSearchFocused && globalQuery.trim().length >= 2 && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.14 }}
              className="absolute left-0 right-0 mt-1.5 z-40 rounded-xl bg-white dark:bg-[#0B1221] border border-slate-300 dark:border-slate-700 shadow-2xl overflow-hidden max-h-80 overflow-y-auto"
            >
              {searchHits.length === 0 ? (
                <div className="px-4 py-5 text-sm text-slate-600 dark:text-slate-300 text-center">
                  По запросу «{globalQuery}» ничего не найдено
                </div>
              ) : (
                <div className="divide-y divide-slate-200/70 dark:divide-slate-800">
                  {searchHits.map((hit) => (
                    <button
                      key={hit.id}
                      type="button"
                      onClick={() => {
                        onNavigate(hit.targetTab, hit.subTab);
                        setIsSearchFocused(false);
                      }}
                      className="w-full text-left px-4 py-3 hover:bg-sky-50/70 dark:hover:bg-sky-500/10 flex items-center justify-between gap-3 transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs uppercase tracking-wider text-sky-700 dark:text-sky-300 font-semibold shrink-0">
                            {hit.categoryLabel}
                          </span>
                          <span className="text-sm font-medium text-slate-900 dark:text-white truncate">
                            {hit.title}
                          </span>
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-300 truncate mt-0.5">
                          {hit.subtitle}
                        </div>
                      </div>
                      {hit.metric && (
                        <span className="text-sm tabular-nums font-semibold text-slate-900 dark:text-slate-50 shrink-0">
                          {hit.metric}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Right: Refresh 1C Folder, Morning Brief, Signals, Snapshot Freshness */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onRefreshData}
          disabled={isRefreshingData}
          title="Проверить папку на ПК и загрузить самый новый файл выгрузки 1С (.pbs)"
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-sm font-semibold transition-all active:scale-[0.98] shadow-sm shadow-sky-600/25 whitespace-nowrap cursor-pointer disabled:opacity-65"
        >
          <RefreshCw className={`w-4 h-4 ${isRefreshingData ? 'animate-spin' : ''}`} />
          <span className="hidden sm:inline">
            {isRefreshingData ? 'Обновление…' : 'Обновить данные'}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenBrief}
          className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100/80 border border-amber-200 dark:bg-amber-500/12 dark:hover:bg-amber-500/20 dark:border-amber-400/30 text-sm font-medium text-amber-800 dark:text-amber-300 transition-all active:scale-[0.98] whitespace-nowrap cursor-pointer"
        >
          <Sun className="w-4 h-4" />
          <span className="hidden md:inline">Утренний срез</span>
        </button>

        <button
          type="button"
          onClick={onOpenSignals}
          className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200/80 border border-slate-200 dark:bg-[#0D1526] dark:hover:bg-slate-800/80 dark:border-slate-700 text-sm font-medium text-slate-800 dark:text-slate-100 transition-all active:scale-[0.98] whitespace-nowrap cursor-pointer"
        >
          <span className="relative">
            <Bell className="w-4 h-4 text-slate-700 dark:text-slate-300" />
            {criticalSignalsCount > 0 && (
              <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
            )}
          </span>
          <span className="hidden lg:inline">Сигналы</span>
          <span
            className={`px-2 py-0.5 rounded-md text-xs tabular-nums font-bold ${
              signalsCount > 0
                ? 'bg-rose-50 text-rose-800 border border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-400/30'
                : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            {signalsCount}
          </span>
        </button>

        <div className="hidden xl:inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-100 border border-slate-200 dark:bg-[#0D1526] dark:border-slate-700 text-sm text-slate-800 dark:text-slate-100 tabular-nums whitespace-nowrap">
          {metadata.loadedAt ? (
            <>
              <span className="relative flex h-2.5 w-2.5 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
              </span>
              <Calendar className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
              <span className="font-medium">Срез: {metadata.snapshotDate}</span>
            </>
          ) : (
            <>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-amber-500 shrink-0" />
              <Calendar className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
              <span className="font-medium text-slate-700 dark:text-slate-300">Нет файла</span>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
