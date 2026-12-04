import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowDownUp,
  Search,
  Target,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useTheme } from '../../context/ThemeContext';
import {
  CounterpartyRevenueRow,
  ManagerRow,
  NomenclatureRow,
  PulseDataSet,
} from '../../types/bi';
import { formatBYN, formatCompactAxisTick, formatNumber, formatPercent } from '../../utils/formatters';
import { BentoKpiCard } from '../ui/BentoKpiCard';
import { ChartCard } from '../ui/ChartCard';
import { DarkChartTooltip } from '../ui/ChartTooltip';
import { PaginationBar } from '../ui/PaginationBar';

type SalesSubTab = 'managers' | 'counterparties' | 'nomenclature';

interface Tab03SalesManagersProps {
  data: PulseDataSet;
  initialSubTab?: string;
  onSubTabChange?: (subTab: SalesSubTab) => void;
}

export function Tab03SalesManagers({
  data,
  initialSubTab,
  onSubTabChange,
}: Tab03SalesManagersProps) {
  const { isDark } = useTheme();
  const [subTab, setSubTab] = useState<SalesSubTab>('managers');
  const [mgrSort, setMgrSort] = useState<keyof ManagerRow>('Выручка_BYN');
  const [mgrAsc, setMgrAsc] = useState(false);

  const [cpSearch, setCpSearch] = useState('');
  const [cpSort, setCpSort] = useState<keyof CounterpartyRevenueRow>('Сумма_Выручки_BYN');
  const [cpAsc, setCpAsc] = useState(false);

  const [nomCategory, setNomCategory] = useState('Все');
  const [nomSearch, setNomSearch] = useState('');
  const [nomSort, setNomSort] = useState<keyof NomenclatureRow>('Выручка_Без_НДС_BYN');
  const [nomAsc, setNomAsc] = useState(false);
  const [nomPage, setNomPage] = useState(1);
  const [nomPageSize, setNomPageSize] = useState(50);

  const axisTickColor = isDark ? '#CBD5E1' : '#334155';
  const gridStroke = isDark ? '#1E293B' : '#E2E8F0';
  const axisLineStroke = isDark ? '#334155' : '#CBD5E1';
  const cursorFill = isDark ? 'rgba(56, 189, 248, 0.08)' : 'rgba(14, 165, 233, 0.06)';

  useEffect(() => {
    if (
      initialSubTab === 'managers' ||
      initialSubTab === 'counterparties' ||
      initialSubTab === 'nomenclature'
    ) {
      setSubTab(initialSubTab);
    }
  }, [initialSubTab]);

  const handleSubTabChange = (next: SalesSubTab) => {
    setSubTab(next);
    onSubTabChange?.(next);
  };

  // Managers analytics
  const mgrSummary = useMemo(() => {
    const plan = data.Оптовые_Менеджеры.reduce((a, m) => a + m.План_BYN, 0);
    const rev = data.Оптовые_Менеджеры.reduce((a, m) => a + m.Выручка_BYN, 0);
    const profit = data.Оптовые_Менеджеры.reduce((a, m) => a + m.Прибыль_BYN, 0);
    const overdue = data.Оптовые_Менеджеры.reduce((a, m) => a + m.Просроченная_Дебиторка_BYN, 0);
    return { plan, rev, profit, overdue, pct: plan > 0 ? (rev / plan) * 100 : 0 };
  }, [data.Оптовые_Менеджеры]);

  const sortedManagers = useMemo(() => {
    return [...data.Оптовые_Менеджеры].sort((a, b) => {
      const va = a[mgrSort];
      const vb = b[mgrSort];
      if (typeof va === 'string' && typeof vb === 'string') {
        return mgrAsc ? va.localeCompare(vb) : vb.localeCompare(va);
      }
      return mgrAsc ? Number(va) - Number(vb) : Number(vb) - Number(va);
    });
  }, [data.Оптовые_Менеджеры, mgrSort, mgrAsc]);

  const mgrChartData = useMemo(
    () =>
      data.Оптовые_Менеджеры.map((m) => ({
        name: m.ФИО_Менеджера,
        fullName: m.ФИО_Менеджера,
        Выручка: m.Выручка_BYN,
        Дебиторка: m.Дебиторская_Задолженность_BYN,
        Просрочка: m.Просроченная_Дебиторка_BYN,
      })),
    [data.Оптовые_Менеджеры]
  );

  // Counterparties analytics
  const totalCpRev = useMemo(
    () => data.Выручка_Контрагенты.reduce((a, c) => a + c.Сумма_Выручки_BYN, 0),
    [data.Выручка_Контрагенты]
  );

  const filteredCp = useMemo(() => {
    const q = cpSearch.trim().toLowerCase();
    return data.Выручка_Контрагенты.filter(
      (r) => !q || r.Контрагент.toLowerCase().includes(q)
    ).sort((a, b) => {
      const va = a[cpSort];
      const vb = b[cpSort];
      if (typeof va === 'string' && typeof vb === 'string') {
        return cpAsc ? va.localeCompare(vb) : vb.localeCompare(va);
      }
      return cpAsc ? Number(va) - Number(vb) : Number(vb) - Number(va);
    });
  }, [data.Выручка_Контрагенты, cpSearch, cpSort, cpAsc]);

  const cpChartData = useMemo(() => {
    return [...data.Выручка_Контрагенты]
      .sort((a, b) => Math.abs(b.Сумма_Выручки_BYN) - Math.abs(a.Сумма_Выручки_BYN))
      .slice(0, 12)
      .map((r) => ({
        name: r.Контрагент.length > 22 ? `${r.Контрагент.slice(0, 22)}…` : r.Контрагент,
        fullName: r.Контрагент,
        Выручка: r.Сумма_Выручки_BYN,
      }));
  }, [data.Выручка_Контрагенты]);

  // Nomenclature analytics
  const nomCategories = useMemo(() => {
    const set = new Set<string>();
    data.Анализ_Номенклатуры.forEach((n) => {
      if (n.Категория) set.add(n.Категория);
    });
    return ['Все', ...Array.from(set).sort()];
  }, [data.Анализ_Номенклатуры]);

  const filteredNom = useMemo(() => {
    const q = nomSearch.trim().toLowerCase();
    return data.Анализ_Номенклатуры.filter((row) => {
      if (nomCategory !== 'Все' && row.Категория !== nomCategory) return false;
      if (
        q &&
        !row.Номенклатура.toLowerCase().includes(q) &&
        !row.Категория.toLowerCase().includes(q) &&
        !row.ID.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    }).sort((a, b) => {
      const va = a[nomSort];
      const vb = b[nomSort];
      if (typeof va === 'string' && typeof vb === 'string') {
        return nomAsc ? va.localeCompare(vb) : vb.localeCompare(va);
      }
      return nomAsc ? Number(va) - Number(vb) : Number(vb) - Number(va);
    });
  }, [data.Анализ_Номенклатуры, nomCategory, nomSearch, nomSort, nomAsc]);

  const pagedNom = useMemo(() => {
    const start = (nomPage - 1) * nomPageSize;
    return filteredNom.slice(start, start + nomPageSize);
  }, [filteredNom, nomPage, nomPageSize]);

  useEffect(() => {
    setNomPage(1);
  }, [nomCategory, nomSearch, nomPageSize]);

  return (
    <div className="space-y-6">
      {/* Subtabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap rounded-xl bg-slate-200/80 dark:bg-[#0B1222] border border-slate-300/70 dark:border-slate-800 p-1 gap-1">
          {[
            { id: 'managers' as SalesSubTab, label: `Оптовые менеджеры (${data.Оптовые_Менеджеры.length})` },
            { id: 'counterparties' as SalesSubTab, label: `Выручка по контрагентам (${data.Выручка_Контрагенты.length})` },
            { id: 'nomenclature' as SalesSubTab, label: `Анализ номенклатуры (${data.Анализ_Номенклатуры.length})` },
          ].map((t) => {
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => handleSubTabChange(t.id)}
                className={`relative px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'text-sky-700 dark:text-sky-300'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="salesSubTabBg"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-lg bg-white dark:bg-sky-500/20 shadow-xs border border-slate-200 dark:border-sky-400/30"
                  />
                )}
                <span className="relative z-10">{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Subtab 1: Wholesale Managers */}
      {subTab === 'managers' && (
        <motion.div
          key="mgr"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22 }}
          className="space-y-5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <BentoKpiCard
              index={0}
              title="План отдела"
              icon={Target}
              tone="sky"
              value={formatBYN(mgrSummary.plan, 0)}
            />
            <BentoKpiCard
              index={1}
              title="Факт выручки"
              icon={TrendingUp}
              tone="sky"
              value={formatBYN(mgrSummary.rev, 0)}
              subtitle={`Выполнение: ${formatPercent(mgrSummary.pct, 1)}`}
              progressPct={mgrSummary.pct}
              progressTone={mgrSummary.pct >= 100 ? 'emerald' : 'sky'}
            />
            <BentoKpiCard
              index={2}
              title="Валовая прибыль"
              icon={Wallet}
              tone="emerald"
              value={formatBYN(mgrSummary.profit, 0)}
            />
            <BentoKpiCard
              index={3}
              title="Просроченная ДЗ"
              icon={AlertTriangle}
              tone="rose"
              value={formatBYN(mgrSummary.overdue, 0)}
            />
          </div>

          <ChartCard
            title="Сравнение выручки, дебиторки и просрочки по менеджерам (BYN)"
            legend={[
              { label: 'Выручка', colorClass: 'bg-sky-500' },
              { label: 'Дебиторка', colorClass: 'bg-amber-400' },
              { label: 'Просрочка', colorClass: 'bg-rose-500' },
            ]}
          >
            <div className="h-[320px] w-full">
              {mgrChartData.length === 0 ? (
                <div className="h-full flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
                  Нет данных на листе «Оптовые_Менеджеры»
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={mgrChartData}
                    barGap={6}
                    margin={{ top: 16, right: 20, left: 10, bottom: 24 }}
                  >
                    <defs>
                      <linearGradient id="mgrGradRev" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#38BDF8" />
                        <stop offset="100%" stopColor="#0284C7" />
                      </linearGradient>
                      <linearGradient id="mgrGradDz" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#FBBF24" />
                        <stop offset="100%" stopColor="#D97706" />
                      </linearGradient>
                      <linearGradient id="mgrGradOver" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#FB7185" />
                        <stop offset="100%" stopColor="#E11D48" />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="4 4" stroke={gridStroke} vertical={false} />
                    <XAxis
                      dataKey="name"
                      tick={{ fill: axisTickColor, fontSize: 12 }}
                      axisLine={{ stroke: axisLineStroke }}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fill: axisTickColor, fontSize: 12 }}
                      tickFormatter={formatCompactAxisTick}
                      axisLine={false}
                      tickLine={false}
                    />
                    <ReferenceLine y={0} stroke={axisLineStroke} />
                    <Tooltip cursor={{ fill: cursorFill }} content={<DarkChartTooltip />} />
                    <Bar
                      dataKey="Выручка"
                      fill="url(#mgrGradRev)"
                      radius={[8, 8, 0, 0]}
                      barSize={24}
                      maxBarSize={36}
                      animationDuration={650}
                    />
                    <Bar
                      dataKey="Дебиторка"
                      fill="url(#mgrGradDz)"
                      radius={[8, 8, 0, 0]}
                      barSize={24}
                      maxBarSize={36}
                      animationDuration={650}
                    />
                    <Bar
                      dataKey="Просрочка"
                      fill="url(#mgrGradOver)"
                      radius={[8, 8, 0, 0]}
                      barSize={24}
                      maxBarSize={36}
                      animationDuration={650}
                    />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </ChartCard>

          <div className="bi-card rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 z-10 bg-slate-100/95 dark:bg-[#0B1221]/95 backdrop-blur-sm">
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300">
                    {(
                      [
                        ['ФИО_Менеджера', 'Менеджер', 'left'],
                        ['Отдел', 'Отдел', 'left'],
                        ['План_BYN', 'План BYN', 'right'],
                        ['Выручка_BYN', 'Выручка BYN', 'right'],
                        ['Отклонение_От_Плана_BYN', 'Откл. от плана', 'right'],
                        ['Прибыль_BYN', 'Прибыль BYN', 'right'],
                        ['Маржинальность_%', 'Маржа %', 'right'],
                        ['Количество_Заказов', 'Заказы', 'right'],
                        ['Дебиторская_Задолженность_BYN', 'ДЗ всего', 'right'],
                        ['Просроченная_Дебиторка_BYN', 'Просроч. ДЗ', 'right'],
                      ] as const
                    ).map(([key, label, align]) => (
                      <th
                        key={key}
                        className={`py-3.5 px-4 text-xs uppercase tracking-wider font-semibold whitespace-nowrap text-${align}`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            if (mgrSort === key) setMgrAsc(!mgrAsc);
                            else {
                              setMgrSort(key);
                              setMgrAsc(false);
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
                  {sortedManagers.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                        Нет данных
                      </td>
                    </tr>
                  ) : (
                    sortedManagers.map((m, idx) => (
                      <tr
                        key={`${m.ID || 'mgr'}-${idx}`}
                        className="hover:bg-sky-50/50 dark:hover:bg-sky-500/[0.06] transition-colors"
                      >
                        <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-slate-50 whitespace-nowrap">
                          {m.ФИО_Менеджера}
                        </td>
                        <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {m.Отдел}
                        </td>
                        <td className="py-3.5 px-4 text-right tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {formatBYN(m.План_BYN, 0)}
                        </td>
                        <td
                          className={`py-3.5 px-4 text-right tabular-nums font-semibold whitespace-nowrap ${
                            m.Выручка_BYN < 0
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-sky-700 dark:text-sky-300'
                          }`}
                        >
                          {formatBYN(m.Выручка_BYN, 0)}
                        </td>
                        <td
                          className={`py-3.5 px-4 text-right tabular-nums font-semibold whitespace-nowrap ${
                            m.Отклонение_От_Плана_BYN >= 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {m.Отклонение_От_Плана_BYN > 0 ? '+' : ''}
                          {formatBYN(m.Отклонение_От_Плана_BYN, 0)}
                        </td>
                        <td className="py-3.5 px-4 text-right tabular-nums text-emerald-700 dark:text-emerald-300 whitespace-nowrap">
                          {formatBYN(m.Прибыль_BYN, 0)}
                        </td>
                        <td className="py-3.5 px-4 text-right tabular-nums text-slate-800 dark:text-slate-200 whitespace-nowrap">
                          {formatPercent(m['Маржинальность_%'], 1)}
                        </td>
                        <td className="py-3.5 px-4 text-right tabular-nums text-slate-800 dark:text-slate-200 whitespace-nowrap">
                          {formatNumber(m.Количество_Заказов, 0)}
                        </td>
                        <td className="py-3.5 px-4 text-right tabular-nums text-slate-800 dark:text-slate-200 whitespace-nowrap">
                          {formatBYN(m.Дебиторская_Задолженность_BYN, 0)}
                        </td>
                        <td
                          className={`py-3.5 px-4 text-right tabular-nums font-semibold whitespace-nowrap ${
                            m.Просроченная_Дебиторка_BYN > 0
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          {formatBYN(m.Просроченная_Дебиторка_BYN, 0)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </motion.div>
      )}

      {/* Subtab 2: Revenue by Counterparty */}
      {subTab === 'counterparties' && (
        <motion.div
          key="cp"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22 }}
          className="space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm text-slate-600 dark:text-slate-300">
              Итого выручка по контрагентам:{' '}
              <span className="tabular-nums font-bold text-slate-900 dark:text-white">
                {formatBYN(totalCpRev, 2)}
              </span>
            </div>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={cpSearch}
                onChange={(e) => setCpSearch(e.target.value)}
                placeholder="Поиск контрагента…"
                className="pl-9 pr-3.5 py-2 rounded-xl bg-white dark:bg-[#0D1526] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-50 placeholder:text-slate-400 focus:outline-none focus:border-sky-500 w-64"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-5 gap-4">
            <ChartCard
              className="xl:col-span-2"
              title="Контрагенты по обороту (вкл. возвраты)"
            >
              <div className="h-[380px] w-full">
                {cpChartData.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
                    Нет данных на листе «Выручка_Контрагенты»
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={cpChartData}
                      layout="vertical"
                      margin={{ top: 16, right: 20, left: 10, bottom: 24 }}
                    >
                      <defs>
                        <linearGradient id="cpPosGrad" x1="0" y1="0" x2="1" y2="0">
                          <stop offset="0%" stopColor="#0284C7" />
                          <stop offset="100%" stopColor="#38BDF8" />
                        </linearGradient>
                        <linearGradient id="cpNegGrad" x1="1" y1="0" x2="0" y2="0">
                          <stop offset="0%" stopColor="#E11D48" />
                          <stop offset="100%" stopColor="#FB7185" />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="4 4" stroke={gridStroke} horizontal={false} />
                      <XAxis
                        type="number"
                        tick={{ fill: axisTickColor, fontSize: 12 }}
                        tickFormatter={formatCompactAxisTick}
                        axisLine={{ stroke: axisLineStroke }}
                        tickLine={false}
                      />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={180}
                        tick={{ fill: axisTickColor, fontSize: 12 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <ReferenceLine x={0} stroke={axisLineStroke} />
                      <Tooltip cursor={{ fill: cursorFill }} content={<DarkChartTooltip />} />
                      <Bar
                        dataKey="Выручка"
                        radius={[0, 6, 6, 0]}
                        barSize={16}
                        animationDuration={650}
                      >
                        {cpChartData.map((entry, idx) => (
                          <Cell
                            key={idx}
                            fill={entry.Выручка < 0 ? 'url(#cpNegGrad)' : 'url(#cpPosGrad)'}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </ChartCard>

            <div className="xl:col-span-3 bi-card rounded-2xl overflow-hidden min-w-0">
              <div className="overflow-x-auto max-h-[468px] overflow-y-auto">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 z-10 bg-slate-100/95 dark:bg-[#0B1221]/95 backdrop-blur-sm">
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300">
                      <th className="py-3.5 px-4 text-left text-xs uppercase tracking-wider font-semibold">
                        ID
                      </th>
                      <th className="py-3.5 px-4 text-left text-xs uppercase tracking-wider font-semibold">
                        <button
                          type="button"
                          onClick={() => {
                            if (cpSort === 'Контрагент') setCpAsc(!cpAsc);
                            else {
                              setCpSort('Контрагент');
                              setCpAsc(true);
                            }
                          }}
                          className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                        >
                          Контрагент
                          <ArrowDownUp className="w-3.5 h-3.5" />
                        </button>
                      </th>
                      <th className="py-3.5 px-4 text-right text-xs uppercase tracking-wider font-semibold">
                        <button
                          type="button"
                          onClick={() => {
                            if (cpSort === 'Сумма_Выручки_BYN') setCpAsc(!cpAsc);
                            else {
                              setCpSort('Сумма_Выручки_BYN');
                              setCpAsc(false);
                            }
                          }}
                          className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                        >
                          Сумма выручки BYN
                          <ArrowDownUp className="w-3.5 h-3.5" />
                        </button>
                      </th>
                      <th className="py-3.5 px-4 text-right text-xs uppercase tracking-wider font-semibold">
                        Доля %
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
                    {filteredCp.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                          Нет данных
                        </td>
                      </tr>
                    ) : (
                      filteredCp.map((row, idx) => {
                        const share = totalCpRev !== 0 ? (row.Сумма_Выручки_BYN / totalCpRev) * 100 : 0;
                        return (
                          <tr
                            key={`${row.ID || 'cp'}-${idx}`}
                            className="hover:bg-sky-50/50 dark:hover:bg-sky-500/[0.06] transition-colors"
                          >
                            <td className="py-3.5 px-4 font-mono text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                              {row.ID}
                            </td>
                            <td className="py-3.5 px-4 text-slate-900 dark:text-slate-50 font-medium max-w-[260px]">
                              <div className="line-clamp-2 break-words" title={row.Контрагент}>
                                {row.Контрагент}
                              </div>
                            </td>
                            <td
                              className={`py-3.5 px-4 text-right tabular-nums font-semibold whitespace-nowrap ${
                                row.Сумма_Выручки_BYN < 0
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-slate-900 dark:text-white'
                              }`}
                            >
                              {formatBYN(row.Сумма_Выручки_BYN, 2)}
                            </td>
                            <td className="py-3.5 px-4 text-right tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                              {share.toFixed(1)}%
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
        </motion.div>
      )}

      {/* Subtab 3: Nomenclature Analysis */}
      {subTab === 'nomenclature' && (
        <motion.div
          key="nom"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22 }}
          className="space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={nomCategory}
                onChange={(e) => setNomCategory(e.target.value)}
                className="rounded-xl bg-white dark:bg-[#0D1526] border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:border-sky-500"
              >
                {nomCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat === 'Все' ? 'Все категории' : cat}
                  </option>
                ))}
              </select>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={nomSearch}
                  onChange={(e) => setNomSearch(e.target.value)}
                  placeholder="Поиск номенклатуры или ID…"
                  className="pl-9 pr-3.5 py-2 rounded-xl bg-white dark:bg-[#0D1526] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-50 placeholder:text-slate-400 focus:outline-none focus:border-sky-500 w-72"
                />
              </div>
            </div>
            <div className="text-sm text-slate-600 dark:text-slate-300 tabular-nums">
              Найдено позиций:{' '}
              <span className="text-slate-900 dark:text-white font-semibold">
                {filteredNom.length}
              </span>
            </div>
          </div>

          <div className="bi-card rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 z-10 bg-slate-100/95 dark:bg-[#0B1221]/95 backdrop-blur-sm">
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300">
                    {(
                      [
                        ['ID', 'ID', 'left'],
                        ['Категория', 'Категория', 'left'],
                        ['Номенклатура', 'Номенклатура', 'left'],
                        ['Количество', 'Кол-во', 'right'],
                        ['Выручка_Без_НДС_BYN', 'Выручка без НДС', 'right'],
                        ['Себестоимость_BYN', 'Себестоимость', 'right'],
                        ['Валовая_Прибыль_BYN', 'Валовая прибыль', 'right'],
                        ['Рентабельность_%', 'Рентаб. %', 'right'],
                      ] as const
                    ).map(([key, label, align]) => (
                      <th
                        key={key}
                        className={`py-3.5 px-4 text-xs uppercase tracking-wider font-semibold whitespace-nowrap text-${align}`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            if (nomSort === key) setNomAsc(!nomAsc);
                            else {
                              setNomSort(key);
                              setNomAsc(false);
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
                  {pagedNom.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                        Нет данных
                      </td>
                    </tr>
                  ) : (
                    pagedNom.map((row, idx) => (
                      <tr
                        key={`${row.ID || 'nom'}-${idx}`}
                        className="hover:bg-sky-50/50 dark:hover:bg-sky-500/[0.06] transition-colors"
                      >
                        <td className="py-3.5 px-4 font-mono text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                          {row.ID}
                        </td>
                        <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {row.Категория}
                        </td>
                        <td className="py-3.5 px-4 text-slate-900 dark:text-slate-50 font-medium min-w-[230px] max-w-[320px]">
                          <div className="line-clamp-2 break-words" title={row.Номенклатура}>
                            {row.Номенклатура}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-right tabular-nums text-slate-800 dark:text-slate-200 whitespace-nowrap">
                          {formatNumber(row.Количество, 0)}
                        </td>
                        <td className="py-3.5 px-4 text-right tabular-nums text-sky-700 dark:text-sky-300 font-semibold whitespace-nowrap">
                          {formatBYN(row.Выручка_Без_НДС_BYN, 2)}
                        </td>
                        <td className="py-3.5 px-4 text-right tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {formatBYN(row.Себестоимость_BYN, 2)}
                        </td>
                        <td
                          className={`py-3.5 px-4 text-right tabular-nums font-semibold whitespace-nowrap ${
                            row.Валовая_Прибыль_BYN >= 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {formatBYN(row.Валовая_Прибыль_BYN, 2)}
                        </td>
                        <td className="py-3.5 px-4 text-right tabular-nums text-slate-800 dark:text-slate-200 whitespace-nowrap">
                          {formatPercent(row['Рентабельность_%'], 1)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <PaginationBar
              totalItems={filteredNom.length}
              pageSize={nomPageSize}
              currentPage={nomPage}
              onPageChange={setNomPage}
              onPageSizeChange={(size) => {
                setNomPageSize(size);
                setNomPage(1);
              }}
            />
          </div>
        </motion.div>
      )}
    </div>
  );
}
