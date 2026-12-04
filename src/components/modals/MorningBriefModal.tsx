import { ArrowRight, CheckSquare, ShieldAlert, Sun, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { ComputedSummary } from '../../utils/analytics';
import { formatBYN, formatCompactBYN } from '../../utils/formatters';
import { PulseDataSet, TabId } from '../../types/bi';

interface MorningBriefModalProps {
  isOpen: boolean;
  onClose: () => void;
  snapshotDate: string;
  summary: ComputedSummary;
  data: PulseDataSet;
  onNavigate: (tab: TabId, subTab?: string) => void;
}

export function MorningBriefModal({
  isOpen,
  onClose,
  snapshotDate,
  summary,
  data,
  onNavigate,
}: MorningBriefModalProps) {
  const criticalDebtors = data.Дебиторы.filter(
    (d) => String(d.Статус ?? '').trim().toLowerCase() === 'critical'
  );
  const topOverdueDebtor = [...criticalDebtors].sort(
    (a, b) => b.В_том_числе_Просрочено_BYN - a.В_том_числе_Просрочено_BYN
  )[0];
  const topDeficit = [...data.Дефицит_Товаров].sort(
    (a, b) => b.Упущенная_Выгода_Нед_BYN - a.Упущенная_Выгода_Нед_BYN
  )[0];
  const topOverrun = [...data.БДДС].sort((a, b) => b.Отклонение_BYN - a.Отклонение_BYN)[0];

  const keyRisks: { title: string; detail: string; tab: TabId; subTab?: string }[] = [];

  if (summary.negativeAccountsCount > 0) {
    keyRisks.push({
      title: `Овердрафт на ${summary.negativeAccountsCount} сч. (${formatBYN(summary.negativeAccountsSum)})`,
      detail: 'Требуется переброска ликвидности или закрытие минуса с основного р/с.',
      tab: 'money',
    });
  }
  if (summary.bddsDeviationTotal > 0 || summary.bddsOverrunCount > 0) {
    keyRisks.push({
      title: `Перерасход БДДС: +${formatCompactBYN(Math.max(0, summary.bddsDeviationTotal))}`,
      detail: topOverrun
        ? `Максимальное отклонение по статье «${topOverrun.Статья_Расходов}».`
        : 'Превышение плановых расходов.',
      tab: 'money',
    });
  }
  if (summary.criticalDebtorsCount > 0) {
    keyRisks.push({
      title: `Критическая просрочка ДЗ (${summary.criticalDebtorsCount}): ${formatCompactBYN(summary.criticalDebtorsOverdueSum)}`,
      detail: topOverdueDebtor
        ? `Крупнейший должник: ${topOverdueDebtor.Контрагент_Должник} (${topOverdueDebtor.Срок_Просрочки_Дней} дн. просрочки).`
        : 'Критическая просроченная дебиторская задолженность.',
      tab: 'debts',
    });
  }
  if (summary.deficitCount > 0) {
    keyRisks.push({
      title: `Упущенная выгода по дефициту: ${formatCompactBYN(summary.deficitLostProfitWeek)}/нед`,
      detail: topDeficit
        ? `Критичная позиция: ${topDeficit.Наименование} (остаток ${topDeficit.Текущий_Остаток} ${topDeficit.Ед_Изм}).`
        : `Позиций в дефиците: ${summary.deficitCount}.`,
      tab: 'warehouse',
      subTab: 'deficit',
    });
  }

  const keyActions: { title: string; meta: string; tab: TabId; subTab?: string }[] = [];
  if (summary.criticalDebtorsCount > 0) {
    keyActions.push({
      title: 'Связаться с критическими дебиторами и закрепить график оплат',
      meta: `В зоне critical: ${summary.criticalDebtorsCount} контрагентов (${formatCompactBYN(summary.criticalDebtorsOverdueSum)})`,
      tab: 'debts',
    });
  }
  if (summary.deficitOrderSum > 0 || summary.deficitCount > 0) {
    keyActions.push({
      title: 'Утвердить срочный заказ поставщикам по дефицитным позициям',
      meta: `Рекомендовано к заказу: ${formatCompactBYN(summary.deficitOrderSum)}`,
      tab: 'warehouse',
      subTab: 'recommendations',
    });
  }
  if (summary.bddsOverrunCount > 0) {
    keyActions.push({
      title: 'Проверить перерасход БДДС и сверить платежи в календаре ДДС',
      meta: `Статьи с перерасходом: ${summary.bddsOverrunCount}`,
      tab: 'money',
    });
  }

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
            className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl bg-white/95 dark:bg-[#0C1426]/95 backdrop-blur-xl border border-slate-200 dark:border-slate-700/80 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-[#090F1D]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-400/30 flex items-center justify-center text-amber-600 dark:text-amber-300">
                  <Sun className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                    Брифинг собственника за 30 секунд
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Утренний оперативный срез компании · Срез: {snapshotDate}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-lg text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                aria-label="Закрыть брифинг"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Key Balance Numbers */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bi-tile rounded-xl p-4">
                  <div className="text-xs uppercase tracking-wider font-semibold text-slate-600 dark:text-slate-300">
                    Деньги и кассы
                  </div>
                  <div
                    className={`text-xl font-bold tabular-nums mt-1.5 whitespace-nowrap ${
                      summary.totalCashBalance < 0
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {formatCompactBYN(summary.totalCashBalance)}
                  </div>
                </div>
                <div className="bi-tile rounded-xl p-4">
                  <div className="text-xs uppercase tracking-wider font-semibold text-slate-600 dark:text-slate-300">
                    Чистый баланс
                  </div>
                  <div className="text-xl font-bold tabular-nums text-sky-700 dark:text-sky-300 mt-1.5 whitespace-nowrap">
                    {formatCompactBYN(summary.netWorkingBalance)}
                  </div>
                </div>
                <div className="bi-tile rounded-xl p-4">
                  <div className="text-xs uppercase tracking-wider font-semibold text-slate-600 dark:text-slate-300">
                    Нам должны
                  </div>
                  <div className="text-xl font-bold tabular-nums text-slate-900 dark:text-slate-50 mt-1.5 whitespace-nowrap">
                    {formatCompactBYN(summary.theyOwe)}
                  </div>
                </div>
                <div className="bi-tile rounded-xl p-4">
                  <div className="text-xs uppercase tracking-wider font-semibold text-slate-600 dark:text-slate-300">
                    Мы должны
                  </div>
                  <div className="text-xl font-bold tabular-nums text-rose-600 dark:text-rose-400 mt-1.5 whitespace-nowrap">
                    {formatCompactBYN(summary.weOwe)}
                  </div>
                </div>
              </div>

              {/* Critical Risks */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-rose-700 dark:text-rose-300 font-semibold">
                  <ShieldAlert className="w-4 h-4" />
                  Критические риски
                </div>
                <div className="bi-tile divide-y divide-slate-200 dark:divide-slate-800 rounded-xl overflow-hidden">
                  {keyRisks.length === 0 ? (
                    <div className="px-4 py-5 text-sm text-slate-600 dark:text-slate-400 text-center">
                      Критические риски по загруженным данным не зафиксированы
                    </div>
                  ) : (
                    keyRisks.map((risk, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between gap-4 px-4 py-3.5 hover:bg-slate-100/80 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                            {risk.title}
                          </div>
                          <div className="text-sm text-slate-600 dark:text-slate-300 mt-0.5 break-words">
                            {risk.detail}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onNavigate(risk.tab, risk.subTab);
                            onClose();
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white dark:bg-[#0D1526] hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-medium text-sky-700 dark:text-sky-300 shrink-0 cursor-pointer transition-all active:scale-[0.98]"
                        >
                          Открыть
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Priority Actions */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-emerald-700 dark:text-emerald-300 font-semibold">
                  <CheckSquare className="w-4 h-4" />
                  Приоритетные действия на сегодня
                </div>
                <div className="bi-tile divide-y divide-slate-200 dark:divide-slate-800 rounded-xl overflow-hidden">
                  {keyActions.length === 0 ? (
                    <div className="px-4 py-5 text-sm text-slate-600 dark:text-slate-400 text-center">
                      Срочных задач по текущим данным нет
                    </div>
                  ) : (
                    keyActions.map((act, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between gap-4 px-4 py-3.5 hover:bg-slate-100/80 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                            {idx + 1}. {act.title}
                          </div>
                          <div className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">
                            {act.meta}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onNavigate(act.tab, act.subTab);
                            onClose();
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-sky-50 dark:bg-sky-500/15 hover:bg-sky-100 dark:hover:bg-sky-500/25 border border-sky-200 dark:border-sky-400/30 text-sm font-medium text-sky-700 dark:text-sky-300 shrink-0 cursor-pointer transition-all active:scale-[0.98]"
                        >
                          Перейти
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
