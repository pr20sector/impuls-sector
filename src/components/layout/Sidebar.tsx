import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  Layers,
  Moon,
  PackageCheck,
  Scale,
  ShoppingCart,
  Sun,
  TrendingUp,
  Upload,
  UserCheck,
  Wallet,
  X,
} from 'lucide-react';
import { DatasetMetadata, TabId, UserRole } from '../../types/bi';
import { ThemeMode } from '../../context/ThemeContext';

export interface SidebarNavItem {
  id: TabId;
  shortNum: string;
  label: string;
  badge?: { text: string; tone: 'rose' | 'amber' | 'slate' };
}

interface SidebarProps {
  navTabs: SidebarNavItem[];
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
  metadata: DatasetMetadata;
  onOpenImport: () => void;
  onDownloadTemplate: () => void;
  role: UserRole;
  onChangeRole: (role: UserRole) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
}

const TAB_ICONS: Record<TabId, typeof Activity> = {
  pulse: Activity,
  money: Wallet,
  sales: TrendingUp,
  orders: ShoppingCart,
  warehouse: PackageCheck,
  abc: Layers,
  debts: Scale,
};

function SidebarContent({
  navTabs,
  activeTab,
  onSelectTab,
  isCollapsed,
  onToggleCollapse,
  onCloseMobile,
  isMobile,
  metadata,
  onOpenImport,
  onDownloadTemplate,
  role,
  onChangeRole,
  theme,
  onToggleTheme,
}: Omit<SidebarProps, 'isMobileOpen'> & { isMobile: boolean }) {
  const compact = !isMobile && isCollapsed;

  return (
    <div className="flex flex-col h-full bg-white/95 dark:bg-[#090F1D]/95 backdrop-blur-xl border-r border-slate-200 dark:border-slate-800/80 select-none">
      {/* Top: Brand + Active File Status */}
      <div className="p-4 border-b border-slate-200 dark:border-slate-800/80 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className={`flex items-center gap-3 min-w-0 ${compact ? 'justify-center w-full' : ''}`}>
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-sky-500 to-cyan-500 flex items-center justify-center text-white shadow-lg shadow-sky-500/20 shrink-0">
              <Activity className="w-5 h-5" />
            </div>
            {!compact && (
              <div className="min-w-0">
                <div className="text-base font-bold tracking-tight text-slate-900 dark:text-white leading-tight truncate">
                  ПУЛЬС БИЗНЕСА
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  Управленческий BI · 1С
                </div>
              </div>
            )}
          </div>

          {isMobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
              aria-label="Закрыть меню"
            >
              <X className="w-5 h-5" />
            </button>
          ) : (
            !compact && (
              <button
                type="button"
                onClick={onToggleCollapse}
                title="Свернуть боковую панель"
                aria-label="Свернуть боковую панель"
                className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            )
          )}
        </div>

        {compact && !isMobile && (
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Развернуть боковую панель"
            aria-label="Развернуть боковую панель"
            className="w-full flex items-center justify-center p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        )}

        {!compact && (
          <div className="rounded-xl bg-slate-100/90 dark:bg-[#0D1526] border border-slate-200 dark:border-slate-800 px-3 py-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <FileSpreadsheet className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
              <span
                className="text-xs font-mono font-medium text-slate-800 dark:text-slate-200 truncate"
                title={metadata.loadedAt ? metadata.fileName : 'Файл не загружен'}
              >
                {metadata.loadedAt ? metadata.fileName : 'Файл не загружен'}
              </span>
            </div>
            <div className="mt-1 flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
              <span>{metadata.loadedAt ? `Срез: ${metadata.snapshotDate}` : 'Ожидание .pbs'}</span>
              {metadata.loadedAt && (
                <span className="inline-flex h-2 w-2 rounded-full bg-emerald-500 shrink-0" />
              )}
            </div>
          </div>
        )}
      </div>

      {/* Center: 7 Navigation Tabs */}
      <nav
        className="flex-1 overflow-y-auto px-3 py-4 space-y-1.5"
        aria-label="Разделы дашборда"
      >
        {navTabs.map((tab) => {
          const Icon = TAB_ICONS[tab.id];
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                onSelectTab(tab.id);
                if (isMobile) onCloseMobile();
              }}
              title={compact ? `${tab.shortNum} ${tab.label}` : undefined}
              className={`group relative w-full flex items-center gap-3 rounded-xl transition-colors cursor-pointer ${
                compact ? 'justify-center px-2 py-2.5' : 'px-3 py-2.5 text-left'
              } ${
                isActive
                  ? 'text-sky-700 dark:text-sky-300'
                  : 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId={isMobile ? 'sidebarActivePillMobile' : 'sidebarActivePillDesktop'}
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  className="absolute inset-0 rounded-xl bg-sky-50 dark:bg-sky-500/15 border border-sky-200 dark:border-sky-400/30"
                />
              )}

              <Icon className="relative z-10 w-4 h-4 shrink-0" />

              {!compact && (
                <span className="relative z-10 flex-1 min-w-0 text-sm font-medium leading-snug break-words">
                  <span className="text-xs text-slate-500 dark:text-slate-400 mr-1.5 tabular-nums">
                    {tab.shortNum}
                  </span>
                  {tab.label}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom: Actions, Role & Theme */}
      <div className="p-3.5 border-t border-slate-200 dark:border-slate-800/80 space-y-2.5">
        <button
          type="button"
          onClick={() => {
            onOpenImport();
            if (isMobile) onCloseMobile();
          }}
          title="Интеграция с 1С"
          className={`w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-600 to-cyan-600 hover:from-sky-500 hover:to-cyan-500 text-white text-sm font-semibold transition-all active:scale-[0.98] shadow-sm shadow-sky-600/25 cursor-pointer ${
            compact ? 'p-2.5' : 'px-3.5 py-2.5'
          }`}
        >
          <Upload className="w-4 h-4 shrink-0" />
          {!compact && <span className="whitespace-nowrap">Интеграция с 1С</span>}
        </button>

        <button
          type="button"
          onClick={onDownloadTemplate}
          title="Шаблон .pbs (23 листа)"
          className={`w-full inline-flex items-center justify-center gap-2 rounded-xl bg-slate-100 dark:bg-[#0D1526] hover:bg-slate-200/80 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-sm font-medium transition-all active:scale-[0.98] cursor-pointer ${
            compact ? 'p-2.5' : 'px-3.5 py-2'
          }`}
        >
          <Download className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
          {!compact && <span className="whitespace-nowrap">Шаблон .pbs</span>}
        </button>

        {!compact && (
          <div className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#0D1526] border border-slate-200 dark:border-slate-700">
            <UserCheck className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
            <select
              value={role}
              onChange={(e) => onChangeRole(e.target.value as UserRole)}
              aria-label="Выбор роли"
              className="min-w-0 max-w-full bg-transparent text-sm font-medium text-slate-900 dark:text-slate-100 text-center [text-align-last:center] focus:outline-none cursor-pointer"
            >
              <option value="owner" className="bg-white dark:bg-[#0D1526] text-slate-900 dark:text-slate-50">
                Собственник
              </option>
              <option value="cfo" className="bg-white dark:bg-[#0D1526] text-slate-900 dark:text-slate-50">
                Финдиректор
              </option>
              <option value="sales_head" className="bg-white dark:bg-[#0D1526] text-slate-900 dark:text-slate-50">
                РОП (Продажи)
              </option>
            </select>
          </div>
        )}

        <button
          type="button"
          onClick={onToggleTheme}
          title={theme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему'}
          aria-label={theme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему'}
          className={`w-full inline-flex items-center justify-center gap-2 rounded-xl bg-slate-100 dark:bg-[#0D1526] hover:bg-slate-200/80 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-sm font-medium transition-all active:scale-[0.98] cursor-pointer ${
            compact ? 'p-2.5' : 'px-3.5 py-2'
          }`}
        >
          {theme === 'dark' ? (
            <>
              <Sun className="w-4 h-4 text-amber-400 shrink-0" />
              {!compact && <span>Светлая тема</span>}
            </>
          ) : (
            <>
              <Moon className="w-4 h-4 text-slate-600 shrink-0" />
              {!compact && <span>Тёмная тема</span>}
            </>
          )}
        </button>
      </div>
    </div>
  );
}

export function Sidebar(props: SidebarProps) {
  const { isCollapsed, isMobileOpen, onCloseMobile } = props;

  return (
    <>
      {/* Desktop Fixed / Sticky Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-[width] duration-200 ease-out z-20 ${
          isCollapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        <div
          className={`fixed top-0 left-0 bottom-0 z-20 transition-[width] duration-200 ease-out ${
            isCollapsed ? 'w-[72px]' : 'w-64'
          }`}
        >
          <SidebarContent {...props} isMobile={false} />
        </div>
      </aside>

      {/* Mobile Overlay Drawer */}
      <AnimatePresence>
        {isMobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 lg:hidden flex bg-slate-950/60 backdrop-blur-sm"
            onClick={onCloseMobile}
          >
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="w-72 max-w-[85vw] h-full shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <SidebarContent {...props} isMobile={true} />
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
