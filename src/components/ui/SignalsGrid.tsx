import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, ArrowRight, ChevronDown, ChevronUp, ShieldAlert } from 'lucide-react';
import { AlertSignal, TabId } from '../../types/bi';

interface SignalsGridProps {
  signals: AlertSignal[];
  onNavigate: (tab: TabId, subTab?: string) => void;
  onOpenDrawer: () => void;
}

export function SignalsGrid({
  signals,
  onNavigate,
  onOpenDrawer,
}: SignalsGridProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);

  if (signals.length === 0) return null;

  const visibleSignals = signals.slice(0, 4);

  return (
    <section className="mb-6 rounded-2xl bi-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="inline-flex h-2.5 w-2.5 rounded-full bg-rose-500 animate-pulse shrink-0" />
          <h2 className="text-xs uppercase tracking-wider font-semibold text-slate-700 dark:text-slate-200">
            Сигналы внимания ({signals.length})
          </h2>
          <button
            type="button"
            onClick={() => setIsCollapsed((prev) => !prev)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
          >
            {isCollapsed ? (
              <>
                Показать
                <ChevronDown className="w-3.5 h-3.5" />
              </>
            ) : (
              <>
                Свернуть
                <ChevronUp className="w-3.5 h-3.5" />
              </>
            )}
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenDrawer}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-sky-700 dark:text-sky-300 hover:text-sky-600 dark:hover:text-sky-200 transition-colors cursor-pointer whitespace-nowrap"
        >
          Все сигналы ({signals.length})
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      <AnimatePresence initial={false}>
        {!isCollapsed && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden"
          >
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
              {visibleSignals.map((sig) => {
                const isCrit = sig.severity === 'critical';
                return (
                  <button
                    key={sig.id}
                    type="button"
                    onClick={() => onNavigate(sig.targetTab, sig.subTab)}
                    className={`min-w-0 text-left rounded-xl border p-3.5 transition-all active:scale-[0.98] cursor-pointer flex flex-col justify-between gap-2 ${
                      isCrit
                        ? 'bg-rose-50/80 hover:bg-rose-100/80 border-rose-200 dark:bg-rose-500/12 dark:hover:bg-rose-500/20 dark:border-rose-400/30'
                        : 'bg-amber-50/80 hover:bg-amber-100/80 border-amber-200 dark:bg-amber-500/12 dark:hover:bg-amber-500/20 dark:border-amber-400/30'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 min-w-0">
                      <div className="flex items-start gap-2 min-w-0">
                        {isCrit ? (
                          <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-300 shrink-0 mt-0.5" />
                        ) : (
                          <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-300 shrink-0 mt-0.5" />
                        )}
                        <span
                          className={`text-sm font-semibold leading-snug line-clamp-2 break-words ${
                            isCrit
                              ? 'text-rose-900 dark:text-rose-100'
                              : 'text-amber-900 dark:text-amber-100'
                          }`}
                          title={sig.title}
                        >
                          {sig.title}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/70 dark:border-slate-700/50">
                      <span
                        className={`text-sm font-bold tabular-nums whitespace-nowrap ${
                          isCrit
                            ? 'text-rose-700 dark:text-rose-300'
                            : 'text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {sig.metric}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-sky-700 dark:text-sky-300 whitespace-nowrap">
                        Перейти
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
