import { useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowDownUp,
  Building2,
  CalendarClock,
  Receipt,
  Search,
  TrendingDown,
  TrendingUp,
  Upload,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useTheme } from '../../context/ThemeContext';
import { BddsRow, PulseDataSet } from '../../types/bi';
import { ComputedSummary } from '../../utils/analytics';
import { parseBddsPlanFromExcel } from '../../utils/excelParser';
import { formatBYN, formatCompactAxisTick } from '../../utils/formatters';
import { BentoKpiCard } from '../ui/BentoKpiCard';
import { ChartCard } from '../ui/ChartCard';
import { DarkChartTooltip } from '../ui/ChartTooltip';
import { EmptySheetState } from '../ui/EmptySheetState';

interface Tab02MoneyBddsProps {
  data: PulseDataSet;
  summary: ComputedSummary;
  onOpenImport: () => void;
  onUpdateBdds: (updatedBdds: BddsRow[], sourceFileName: string) => void;
  onNotify: (type: 'success' | 'error' | 'warning' | 'info', title: string, message?: string) => void;
}

type BddsFilter = 'all' | 'planned' | 'deviated';
type BddsSortField = 'Статья_Расходов' | 'План_BYN' | 'Факт_BYN' | 'Отклонение_BYN';

export function Tab02MoneyBdds({
  data,
  summary,
  onOpenImport,
  onUpdateBdds,
  onNotify,
}: Tab02MoneyBddsProps) {
  const { isDark } = useTheme();
  const [bddsFilter, setBddsFilter] = useState<BddsFilter>('all');
  const [bddsSearch, setBddsSearch] = useState('');
  const [sortField, setSortField] = useState<BddsSortField>('Факт_BYN');
  const [sortAsc, setSortAsc] = useState(false);
  const bddsPlanInputRef = useRef<HTMLInputElement | null>(null);

  const axisTickColor = isDark ? '#CBD5E1' : '#334155';
  const gridStroke = isDark ? '#1E293B' : '#E2E8F0';
  const axisLineStroke = isDark ? '#334155' : '#CBD5E1';
  const cursorFill = isDark ? 'rgba(56, 189, 248, 0.08)' : 'rgba(14, 165, 233, 0.06)';

  const handlePlanFileUpload = async (file: File) => {
    const ext = file.name.toLowerCase();
    if (!ext.endsWith('.xlsx') && !ext.endsWith('.xls')) {
      onNotify('error', 'Неверный формат файла', 'Выберите файл Excel (.xlsx или .xls) с планом БДДС.');
      return;
    }
    try {
      const buffer = await file.arrayBuffer();
      const result = parseBddsPlanFromExcel(buffer, data.БДДС);
      onUpdateBdds(result.updatedBdds, file.name);
      onNotify(
        'success',
        `План БДДС загружен из «${file.name}»`,
        `Обновлено статей: ${result.matchedCount}${result.addedCount > 0 ? `, добавлено новых: ${result.addedCount}` : ''}. Итого план: ${formatBYN(result.totalPlan, 0)}.`
      );
    } catch (err) {
      onNotify(
        'error',
        'Ошибка чтения плана БДДС',
        err instanceof Error ? err.message : 'Не удалось прочитать план БДДС из Excel.'
      );
    }
  };

  const filteredBdds = useMemo(() => {
    const q = bddsSearch.trim().toLowerCase();
    return data.БДДС.filter((row) => {
      if (bddsFilter === 'planned' && row.План_BYN <= 0) return false;
      if (bddsFilter === 'deviated' && row.Отклонение_BYN === 0) return false;
      if (q && !row.Статья_Расходов.toLowerCase().includes(q)) return false;
      return true;
    }).sort((a: BddsRow, b: BddsRow) => {
      const valA = a[sortField];
      const valB = b[sortField];
      if (typeof valA === 'string' && typeof valB === 'string') {
        return sortAsc ? valA.localeCompare(valB) : valB.localeCompare(valA);
      }
      return sortAsc ? Number(valA) - Number(valB) : Number(valB) - Number(valA);
    });
  }, [data.БДДС, bddsFilter, bddsSearch, sortField, sortAsc]);

  const bddsChartData = useMemo(() => {
    return [...data.БДДС]
      .sort((a, b) => Math.max(b.Факт_BYN, b.План_BYN) - Math.max(a.Факт_BYN, a.План_BYN))
      .slice(0, 10)
      .map((r) => ({
        name:
          r.Статья_Расходов.length > 22
            ? `${r.Статья_Расходов.slice(0, 22)}…`
            : r.Статья_Расходов,
        fullName: r.Статья_Расходов,
        План: r.План_BYN,
        Факт: r.Факт_BYN,
        overrun: r.Отклонение_BYN > 0,
      }));
  }, [data.БДДС]);

  const calendarChartData = useMemo(() => {
    let cumulative = summary.totalCashBalance;
    return data.Календарь_ДДС.map((row) => {
      cumulative += row.Ожидаемый_Приход_BYN - row.Плановый_Расход_BYN;
      return {
        label: `${row.Дата.slice(0, 5)} (${row.День_Недели})`,
        fullName: `${row.Дата} (${row.День_Недели}) — ${row.Ключевые_События}`,
        Приход: row.Ожидаемый_Приход_BYN,
        Расход: row.Плановый_Расход_BYN,
        Накопительный_поток: Number(cumulative.toFixed(2)),
      };
    });
  }, [data.Календарь_ДДС, summary.totalCashBalance]);

  const isCalendarAllZero = useMemo(() => {
    return (
      data.Календарь_ДДС.length === 0 ||
      data.Календарь_ДДС.every(
        (r) => r.Ожидаемый_Приход_BYN === 0 && r.Плановый_Расход_BYN === 0
      )
    );
  }, [data.Календарь_ДДС]);

  const toggleSort = (field: BddsSortField) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(false);
    }
  };

  const bddsExecPct =
    summary.bddsPlanTotal > 0 ? (summary.bddsPlannedFactTotal / summary.bddsPlanTotal) * 100 : 0;

  return (
    <div className="space-y-8">
      {/* BLOCK 1: Cash & Accounts */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            Остатки денежных средств на счетах и в кассах
          </h2>
          <span className="text-sm text-slate-600 dark:text-slate-300 tabular-nums">
            Дневное изменение:{' '}
            <span
              className={
                summary.dailyCashDelta >= 0
                  ? 'text-emerald-700 dark:text-emerald-300 font-semibold'
                  : 'text-rose-600 dark:text-rose-400 font-semibold'
              }
            >
              {summary.dailyCashDelta >= 0 ? '+' : ''}
              {formatBYN(summary.dailyCashDelta, 2)}
            </span>
          </span>
        </div>

        {/* Summary Bento Strip */}
        <div className="bi-card rounded-2xl p-5">
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 items-center">
            <div className="lg:col-span-1 min-w-0">
              <div className="text-xs uppercase tracking-wider text-slate-600 dark:text-slate-300 font-semibold">
                Общий итог
              </div>
              <div
                className={`mt-1.5 text-2xl 2xl:text-3xl font-bold tabular-nums tracking-tight whitespace-nowrap ${
                  summary.totalCashBalance < 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {formatBYN(summary.totalCashBalance, 2)}
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400 mt-1 tabular-nums">
                Всего счетов и касс: {data.Деньги_и_Кассы.length}
              </div>
            </div>

            <div className="lg:col-span-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bi-tile rounded-xl p-4 min-w-0">
                <div className="text-xs text-slate-600 dark:text-slate-300 font-medium">
                  На р/счетах (bank)
                </div>
                <div className="text-lg font-bold tabular-nums text-sky-700 dark:text-sky-300 mt-1 whitespace-nowrap truncate">
                  {formatBYN(summary.bankBalance, 2)}
                </div>
              </div>
              <div className="bi-tile rounded-xl p-4 min-w-0">
                <div className="text-xs text-slate-600 dark:text-slate-300 font-medium">
                  В кассе (cash)
                </div>
                <div className="text-lg font-bold tabular-nums text-slate-900 dark:text-white mt-1 whitespace-nowrap truncate">
                  {formatBYN(summary.cashBalance, 2)}
                </div>
              </div>
              <div className="bi-tile rounded-xl p-4 min-w-0">
                <div className="text-xs text-slate-600 dark:text-slate-300 font-medium">
                  Счетов с плюсом
                </div>
                <div className="text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400 mt-1">
                  {summary.positiveAccountsCount}
                </div>
              </div>
              <div className="bi-tile rounded-xl p-4 min-w-0">
                <div className="text-xs text-slate-600 dark:text-slate-300 font-medium">
                  Счетов в минусе
                </div>
                <div
                  className={`text-lg font-bold tabular-nums mt-1 ${
                    summary.negativeAccountsCount > 0
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-slate-800 dark:text-slate-200'
                  }`}
                >
                  {summary.negativeAccountsCount}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Account Cards Grid */}
        {data.Деньги_и_Кассы.length === 0 ? (
          <EmptySheetState sheetName="Деньги_и_Кассы" onOpenImport={onOpenImport} />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {data.Деньги_и_Кассы.map((acc, idx) => {
              const isNeg = acc.Остаток_BYN < 0;
              const isCash = acc.Тип_Счета === 'cash';
              return (
                <motion.div
                  key={`${acc.ID || 'acc'}-${idx}`}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.22, delay: idx * 0.03 }}
                  className={`bi-card-interactive rounded-2xl p-4 min-w-0 ${
                    isNeg
                      ? 'border-rose-300 dark:border-rose-400/40 bg-rose-50/50 dark:bg-rose-500/10'
                      : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2.5 min-w-0">
                    <div className="min-w-0 flex-1">
                      <div
                        className="text-sm font-semibold text-slate-900 dark:text-white line-clamp-2 break-words"
                        title={acc.Наименование_Счета}
                      >
                        {acc.Наименование_Счета}
                      </div>
                      <div
                        className="text-xs text-slate-600 dark:text-slate-300 mt-1 truncate"
                        title={acc.Банк_или_Точка}
                      >
                        {acc.Банк_или_Точка}
                      </div>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium shrink-0 border ${
                        isCash
                          ? 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-400/30'
                          : 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-400/30'
                      }`}
                    >
                      {isCash ? <Wallet className="w-3.5 h-3.5" /> : <Building2 className="w-3.5 h-3.5" />}
                      {isCash ? 'Касса' : 'Банк'}
                    </span>
                  </div>

                  <div className="mt-4 flex items-baseline justify-between gap-2">
                    <div
                      className={`text-xl font-bold tabular-nums whitespace-nowrap ${
                        isNeg
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {formatBYN(acc.Остаток_BYN, 2)}
                    </div>
                    <div
                      className={`text-xs tabular-nums font-medium whitespace-nowrap ${
                        acc.Изменение_За_День_BYN > 0
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : acc.Изменение_За_День_BYN < 0
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {acc.Изменение_За_День_BYN > 0 ? '+' : ''}
                      {formatBYN(acc.Изменение_За_День_BYN, 2)} / дн
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </section>

      {/* BLOCK 2: BDDS Execution */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            Исполнение бюджета движения денежных средств (БДДС)
          </h2>
          <div className="flex flex-wrap items-center gap-2.5">
            <input
              ref={bddsPlanInputRef}
              type="file"
              accept=".xlsx,.xls"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handlePlanFileUpload(file);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => bddsPlanInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-sky-600 to-cyan-600 hover:from-sky-500 hover:to-cyan-500 text-white text-sm font-semibold transition-all active:scale-[0.98] whitespace-nowrap cursor-pointer shadow-sm shadow-sky-600/25"
            >
              <Upload className="w-4 h-4" />
              Загрузить план БДДС (.xlsx)
            </button>
            <div className="inline-flex rounded-xl bg-slate-200/80 dark:bg-[#0B1222] border border-slate-300/70 dark:border-slate-800 p-1 gap-0.5">
              {[
                { id: 'all' as BddsFilter, label: 'Все статьи' },
                { id: 'planned' as BddsFilter, label: 'С заданным планом' },
                { id: 'deviated' as BddsFilter, label: 'С отклонением' },
              ].map((opt) => {
                const active = bddsFilter === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setBddsFilter(opt.id)}
                    className={`relative px-3 py-1.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'text-sky-700 dark:text-sky-300'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="bddsFilterPill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-lg bg-white dark:bg-sky-500/20 shadow-xs border border-slate-200 dark:border-sky-400/30"
                      />
                    )}
                    <span className="relative z-10">{opt.label}</span>
                  </button>
                );
              })}
            </div>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={bddsSearch}
                onChange={(e) => setBddsSearch(e.target.value)}
                placeholder="Поиск статьи БДДС…"
                className="pl-9 pr-3.5 py-2 rounded-xl bg-white dark:bg-[#0D1526] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-50 placeholder:text-slate-400 focus:outline-none focus:border-sky-500"
              />
            </div>
          </div>
        </div>

        {/* KPI Bento Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <BentoKpiCard
            index={0}
            title="Итого План (из Excel)"
            icon={Receipt}
            tone="sky"
            value={formatBYN(summary.bddsPlanTotal, 2)}
            subtitle="Лист БДДС · колонка План_BYN"
          />
          <BentoKpiCard
            index={1}
            title="Итого Факт"
            icon={TrendingUp}
            tone={summary.bddsPlanTotal > 0 && bddsExecPct > 100 ? 'rose' : 'sky'}
            badge={
              summary.bddsPlanTotal > 0
                ? {
                    text: `${bddsExecPct.toFixed(1)}% плана`,
                    tone: bddsExecPct > 100 ? 'rose' : 'sky',
                  }
                : undefined
            }
            progressPct={summary.bddsPlanTotal > 0 ? bddsExecPct : undefined}
            progressTone={bddsExecPct > 100 ? 'rose' : 'sky'}
            value={formatBYN(summary.bddsFactTotal, 2)}
            subtitle={
              summary.bddsUnplannedCount > 0 ? (
                <span className="text-amber-700 dark:text-amber-300 font-medium">
                  В том числе вне плана: {formatBYN(summary.bddsUnplannedFactTotal, 2)}
                </span>
              ) : undefined
            }
          />
          <BentoKpiCard
            index={2}
            title="Итого Отклонение"
            icon={summary.bddsPlannedDeviationTotal > 0 ? TrendingUp : TrendingDown}
            tone={summary.bddsPlannedDeviationTotal > 0 ? 'rose' : 'emerald'}
            value={`${summary.bddsPlannedDeviationTotal > 0 ? '+' : ''}${formatBYN(summary.bddsPlannedDeviationTotal, 2)}`}
            subtitle={
              <div className="space-y-0.5">
                <div className="text-slate-600 dark:text-slate-300">
                  По статьям с планом ({summary.bddsPlannedCount} ст.)
                </div>
                <div
                  className={
                    summary.bddsPlannedDeviationTotal > 0
                      ? 'text-rose-600 dark:text-rose-400 font-medium'
                      : 'text-emerald-700 dark:text-emerald-300 font-medium'
                  }
                >
                  {summary.bddsPlannedDeviationTotal > 0
                    ? 'Перерасход по плановым статьям'
                    : 'Экономия по плановым статьям'}
                </div>
              </div>
            }
          />
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-5 gap-4">
          {/* Horizontal Plan vs Fact Chart */}
          <ChartCard
            className="xl:col-span-2"
            title="Статьи расходов: План vs Факт (BYN)"
            legend={[
              { label: 'План BYN', colorClass: 'bg-slate-400 dark:bg-slate-500' },
              { label: 'Факт (норма)', colorClass: 'bg-sky-500' },
              { label: 'Перерасход', colorClass: 'bg-rose-500' },
            ]}
          >
            <div className="h-[380px] w-full">
              {bddsChartData.length === 0 ? (
                <div className="h-full flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
                  Нет данных на листе «БДДС»
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={bddsChartData}
                    layout="vertical"
                    barGap={6}
                    margin={{ top: 16, right: 20, left: 10, bottom: 24 }}
                  >
                    <defs>
                      <linearGradient id="bddsTabSky" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="#0284C7" />
                        <stop offset="100%" stopColor="#38BDF8" />
                      </linearGradient>
                      <linearGradient id="bddsTabRose" x1="0" y1="0" x2="1" y2="0">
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
                      dataKey="План"
                      name="План BYN"
                      fill={isDark ? '#475569' : '#CBD5E1'}
                      radius={[0, 6, 6, 0]}
                      barSize={11}
                      animationDuration={650}
                    />
                    <Bar
                      dataKey="Факт"
                      name="Факт BYN"
                      radius={[0, 6, 6, 0]}
                      barSize={11}
                      animationDuration={650}
                    >
                      {bddsChartData.map((entry, idx) => (
                        <Cell
                          key={idx}
                          fill={entry.overrun ? 'url(#bddsTabRose)' : 'url(#bddsTabSky)'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </ChartCard>

          {/* Sortable Table */}
          <div className="xl:col-span-3 bi-card rounded-2xl overflow-hidden min-w-0">
            <div className="overflow-x-auto max-h-[468px] overflow-y-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 z-10 bg-slate-100/95 dark:bg-[#0B1221]/95 backdrop-blur-sm">
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300">
                    <th className="py-3.5 px-4 text-left text-xs uppercase tracking-wider font-semibold">
                      <button
                        type="button"
                        onClick={() => toggleSort('Статья_Расходов')}
                        className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                      >
                        Статья расходов
                        <ArrowDownUp className="w-3.5 h-3.5" />
                      </button>
                    </th>
                    <th className="py-3.5 px-4 text-right text-xs uppercase tracking-wider font-semibold">
                      <button
                        type="button"
                        onClick={() => toggleSort('План_BYN')}
                        className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                      >
                        План BYN
                        <ArrowDownUp className="w-3.5 h-3.5" />
                      </button>
                    </th>
                    <th className="py-3.5 px-4 text-right text-xs uppercase tracking-wider font-semibold">
                      <button
                        type="button"
                        onClick={() => toggleSort('Факт_BYN')}
                        className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                      >
                        Факт BYN
                        <ArrowDownUp className="w-3.5 h-3.5" />
                      </button>
                    </th>
                    <th className="py-3.5 px-4 text-right text-xs uppercase tracking-wider font-semibold">
                      <button
                        type="button"
                        onClick={() => toggleSort('Отклонение_BYN')}
                        className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                      >
                        Отклонение
                        <ArrowDownUp className="w-3.5 h-3.5" />
                      </button>
                    </th>
                    <th className="py-3.5 px-4 text-right text-xs uppercase tracking-wider font-semibold w-40">
                      Доля %
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
                  {filteredBdds.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                        Нет данных
                      </td>
                    </tr>
                  ) : (
                    filteredBdds.map((row, idx) => {
                      const share =
                        summary.bddsFactTotal > 0
                          ? (row.Факт_BYN / summary.bddsFactTotal) * 100
                          : 0;
                      const isOverrun = row.Отклонение_BYN > 0;
                      const isUnplanned = row.План_BYN === 0 && row.Факт_BYN > 0;
                      return (
                        <tr
                          key={`${row.ID || 'bdds'}-${idx}`}
                          className="hover:bg-sky-50/50 dark:hover:bg-sky-500/[0.06] transition-colors"
                        >
                          <td className="py-3.5 px-4 text-slate-900 dark:text-slate-50 font-medium max-w-[260px]">
                            <div className="line-clamp-2 break-words" title={row.Статья_Расходов}>
                              {row.Статья_Расходов}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-right tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {formatBYN(row.План_BYN, 2)}
                          </td>
                          <td className="py-3.5 px-4 text-right tabular-nums text-slate-900 dark:text-white font-semibold whitespace-nowrap">
                            {formatBYN(row.Факт_BYN, 2)}
                          </td>
                          <td
                            className={`py-3.5 px-4 text-right tabular-nums font-semibold whitespace-nowrap ${
                              isUnplanned
                                ? ''
                                : isOverrun
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : row.Отклонение_BYN < 0
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            {isUnplanned ? (
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700">
                                Вне плана
                              </span>
                            ) : (
                              <>
                                {row.Отклонение_BYN > 0 ? '+' : ''}
                                {formatBYN(row.Отклонение_BYN, 2)}
                              </>
                            )}
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="flex items-center justify-end gap-2.5">
                              <div className="w-16 h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                                <motion.div
                                  initial={{ width: 0 }}
                                  animate={{ width: `${Math.min(100, share)}%` }}
                                  transition={{ duration: 0.45 }}
                                  className="h-full rounded-full bg-gradient-to-r from-sky-500 to-cyan-400"
                                />
                              </div>
                              <span className="tabular-nums text-slate-800 dark:text-slate-200 w-12 text-right">
                                {share.toFixed(1)}%
                              </span>
                            </div>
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
      </section>

      {/* BLOCK 3: Payment Calendar (14 days) */}
      <section className="space-y-4">
        <div className="flex items-center gap-2.5">
          <CalendarClock className="w-5 h-5 text-sky-600 dark:text-sky-400" />
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            Платёжный календарь ДДС (14 дней)
          </h2>
        </div>

        <div className="space-y-4">
          <ChartCard
            title="График приходов, расходов и накопительного денежного потока (BYN)"
            legend={[
              { label: 'Ожидаемый приход', colorClass: 'bg-emerald-500' },
              { label: 'Плановый расход', colorClass: 'bg-rose-500' },
              { label: 'Накопительный остаток', colorClass: 'bg-sky-400' },
            ]}
          >
            <div className="h-[320px] w-full">
              {isCalendarAllZero ? (
                <div className="h-full flex flex-col items-center justify-center text-center px-4">
                  <div className="w-12 h-12 rounded-2xl bg-sky-50 dark:bg-sky-500/15 border border-sky-200 dark:border-sky-400/30 flex items-center justify-center text-sky-600 dark:text-sky-300 mb-3">
                    <CalendarClock className="w-6 h-6" />
                  </div>
                  <div className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    Плановые платежи в календаре ДДС на ближайшие 14 дней не заполнены
                  </div>
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart
                    data={calendarChartData}
                    barGap={6}
                    margin={{ top: 16, right: 20, left: 10, bottom: 24 }}
                  >
                    <defs>
                      <linearGradient id="calIn" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#34D399" />
                        <stop offset="100%" stopColor="#059669" />
                      </linearGradient>
                      <linearGradient id="calOut" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#FB7185" />
                        <stop offset="100%" stopColor="#E11D48" />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="4 4" stroke={gridStroke} vertical={false} />
                    <XAxis
                      dataKey="label"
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
                    <ReferenceLine y={0} stroke={axisLineStroke} strokeDasharray="3 3" />
                    <Tooltip cursor={{ fill: cursorFill }} content={<DarkChartTooltip />} />
                    <Bar
                      dataKey="Приход"
                      name="Ожидаемый приход"
                      fill="url(#calIn)"
                      radius={[8, 8, 0, 0]}
                      barSize={24}
                      maxBarSize={36}
                      animationDuration={650}
                    />
                    <Bar
                      dataKey="Расход"
                      name="Плановый расход"
                      fill="url(#calOut)"
                      radius={[8, 8, 0, 0]}
                      barSize={24}
                      maxBarSize={36}
                      animationDuration={650}
                    />
                    <Line
                      type="monotone"
                      dataKey="Накопительный_поток"
                      name="Накопительный остаток"
                      stroke="#38BDF8"
                      strokeWidth={2.5}
                      dot={{
                        r: 4,
                        fill: '#38BDF8',
                        strokeWidth: 2,
                        stroke: isDark ? '#0D1526' : '#FFFFFF',
                      }}
                      animationDuration={650}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              )}
            </div>
          </ChartCard>

          <div className="bi-card rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 z-10 bg-slate-100/95 dark:bg-[#0B1221]/95 backdrop-blur-sm">
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300">
                    <th className="py-3.5 px-4 text-left text-xs uppercase tracking-wider font-semibold">
                      День / Дата
                    </th>
                    <th className="py-3.5 px-4 text-right text-xs uppercase tracking-wider font-semibold">
                      Ожидаемый приход
                    </th>
                    <th className="py-3.5 px-4 text-right text-xs uppercase tracking-wider font-semibold">
                      Плановый расход
                    </th>
                    <th className="py-3.5 px-4 text-right text-xs uppercase tracking-wider font-semibold">
                      Чистый поток дня
                    </th>
                    <th className="py-3.5 px-4 text-left text-xs uppercase tracking-wider font-semibold">
                      Ключевые события
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
                  {data.Календарь_ДДС.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                        Нет данных
                      </td>
                    </tr>
                  ) : (
                    data.Календарь_ДДС.map((row, idx) => {
                      const net = row.Ожидаемый_Приход_BYN - row.Плановый_Расход_BYN;
                      return (
                        <tr
                          key={idx}
                          className="hover:bg-sky-50/50 dark:hover:bg-sky-500/[0.06] transition-colors"
                        >
                          <td className="py-3.5 px-4 tabular-nums text-slate-900 dark:text-slate-50 whitespace-nowrap">
                            <span className="text-slate-600 dark:text-slate-400 mr-2">
                              {row.День_Недели}
                            </span>
                            {row.Дата}
                          </td>
                          <td className="py-3.5 px-4 text-right tabular-nums text-emerald-700 dark:text-emerald-300 font-medium whitespace-nowrap">
                            {formatBYN(row.Ожидаемый_Приход_BYN, 2)}
                          </td>
                          <td className="py-3.5 px-4 text-right tabular-nums text-rose-600 dark:text-rose-400 font-medium whitespace-nowrap">
                            {formatBYN(row.Плановый_Расход_BYN, 2)}
                          </td>
                          <td
                            className={`py-3.5 px-4 text-right tabular-nums font-semibold whitespace-nowrap ${
                              net > 0
                                ? 'text-emerald-700 dark:text-emerald-300'
                                : net < 0
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            {net > 0 ? '+' : ''}
                            {formatBYN(net, 2)}
                          </td>
                          <td className="py-3.5 px-4 text-slate-800 dark:text-slate-200 break-words">
                            {row.Ключевые_События}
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
      </section>
    </div>
  );
}
