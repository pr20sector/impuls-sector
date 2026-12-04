import { AlertTriangle, ArrowRight, BellRing, CheckCircle2, ShieldAlert, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertSignal, TabId } from '../../types/bi';

interface SignalsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  signals: AlertSignal[];
  onNavigate: (tab: TabId, subTab?: string) => void;
}

export function SignalsDrawer({
  isOpen,
  onClose,
  signals,
  onNavigate,
}: SignalsDrawerProps) {
  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/55 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-md h-full bg-white/95 dark:bg-[#0C1426]/95 backdrop-blur-xl border-l border-slate-200 dark:border-slate-700/80 flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-[#090F1D]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-400/30 flex items-center justify-center text-rose-600 dark:text-rose-300">
                  <BellRing className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                    Сигналы внимания ({signals.length})
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Автоматический контроль отклонений из 1С
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-lg text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                aria-label="Закрыть панель сигналов"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {signals.length === 0 ? (
                <div className="bi-tile rounded-xl p-6 text-center">
                  <CheckCircle2 className="w-9 h-9 text-emerald-600 dark:text-emerald-400 mx-auto mb-2.5" />
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    Отклонений не выявлено
                  </div>
                  <div className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                    Все показатели находятся в пределах целевых порогов.
                  </div>
                </div>
              ) : (
                signals.map((sig) => {
                  const isCritical = sig.severity === 'critical';
                  return (
                    <motion.button
                      key={sig.id}
                      type="button"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.18 }}
                      onClick={() => {
                        onNavigate(sig.targetTab, sig.subTab);
                        onClose();
                      }}
                      className={`w-full text-left rounded-xl border p-4 transition-all cursor-pointer active:scale-[0.99] ${
                        isCritical
                          ? 'border-rose-200 dark:border-rose-400/30 bg-rose-50/75 dark:bg-rose-500/12 hover:bg-rose-50 dark:hover:bg-rose-500/18'
                          : 'border-amber-200 dark:border-amber-400/30 bg-amber-50/75 dark:bg-amber-500/12 hover:bg-amber-50 dark:hover:bg-amber-500/18'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2 min-w-0">
                          {isCritical ? (
                            <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-300 shrink-0" />
                          ) : (
                            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-300 shrink-0" />
                          )}
                          <span
                            className={`text-sm font-semibold ${
                              isCritical
                                ? 'text-rose-900 dark:text-rose-200'
                                : 'text-amber-900 dark:text-amber-200'
                            }`}
                          >
                            {sig.title}
                          </span>
                        </div>
                        <span
                          className={`text-sm tabular-nums font-bold shrink-0 ${
                            isCritical
                              ? 'text-rose-700 dark:text-rose-300'
                              : 'text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          {sig.metric}
                        </span>
                      </div>
                      <p className="text-sm text-slate-700 dark:text-slate-200 mt-2 leading-relaxed">
                        {sig.detail}
                      </p>
                      <div className="flex items-center justify-end gap-1.5 text-xs text-sky-700 dark:text-sky-300 font-semibold mt-3">
                        Перейти в раздел
                        <ArrowRight className="w-3.5 h-3.5" />
                      </div>
                    </motion.button>
                  );
                })
              )}
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
