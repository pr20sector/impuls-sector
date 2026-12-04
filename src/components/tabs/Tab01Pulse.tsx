import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  FileSpreadsheet,
  Receipt,
  Scale,
  TrendingUp,
  Upload,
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
import { PulseDataSet, TabId, UserRole } from '../../types/bi';
import { ComputedSummary } from '../../utils/analytics';
import { formatBYN, formatCompactAxisTick, formatCompactBYN } from '../../utils/formatters';
import { BentoKpiCard } from '../ui/BentoKpiCard';
import { ChartCard } from '../ui/ChartCard';
import { DarkChartTooltip } from '../ui/ChartTooltip';
import { CountUpNumber } from '../ui/CountUpNumber';

interface Tab01PulseProps {
  data: PulseDataSet;
  summary: ComputedSummary;
  role: UserRole;
  hasLoadedFile: boolean;
  onOpenImport: () => void;
  onNavigate: (tab: TabId, subTab?: string) => void;
}

export function Tab01Pulse({
  data,
  summary,
  role,
  hasLoadedFile,
  onOpenImport,
  onNavigate,
}: Tab01PulseProps) {
  const { isDark } = useTheme();
  const [previewMode, setPreviewMode] = useState<'debtors' | 'creditors'>('debtors');

  const topBdds = useMemo(() => {
    return [...data.БДДС]
      .sort((a, b) => Math.max(b.Факт_BYN, b.План_BYN) - Math.max(a.Факт_BYN, a.План_BYN))
      .slice(0, 8)
      .map((row) => ({
        name:
          row.Статья_Расходов.length > 22
            ? `${row.Статья_Расходов.slice(0, 22)}…`
            : row.Статья_Расходов,
        fullName: row.Статья_Расходов,
        План: row.План_BYN,
        Факт: row.Факт_BYN,
        overrun: row.Отклонение_BYN > 0,
      }));
  }, [data.БДДС]);

  const workingBalanceChart = useMemo(
    () => [
      { name: 'Запасы', value: summary.inventoryBalance, fill: 'url(#pulseGradSky)' },
      { name: 'Нам должны', value: summary.theyOwe, fill: 'url(#pulseGradEmerald)' },
      { name: 'Мы должны', value: summary.weOwe, fill: 'url(#pulseGradRose)' },
      { name: 'Заморожено', value: summary.frozenTotalSum, fill: 'url(#pulseGradAmber)' },
    ],
    [summary]
  );

  const criticalDeficitPreview = useMemo(() => {
    return [...data.Дефицит_Товаров]
      .sort((a, b) => b.Упущенная_Выгода_Нед_BYN - a.Упущенная_Выгода_Нед_BYN)
      .slice(0, 5);
  }, [data.Дефицит_Товаров]);

  const overdueDebtorsPreview = useMemo(() => {
    return [...data.Дебиторы]
      .filter((d) => d.В_том_числе_Просрочено_BYN > 0 || d.Срок_Просрочки_Дней > 0)
      .sort((a, b) => b.В_том_числе_Просрочено_BYN - a.В_том_числе_Просрочено_BYN)
      .slice(0, 5);
  }, [data.Дебиторы]);

  const overdueCreditorsPreview = useMemo(() => {
    return [...data.Кредиторы]
      .sort(
        (a, b) =>
          b.Просрочено_Нами_BYN - a.Просрочено_Нами_BYN ||
          b.Сумма_к_Оплате_BYN - a.Сумма_к_Оплате_BYN
      )
      .slice(0, 5);
  }, [data.Кредиторы]);

  const bddsExecPct =
    summary.bddsPlanTotal > 0
      ? (summary.bddsPlannedFactTotal / summary.bddsPlanTotal) * 100
      : 0;

  const roleNote =
    role === 'cfo'
      ? 'Фокус роли «Финдиректор»: контроль кассового сальдо, исполнения плана БДДС и платёжного баланса ДЗ/КЗ.'
      : role === 'sales_head'
        ? 'Фокус роли «РОП»: выручка по контрагентам, упущенная выгода по дефициту и просроченная ДЗ.'
        : 'Фокус роли «Собственник»: агрегированный пульс ликвидности, оборотного капитала, расходов и рисков.';

  const axisTickColor = isDark ? '#CBD5E1' : '#334155';
  const gridStroke = isDark ? '#1E293B' : '#E2E8F0';
  const axisLineStroke = isDark ? '#334155' : '#CBD5E1';
  const cursorFill = isDark ? 'rgba(56, 189, 248, 0.08)' : 'rgba(14, 165, 233, 0.06)';

  const hasWorkingBalanceData =
    summary.inventoryBalance !== 0 ||
    summary.theyOwe !== 0 ||
    summary.weOwe !== 0 ||
    summary.frozenTotalSum !== 0;

  return (
    <div className="space-y-6">
      {!hasLoadedFile && (
        <div className="bi-card rounded-2xl border-dashed border-sky-300 dark:border-sky-500/40 p-5 flex flex-wrap items-center justify-between gap-4 bg-sky-50/60 dark:bg-sky-500/[0.06]">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-sky-100 dark:bg-sky-500/15 border border-sky-200 dark:border-sky-400/30 flex items-center justify-center text-sky-600 dark:text-sky-300 shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-base font-semibold text-slate-900 dark:text-white">
                Файл выгрузки 1С не загружен — таблицы и показатели пусты
              </div>
              <div className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">
                Выберите файл выгрузки 1С (.pbs) или укажите папку на ПК, чтобы заполнить таблицы, план-факт БДДС и графики.
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenImport}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-sky-600 to-cyan-600 hover:from-sky-500 hover:to-cyan-500 text-white font-semibold text-sm transition-all active:scale-[0.98] shadow-sm shadow-sky-600/25 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Upload className="w-4 h-4" />
            Загрузить файл (.pbs)
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Оперативный пульс компании
        </h2>
        <span className="text-sm text-slate-600 dark:text-slate-300">{roleNote}</span>
      </div>

      {/* 4 Bento KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <BentoKpiCard
          index={0}
          title="Деньги и счета"
          icon={Wallet}
          tone={summary.totalCashBalance < 0 ? 'rose' : 'emerald'}
          highlighted={role === 'cfo'}
          valueTitle={formatBYN(summary.totalCashBalance, 2)}
          value={
            <CountUpNumber
              value={summary.totalCashBalance}
              formatter={(v) => formatBYN(v, 0)}
            />
          }
          details={[
            {
              label: 'Положительные счета',
              value: formatBYN(summary.positiveAccountsSum, 0),
              tone: 'emerald',
            },
            {
              label: 'Овердрафты / минусы',
              value: formatBYN(summary.negativeAccountsSum, 0),
              tone: summary.negativeAccountsSum < 0 ? 'rose' : 'slate',
            },
            {
              label: 'Касса',
              value: formatBYN(summary.cashBalance, 0),
              tone: 'slate',
            },
          ]}
        />

        <BentoKpiCard
          index={1}
          title="Сводный баланс (запасы)"
          icon={Scale}
          tone="sky"
          valueTitle={formatBYN(summary.inventoryBalance, 2)}
          value={
            <CountUpNumber
              value={summary.inventoryBalance}
              formatter={(v) => formatBYN(v, 0)}
            />
          }
          details={[
            {
              label: 'Нам должны (ДЗ)',
              value: formatBYN(summary.theyOwe, 0),
              tone: 'emerald',
            },
            {
              label: 'Мы должны (КЗ)',
              value: formatBYN(summary.weOwe, 0),
              tone: 'rose',
            },
            {
              label: 'Чистое сальдо (ДЗ+Зап−КЗ)',
              value: formatBYN(summary.netWorkingBalance, 0),
              tone: summary.netWorkingBalance >= 0 ? 'sky' : 'rose',
            },
          ]}
        />

        <BentoKpiCard
          index={2}
          title="Расходы БДДС (факт)"
          icon={Receipt}
          tone={summary.bddsPlanTotal > 0 && bddsExecPct > 100 ? 'rose' : 'sky'}
          highlighted={role === 'cfo'}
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
          valueTitle={formatBYN(summary.bddsFactTotal, 2)}
          value={
            <CountUpNumber
              value={summary.bddsFactTotal}
              formatter={(v) => formatBYN(v, 0)}
            />
          }
          subtitle={
            summary.bddsUnplannedCount > 0 ? (
              <span className="text-amber-700 dark:text-amber-300 font-medium">
                В том числе вне плана: {formatBYN(summary.bddsUnplannedFactTotal, 2)}
              </span>
            ) : undefined
          }
          details={[
            {
              label: 'План БДДС (из Excel)',
              value: formatBYN(summary.bddsPlanTotal, 0),
              tone: 'slate',
            },
            {
              label: 'Отклонение (по плану)',
              value: `${summary.bddsPlannedDeviationTotal > 0 ? '+' : ''}${formatBYN(summary.bddsPlannedDeviationTotal, 0)}`,
              tone: summary.bddsPlannedDeviationTotal > 0 ? 'rose' : 'emerald',
            },
            {
              label: 'Статьи с планом / всего',
              value: `${summary.bddsPlannedCount} / ${data.БДДС.length}`,
              tone: 'slate',
            },
          ]}
        />

        <BentoKpiCard
          index={3}
          title="Выручка и складские риски"
          icon={TrendingUp}
          tone={summary.deficitCount > 0 ? 'amber' : 'emerald'}
          highlighted={role === 'sales_head'}
          valueTitle={formatBYN(summary.totalCounterpartyRevenue, 2)}
          value={
            <CountUpNumber
              value={summary.totalCounterpartyRevenue}
              formatter={(v) => formatBYN(v, 0)}
            />
          }
          details={[
            {
              label: 'Дефицит (упущ./нед)',
              value: `${summary.deficitCount} поз. / ${formatCompactBYN(summary.deficitLostProfitWeek)}`,
              tone: 'amber',
            },
            {
              label: 'Заморожено в неликвидах',
              value: formatBYN(summary.frozenTotalSum, 0),
              tone: 'amber',
            },
            {
              label: 'Позиций без движения',
              value: String(summary.frozenCount),
              tone: 'slate',
            },
          ]}
        />
      </div>

      {/* Middle Row: 2 Upgraded Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard
          title="Статьи расходов БДДС: План vs Факт (BYN)"
          delay={0.12}
          actionLabel="Подробнее"
          onAction={() => onNavigate('money')}
          legend={[
            { label: 'План (Excel)', colorClass: 'bg-slate-400 dark:bg-slate-500' },
            { label: 'Факт (норма)', colorClass: 'bg-sky-500' },
            { label: 'Перерасход', colorClass: 'bg-rose-500' },
          ]}
        >
          <div className="h-[320px] w-full">
            {topBdds.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-600 dark:text-slate-400">
                Нет данных на листе «БДДС»
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={topBdds}
                  layout="vertical"
                  barGap={6}
                  margin={{ top: 16, right: 20, left: 10, bottom: 24 }}
                >
                  <defs>
                    <linearGradient id="bddsPulseSky" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#0284C7" />
                      <stop offset="100%" stopColor="#38BDF8" />
                    </linearGradient>
                    <linearGradient id="bddsPulseRose" x1="0" y1="0" x2="1" y2="0">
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
                    name="План (Excel)"
                    fill={isDark ? '#475569' : '#CBD5E1'}
                    radius={[0, 6, 6, 0]}
                    barSize={12}
                    animationDuration={650}
                  />
                  <Bar
                    dataKey="Факт"
                    name="Факт BYN"
                    radius={[0, 6, 6, 0]}
                    barSize={12}
                    animationDuration={650}
                  >
                    {topBdds.map((entry, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={entry.overrun ? 'url(#bddsPulseRose)' : 'url(#bddsPulseSky)'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </ChartCard>

        <ChartCard
          title="Структура оборотного баланса (BYN)"
          delay={0.16}
          actionLabel="Открыть баланс ДЗ/КЗ"
          onAction={() => onNavigate('debts')}
        >
          <div className="h-[320px] w-full">
            {!hasWorkingBalanceData ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-600 dark:text-slate-400">
                Нет данных по оборотному балансу
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={workingBalanceChart}
                  margin={{ top: 16, right: 20, left: 10, bottom: 24 }}
                >
                  <defs>
                    <linearGradient id="pulseGradSky" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#38BDF8" />
                      <stop offset="100%" stopColor="#0284C7" />
                    </linearGradient>
                    <linearGradient id="pulseGradEmerald" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#34D399" />
                      <stop offset="100%" stopColor="#059669" />
                    </linearGradient>
                    <linearGradient id="pulseGradRose" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#FB7185" />
                      <stop offset="100%" stopColor="#E11D48" />
                    </linearGradient>
                    <linearGradient id="pulseGradAmber" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#FBBF24" />
                      <stop offset="100%" stopColor="#D97706" />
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
                    dataKey="value"
                    name="Сумма BYN"
                    radius={[8, 8, 0, 0]}
                    barSize={48}
                    maxBarSize={48}
                    animationDuration={650}
                  >
                    {workingBalanceChart.map((entry, idx) => (
                      <Cell key={idx} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </ChartCard>
      </div>

      {/* Bottom Row: 2 Compact Preview Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Critical Deficit */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.26, delay: 0.2 }}
          className="bi-card rounded-2xl overflow-hidden flex flex-col min-w-0"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-[#090F1D]">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <h3 className="text-xs uppercase tracking-wider text-slate-700 dark:text-slate-300 font-semibold">
                Критический дефицит товаров
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('warehouse', 'deficit')}
              className="text-sm text-sky-700 dark:text-sky-300 hover:text-sky-600 dark:hover:text-sky-200 font-medium inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              Открыть раздел
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
          <div className="overflow-x-auto flex-1">
            <table className="w-full text-sm">
              <thead className="sticky top-0 z-10 bg-slate-100/95 dark:bg-[#0B1221]/95 backdrop-blur-sm">
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 text-left">
                  <th className="py-3.5 px-4 text-xs uppercase tracking-wider font-semibold">Товар</th>
                  <th className="py-3.5 px-4 text-xs uppercase tracking-wider font-semibold text-right">
                    Остаток
                  </th>
                  <th className="py-3.5 px-4 text-xs uppercase tracking-wider font-semibold text-right">
                    Хватит
                  </th>
                  <th className="py-3.5 px-4 text-xs uppercase tracking-wider font-semibold text-right">
                    Упущено / нед
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
                {criticalDeficitPreview.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-slate-600 dark:text-slate-400">
                      Нет позиций в дефиците
                    </td>
                  </tr>
                ) : (
                  criticalDeficitPreview.map((item, idx) => (
                    <tr
                      key={`${item.ID || 'def'}-${idx}`}
                      className="hover:bg-sky-50/50 dark:hover:bg-sky-500/[0.06] transition-colors"
                    >
                      <td className="py-3.5 px-4 max-w-[260px]">
                        <div
                          className="font-medium text-slate-900 dark:text-slate-50 line-clamp-2 break-words"
                          title={item.Наименование}
                        >
                          {item.Наименование}
                        </div>
                        {item.Артикул && (
                          <div className="text-xs font-mono text-slate-600 dark:text-slate-400 mt-0.5">
                            {item.Артикул}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right tabular-nums whitespace-nowrap">
                        <span
                          className={
                            item.Текущий_Остаток <= 0
                              ? 'text-rose-600 dark:text-rose-400 font-semibold'
                              : 'text-slate-800 dark:text-slate-100'
                          }
                        >
                          {item.Текущий_Остаток} {item.Ед_Изм}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right tabular-nums whitespace-nowrap">
                        <span
                          className={
                            item.Хватит_На_Дней <= 0
                              ? 'text-rose-600 dark:text-rose-400 font-semibold'
                              : 'text-amber-600 dark:text-amber-300 font-medium'
                          }
                        >
                          {item.Хватит_На_Дней} дн.
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right tabular-nums text-amber-700 dark:text-amber-300 font-semibold whitespace-nowrap">
                        {formatBYN(item.Упущенная_Выгода_Нед_BYN, 0)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </motion.div>

        {/* Overdue Debtors / Creditors */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.26, delay: 0.24 }}
          className="bi-card rounded-2xl overflow-hidden flex flex-col min-w-0"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-[#090F1D]">
            <div className="flex flex-wrap items-center gap-3 min-w-0">
              <h3 className="text-xs uppercase tracking-wider text-slate-700 dark:text-slate-300 font-semibold">
                Просроченная задолженность
              </h3>
              <div className="inline-flex rounded-xl bg-slate-200/80 dark:bg-[#0B1222] border border-slate-300/70 dark:border-slate-800 p-1 gap-0.5">
                {(
                  [
                    ['debtors', 'Дебиторы (ДЗ)'],
                    ['creditors', 'Кредиторы (КЗ)'],
                  ] as const
                ).map(([mode, label]) => {
                  const active = previewMode === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setPreviewMode(mode)}
                      className={`relative px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'text-sky-700 dark:text-sky-300'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="pulseDebtsModeBg"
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
            <button
              type="button"
              onClick={() => onNavigate('debts')}
              className="text-sm text-sky-700 dark:text-sky-300 hover:text-sky-600 dark:hover:text-sky-200 font-medium inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              Открыть раздел
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
          <div className="overflow-x-auto flex-1">
            {previewMode === 'debtors' ? (
              <table className="w-full text-sm">
                <thead className="sticky top-0 z-10 bg-slate-100/95 dark:bg-[#0B1221]/95 backdrop-blur-sm">
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 text-left">
                    <th className="py-3.5 px-4 text-xs uppercase tracking-wider font-semibold">
                      Контрагент
                    </th>
                    <th className="py-3.5 px-4 text-xs uppercase tracking-wider font-semibold text-right">
                      Дней
                    </th>
                    <th className="py-3.5 px-4 text-xs uppercase tracking-wider font-semibold text-right">
                      Просрочено BYN
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
                  {overdueDebtorsPreview.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="py-8 text-center text-slate-600 dark:text-slate-400">
                        Просроченных дебиторов нет
                      </td>
                    </tr>
                  ) : (
                    overdueDebtorsPreview.map((d, idx) => (
                      <tr
                        key={`${d.ID || 'deb'}-${idx}`}
                        className="hover:bg-sky-50/50 dark:hover:bg-sky-500/[0.06] transition-colors"
                      >
                        <td className="py-3.5 px-4 max-w-[260px]">
                          <div
                            className="font-medium text-slate-900 dark:text-slate-50 line-clamp-2 break-words"
                            title={d.Контрагент_Должник}
                          >
                            {d.Контрагент_Должник}
                          </div>
                          {d.Ответственный_Менеджер && (
                            <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                              {d.Ответственный_Менеджер}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right tabular-nums text-rose-600 dark:text-rose-400 font-semibold whitespace-nowrap">
                          {d.Срок_Просрочки_Дней} дн.
                        </td>
                        <td className="py-3.5 px-4 text-right tabular-nums text-rose-600 dark:text-rose-400 font-semibold whitespace-nowrap">
                          {formatBYN(d.В_том_числе_Просрочено_BYN, 0)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            ) : (
              <table className="w-full text-sm">
                <thead className="sticky top-0 z-10 bg-slate-100/95 dark:bg-[#0B1221]/95 backdrop-blur-sm">
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 text-left">
                    <th className="py-3.5 px-4 text-xs uppercase tracking-wider font-semibold">
                      Поставщик
                    </th>
                    <th className="py-3.5 px-4 text-xs uppercase tracking-wider font-semibold text-right">
                      Срок оплаты
                    </th>
                    <th className="py-3.5 px-4 text-xs uppercase tracking-wider font-semibold text-right">
                      Просрочено нами
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
                  {overdueCreditorsPreview.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="py-8 text-center text-slate-600 dark:text-slate-400">
                        Кредиторской задолженности нет
                      </td>
                    </tr>
                  ) : (
                    overdueCreditorsPreview.map((c, idx) => (
                      <tr
                        key={`${c.ID || 'crd'}-${idx}`}
                        className="hover:bg-sky-50/50 dark:hover:bg-sky-500/[0.06] transition-colors"
                      >
                        <td className="py-3.5 px-4 font-medium text-slate-900 dark:text-slate-50 max-w-[260px]">
                          <div className="line-clamp-2 break-words" title={c.Поставщик_Кредитор}>
                            {c.Поставщик_Кредитор}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-right tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {c.Срок_Оплаты}
                        </td>
                        <td
                          className={`py-3.5 px-4 text-right tabular-nums font-semibold whitespace-nowrap ${
                            c.Просрочено_Нами_BYN > 0
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {formatBYN(c.Просрочено_Нами_BYN, 0)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}
          </div>
        </motion.div>
      </div>
    </div>
  );
}
