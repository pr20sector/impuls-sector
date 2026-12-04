import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowDownLeft, ArrowDownUp, ArrowUpRight, Scale, Search } from 'lucide-react';
import { CreditorRow, DebtorRow, PulseDataSet } from '../../types/bi';
import { ComputedSummary } from '../../utils/analytics';
import { formatBYN } from '../../utils/formatters';
import { BentoKpiCard } from '../ui/BentoKpiCard';

type DebtsViewMode = 'both' | 'debtors' | 'creditors';

interface Tab07DebtsProps {
  data: PulseDataSet;
  summary: ComputedSummary;
}

export function Tab07Debts({ data, summary }: Tab07DebtsProps) {
  const [viewMode, setViewMode] = useState<DebtsViewMode>('both');

  const [debManager, setDebManager] = useState('Все');
  const [debSearch, setDebSearch] = useState('');
  const [debSort, setDebSort] = useState<keyof DebtorRow>('В_том_числе_Просрочено_BYN');
  const [debAsc, setDebAsc] = useState(false);

  const [crdSearch, setCrdSearch] = useState('');
  const [crdSort, setCrdSort] = useState<keyof CreditorRow>('Сумма_к_Оплате_BYN');
  const [crdAsc, setCrdAsc] = useState(false);

  const managers = useMemo(() => {
    const set = new Set<string>();
    data.Дебиторы.forEach((d) => {
      if (d.Ответственный_Менеджер) set.add(d.Ответственный_Менеджер);
    });
    return ['Все', ...Array.from(set).sort()];
  }, [data.Дебиторы]);

  const filteredDebtors = useMemo(() => {
    const q = debSearch.trim().toLowerCase();
    return data.Дебиторы.filter((d) => {
      if (debManager !== 'Все' && d.Ответственный_Менеджер !== debManager) return false;
      if (
        q &&
        !d.Контрагент_Должник.toLowerCase().includes(q) &&
        !d.УНП.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    }).sort((a, b) => {
      const va = a[debSort];
      const vb = b[debSort];
      if (typeof va === 'string' && typeof vb === 'string') {
        return debAsc ? va.localeCompare(vb) : vb.localeCompare(va);
      }
      return debAsc ? Number(va) - Number(vb) : Number(vb) - Number(va);
    });
  }, [data.Дебиторы, debManager, debSearch, debSort, debAsc]);

  const filteredCreditors = useMemo(() => {
    const q = crdSearch.trim().toLowerCase();
    return data.Кредиторы.filter(
      (c) => !q || c.Поставщик_Кредитор.toLowerCase().includes(q)
    ).sort((a, b) => {
      const va = a[crdSort];
      const vb = b[crdSort];
      if (typeof va === 'string' && typeof vb === 'string') {
        return crdAsc ? va.localeCompare(vb) : vb.localeCompare(va);
      }
      return crdAsc ? Number(va) - Number(vb) : Number(vb) - Number(va);
    });
  }, [data.Кредиторы, crdSearch, crdSort, crdAsc]);

  const concentrationShare = useMemo(() => {
    const majorDebSum = [...data.Дебиторы]
      .sort((a, b) => b.Общая_Задолженность_BYN - a.Общая_Задолженность_BYN)
      .slice(0, 10)
      .reduce((acc, d) => acc + d.Общая_Задолженность_BYN, 0);
    const majorCrdSum = [...data.Кредиторы]
      .sort((a, b) => b.Сумма_к_Оплате_BYN - a.Сумма_к_Оплате_BYN)
      .slice(0, 10)
      .reduce((acc, c) => acc + c.Сумма_к_Оплате_BYN, 0);

    return {
      debSum: majorDebSum,
      debPct: summary.theyOwe > 0 ? Math.min(100, (majorDebSum / summary.theyOwe) * 100) : 0,
      crdSum: majorCrdSum,
      crdPct: summary.weOwe > 0 ? Math.min(100, (majorCrdSum / summary.weOwe) * 100) : 0,
    };
  }, [data.Дебиторы, data.Кредиторы, summary.theyOwe, summary.weOwe]);

  const totalPair = summary.theyOwe + summary.weOwe;
  const theyPct = totalPair > 0 ? (summary.theyOwe / totalPair) * 100 : 50;

  return (
    <div className="space-y-6">
      {/* Balance Bento Row + Ratio Bar */}
      <div className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <BentoKpiCard
            index={0}
            title="Нам должны всего (ДЗ)"
            icon={ArrowDownLeft}
            tone="emerald"
            value={formatBYN(summary.theyOwe, 2)}
            subtitle={`Крупнейшие дебиторы: ${formatBYN(concentrationShare.debSum, 0)} (${concentrationShare.debPct.toFixed(1)}% баланса)`}
          />
          <BentoKpiCard
            index={1}
            title="Мы должны всего (КЗ)"
            icon={ArrowUpRight}
            tone="rose"
            value={formatBYN(summary.weOwe, 2)}
            subtitle={`Крупнейшие кредиторы: ${formatBYN(concentrationShare.crdSum, 0)} (${concentrationShare.crdPct.toFixed(1)}% баланса)`}
          />
          <BentoKpiCard
            index={2}
            title="Чистое сальдо (ДЗ − КЗ)"
            icon={Scale}
            tone={summary.debtsNetSaldo >= 0 ? 'sky' : 'rose'}
            value={`${summary.debtsNetSaldo >= 0 ? '+' : ''}${formatBYN(summary.debtsNetSaldo, 2)}`}
            subtitle={`Просрочено ДЗ: ${formatBYN(summary.totalOverdueDebtors, 0)} · КЗ: ${formatBYN(summary.totalOverdueCreditors, 0)}`}
          />
        </div>

        {/* Visual Ratio Bar */}
        <div className="bi-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-sm font-semibold text-slate-700 dark:text-slate-200 mb-2 tabular-nums">
            <span className="text-emerald-700 dark:text-emerald-300">
              Нам должны ({theyPct.toFixed(1)}%)
            </span>
            <span className="text-rose-700 dark:text-rose-300">
              Мы должны ({(100 - theyPct).toFixed(1)}%)
            </span>
          </div>
          <div className="w-full h-3 rounded-full bg-gradient-to-r from-rose-500 to-rose-400 overflow-hidden flex">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${theyPct}%` }}
              transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
              className="h-full bg-gradient-to-r from-emerald-500 to-emerald-400"
            />
          </div>
        </div>
      </div>

      {/* View Mode Switch */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap rounded-xl bg-slate-200/80 dark:bg-[#0B1222] border border-slate-300/70 dark:border-slate-800 p-1 gap-1">
          {(
            [
              ['both', 'Дебиторы и Кредиторы рядом'],
              ['debtors', `Только Дебиторы (${data.Дебиторы.length})`],
              ['creditors', `Только Кредиторы (${data.Кредиторы.length})`],
            ] as const
          ).map(([id, label]) => {
            const active = viewMode === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setViewMode(id)}
                className={`relative px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'text-sky-700 dark:text-sky-300'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="debtsViewTabBg"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-lg bg-white dark:bg-sky-500/20 shadow-xs border border-slate-200 dark:border-sky-400/30"
                  />
                )}
                <span className="relative z-10">{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Side-by-side or single grid */}
      <div
        className={`grid gap-5 ${
          viewMode === 'both' ? 'grid-cols-1 min-[1600px]:grid-cols-2' : 'grid-cols-1'
        }`}
      >
        {/* Debtors */}
        {(viewMode === 'both' || viewMode === 'debtors') && (
          <div className="space-y-3 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <h3 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                Дебиторы ({filteredDebtors.length})
              </h3>
              <div className="flex flex-wrap items-center gap-2.5">
                <select
                  value={debManager}
                  onChange={(e) => setDebManager(e.target.value)}
                  className="rounded-xl bg-white dark:bg-[#0D1526] border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:border-sky-500"
                >
                  {managers.map((m) => (
                    <option key={m} value={m}>
                      {m === 'Все' ? 'Все менеджеры' : m}
                    </option>
                  ))}
                </select>
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={debSearch}
                    onChange={(e) => setDebSearch(e.target.value)}
                    placeholder="Контрагент или УНП…"
                    className="pl-9 pr-3.5 py-2 rounded-xl bg-white dark:bg-[#0D1526] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-50 placeholder:text-slate-400 focus:outline-none focus:border-sky-500 w-56"
                  />
                </div>
              </div>
            </div>

            <div className="bi-card rounded-2xl overflow-hidden min-w-0">
              <div className="overflow-x-auto w-full">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 z-10 bg-slate-100/95 dark:bg-[#0B1221]/95 backdrop-blur-sm">
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300">
                      {(
                        [
                          ...(viewMode !== 'both' ? [['ID', 'ID', 'left'] as const] : []),
                          ['Контрагент_Должник', 'Контрагент', 'left'],
                          ['УНП', 'УНП', 'left'],
                          ['Общая_Задолженность_BYN', 'Общий долг', 'right'],
                          ['В_том_числе_Просрочено_BYN', 'Просрочено', 'right'],
                          ['Срок_Просрочки_Дней', 'Дней', 'right'],
                          ['Ответственный_Менеджер', 'Менеджер', 'left'],
                          ['Статус', 'Статус', 'center'],
                        ] as const
                      ).map(([key, label, align]) => (
                        <th
                          key={key}
                          className={`${
                            viewMode === 'both' ? 'py-2.5 px-2.5' : 'py-3.5 px-3.5'
                          } text-xs uppercase tracking-wider font-semibold whitespace-nowrap ${
                            align === 'right'
                              ? 'text-right'
                              : align === 'center'
                                ? 'text-center'
                                : 'text-left'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              if (debSort === key) setDebAsc(!debAsc);
                              else {
                                setDebSort(key);
                                setDebAsc(false);
                              }
                            }}
                            className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                          >
                            {label}
                            <ArrowDownUp className="w-3.5 h-3.5" />
                          </button>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
                    {filteredDebtors.length === 0 ? (
                      <tr>
                        <td
                          colSpan={viewMode === 'both' ? 7 : 8}
                          className="py-12 text-center text-sm text-slate-500 dark:text-slate-400"
                        >
                          Нет данных
                        </td>
                      </tr>
                    ) : (
                      filteredDebtors.map((d, idx) => {
                        const st = d.Статус.trim().toLowerCase();
                        const isCrit = st === 'critical' || st.includes('крит');
                        const isWarn = st === 'warning' || st.includes('просроч') || st.includes('вним');
                        const cellPad = viewMode === 'both' ? 'py-2.5 px-2.5' : 'py-3.5 px-3.5';
                        return (
                          <tr
                            key={`${d.ID || 'deb'}-${idx}`}
                            className="hover:bg-sky-50/50 dark:hover:bg-sky-500/[0.06] transition-colors"
                          >
                            {viewMode !== 'both' && (
                              <td className={`${cellPad} font-mono text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap`}>
                                {d.ID}
                              </td>
                            )}
                            <td className={`${cellPad} font-medium text-slate-900 dark:text-slate-50 whitespace-normal break-words max-w-[200px]`}>
                              <div title={d.Контрагент_Должник}>
                                {d.Контрагент_Должник}
                              </div>
                            </td>
                            <td className={`${cellPad} font-mono text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap`}>
                              {d.УНП}
                            </td>
                            <td className={`${cellPad} text-right tabular-nums text-slate-800 dark:text-slate-200 whitespace-nowrap`}>
                              {formatBYN(d.Общая_Задолженность_BYN, 2)}
                            </td>
                            <td
                              className={`${cellPad} text-right tabular-nums font-semibold whitespace-nowrap ${
                                d.В_том_числе_Просрочено_BYN > 0
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-slate-600 dark:text-slate-400'
                              }`}
                            >
                              {formatBYN(d.В_том_числе_Просрочено_BYN, 2)}
                            </td>
                            <td
                              className={`${cellPad} text-right tabular-nums whitespace-nowrap ${
                                d.Срок_Просрочки_Дней >= 30
                                  ? 'text-rose-600 dark:text-rose-400 font-bold'
                                  : d.Срок_Просрочки_Дней > 0
                                    ? 'text-amber-600 dark:text-amber-300 font-semibold'
                                    : 'text-slate-600 dark:text-slate-400'
                              }`}
                            >
                              {d.Срок_Просрочки_Дней}
                            </td>
                            <td
                              className={`${cellPad} text-slate-800 dark:text-slate-200 ${
                                viewMode === 'both'
                                  ? 'whitespace-normal break-words max-w-[130px]'
                                  : 'whitespace-nowrap'
                              }`}
                            >
                              {d.Ответственный_Менеджер}
                            </td>
                            <td className={`${cellPad} text-center whitespace-nowrap`}>
                              {d.Статус ? (
                                <span
                                  className={`px-2 py-0.5 rounded-md text-xs font-medium border ${
                                    isCrit
                                      ? 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-400/30'
                                      : isWarn
                                        ? 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-400/30'
                                        : 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/30'
                                  }`}
                                >
                                  {d.Статус}
                                </span>
                              ) : null}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Creditors */}
        {(viewMode === 'both' || viewMode === 'creditors') && (
          <div className="space-y-3 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <h3 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                Кредиторы ({filteredCreditors.length})
              </h3>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={crdSearch}
                  onChange={(e) => setCrdSearch(e.target.value)}
                  placeholder="Поиск поставщика…"
                  className="pl-9 pr-3.5 py-2 rounded-xl bg-white dark:bg-[#0D1526] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-50 placeholder:text-slate-400 focus:outline-none focus:border-sky-500 w-56"
                />
              </div>
            </div>

            <div className="bi-card rounded-2xl overflow-hidden min-w-0">
              <div className="overflow-x-auto w-full">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 z-10 bg-slate-100/95 dark:bg-[#0B1221]/95 backdrop-blur-sm">
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300">
                      {(
                        [
                          ...(viewMode !== 'both' ? [['ID', 'ID', 'left'] as const] : []),
                          ['Поставщик_Кредитор', 'Поставщик', 'left'],
                          ['Сумма_к_Оплате_BYN', 'К оплате BYN', 'right'],
                          ['Срок_Оплаты', 'Срок оплаты', 'right'],
                          ['Просрочено_Нами_BYN', 'Просрочено нами', 'right'],
                          ['Статус_Оплаты', 'Статус', 'center'],
                        ] as const
                      ).map(([key, label, align]) => (
                        <th
                          key={key}
                          className={`${
                            viewMode === 'both' ? 'py-2.5 px-2.5' : 'py-3.5 px-3.5'
                          } text-xs uppercase tracking-wider font-semibold whitespace-nowrap ${
                            align === 'right'
                              ? 'text-right'
                              : align === 'center'
                                ? 'text-center'
                                : 'text-left'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              if (crdSort === key) setCrdAsc(!crdAsc);
                              else {
                                setCrdSort(key);
                                setCrdAsc(false);
                              }
                            }}
                            className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                          >
                            {label}
                            <ArrowDownUp className="w-3.5 h-3.5" />
                          </button>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
                    {filteredCreditors.length === 0 ? (
                      <tr>
                        <td
                          colSpan={viewMode === 'both' ? 5 : 6}
                          className="py-12 text-center text-sm text-slate-500 dark:text-slate-400"
                        >
                          Нет данных
                        </td>
                      </tr>
                    ) : (
                      filteredCreditors.map((c, idx) => {
                        const st = c.Статус_Оплаты.trim().toLowerCase();
                        const isOverdue =
                          st === 'overdue' || st.includes('просроч') || c.Просрочено_Нами_BYN > 0;
                        const isScheduled = st === 'scheduled' || st.includes('план');
                        const cellPad = viewMode === 'both' ? 'py-2.5 px-2.5' : 'py-3.5 px-3.5';
                        return (
                          <tr
                            key={`${c.ID || 'crd'}-${idx}`}
                            className="hover:bg-sky-50/50 dark:hover:bg-sky-500/[0.06] transition-colors"
                          >
                            {viewMode !== 'both' && (
                              <td className={`${cellPad} font-mono text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap`}>
                                {c.ID}
                              </td>
                            )}
                            <td className={`${cellPad} font-medium text-slate-900 dark:text-slate-50 whitespace-normal break-words max-w-[200px]`}>
                              <div title={c.Поставщик_Кредитор}>
                                {c.Поставщик_Кредитор}
                              </div>
                            </td>
                            <td className={`${cellPad} text-right tabular-nums text-slate-800 dark:text-slate-200 whitespace-nowrap`}>
                              {formatBYN(c.Сумма_к_Оплате_BYN, 2)}
                            </td>
                            <td className={`${cellPad} text-right tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap`}>
                              {c.Срок_Оплаты}
                            </td>
                            <td
                              className={`${cellPad} text-right tabular-nums font-semibold whitespace-nowrap ${
                                c.Просрочено_Нами_BYN > 0
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-slate-600 dark:text-slate-400'
                              }`}
                            >
                              {formatBYN(c.Просрочено_Нами_BYN, 2)}
                            </td>
                            <td className={`${cellPad} text-center whitespace-nowrap`}>
                              {c.Статус_Оплаты ? (
                                <span
                                  className={`px-2 py-0.5 rounded-md text-xs font-medium border ${
                                    isOverdue
                                      ? 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-400/30'
                                      : isScheduled
                                        ? 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-400/30'
                                        : 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/30'
                                  }`}
                                >
                                  {c.Статус_Оплаты}
                                </span>
                              ) : null}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
