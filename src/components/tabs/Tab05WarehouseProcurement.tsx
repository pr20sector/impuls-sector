import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  Archive,
  ArrowDownUp,
  Clock,
  Download,
  Package,
  Search,
  ShoppingBag,
  Snowflake,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useTheme } from '../../context/ThemeContext';
import {
  DeficitRow,
  FrozenMoneyRow,
  PulseDataSet,
  PurchaseRecRow,
} from '../../types/bi';
import { ComputedSummary } from '../../utils/analytics';
import { exportFrozenMoneyXlsx, exportPurchaseRecommendationsXlsx } from '../../utils/excelParser';
import { formatBYN, formatCompactAxisTick, formatNumber } from '../../utils/formatters';
import { BentoKpiCard } from '../ui/BentoKpiCard';
import { ChartCard } from '../ui/ChartCard';
import { DarkChartTooltip } from '../ui/ChartTooltip';
import { PaginationBar } from '../ui/PaginationBar';

type WarehouseSubTab = 'deficit' | 'recommendations' | 'frozen';
type IdleFilter = 'all' | '60' | '90' | '180' | '365';

interface Tab05WarehouseProcurementProps {
  data: PulseDataSet;
  summary: ComputedSummary;
  initialSubTab?: string;
  onSubTabChange?: (subTab: WarehouseSubTab) => void;
  onNotify: (type: 'success' | 'error' | 'warning' | 'info', title: string, message?: string) => void;
}

export function Tab05WarehouseProcurement({
  data,
  summary,
  initialSubTab,
  onSubTabChange,
  onNotify,
}: Tab05WarehouseProcurementProps) {
  const { isDark } = useTheme();
  const [subTab, setSubTab] = useState<WarehouseSubTab>('deficit');

  // Deficit sort
  const [defSort, setDefSort] = useState<keyof DeficitRow>('Упущенная_Выгода_Нед_BYN');
  const [defAsc, setDefAsc] = useState(false);

  // Recommendations filter/sort
  const [recSupplier, setRecSupplier] = useState('Все');
  const [recSort, setRecSort] = useState<keyof PurchaseRecRow>('Сумма_К_Заказу_BYN');
  const [recAsc, setRecAsc] = useState(false);

  // Frozen money filters & pagination
  const [frzSearch, setFrzSearch] = useState('');
  const [frzCategory, setFrzCategory] = useState('Все');
  const [frzIdle, setFrzIdle] = useState<IdleFilter>('all');
  const [frzLocation, setFrzLocation] = useState('Все');
  const [frzSort, setFrzSort] = useState<keyof FrozenMoneyRow>('Заморожено_В_Закупке_BYN');
  const [frzAsc, setFrzAsc] = useState(false);
  const [frzPage, setFrzPage] = useState(1);
  const [frzPageSize, setFrzPageSize] = useState(50);

  const axisTickColor = isDark ? '#CBD5E1' : '#334155';
  const gridStroke = isDark ? '#1E293B' : '#E2E8F0';
  const axisLineStroke = isDark ? '#334155' : '#CBD5E1';
  const cursorFill = isDark ? 'rgba(56, 189, 248, 0.08)' : 'rgba(14, 165, 233, 0.06)';

  useEffect(() => {
    if (
      initialSubTab === 'deficit' ||
      initialSubTab === 'recommendations' ||
      initialSubTab === 'frozen'
    ) {
      setSubTab(initialSubTab);
    }
  }, [initialSubTab]);

  const handleSubTabChange = (next: WarehouseSubTab) => {
    setSubTab(next);
    onSubTabChange?.(next);
  };

  // Warehouse summary
  const whTotals = useMemo(() => {
    const cost = data.Склады_и_Остатки.reduce((a, w) => a + w.Себестоимость_Запасов_BYN, 0);
    const retail = data.Склады_и_Остатки.reduce((a, w) => a + w.Розничная_Стоимость_BYN, 0);
    const sku = data.Склады_и_Остатки.reduce((a, w) => a + w.Количество_SKU, 0);
    const avgTurn =
      data.Склады_и_Остатки.length > 0
        ? Math.round(
            data.Склады_и_Остатки.reduce((a, w) => a + w.Оборачиваемость_Дней, 0) /
              data.Склады_и_Остатки.length
          )
        : 0;
    const markupPct = cost > 0 ? ((retail - cost) / cost) * 100 : 0;
    return { cost, retail, sku, avgTurn, markupPct };
  }, [data.Склады_и_Остатки]);

  // Deficit
  const sortedDeficit = useMemo(() => {
    return [...data.Дефицит_Товаров].sort((a, b) => {
      const va = a[defSort];
      const vb = b[defSort];
      if (typeof va === 'string' && typeof vb === 'string') {
        return defAsc ? va.localeCompare(vb) : vb.localeCompare(va);
      }
      return defAsc ? Number(va) - Number(vb) : Number(vb) - Number(va);
    });
  }, [data.Дефицит_Товаров, defSort, defAsc]);

  // Recommendations
  const recSuppliers = useMemo(() => {
    const set = new Set<string>();
    data.Рекомендации_К_Закупке.forEach((r) => {
      if (r.Поставщик) set.add(r.Поставщик);
    });
    return ['Все', ...Array.from(set).sort()];
  }, [data.Рекомендации_К_Закупке]);

  const filteredRecs = useMemo(() => {
    return data.Рекомендации_К_Закупке.filter(
      (r) => recSupplier === 'Все' || r.Поставщик === recSupplier
    ).sort((a, b) => {
      const va = a[recSort];
      const vb = b[recSort];
      if (typeof va === 'number' && typeof vb === 'number') {
        return recAsc ? va - vb : vb - va;
      }
      return recAsc
        ? String(va).localeCompare(String(vb))
        : String(vb).localeCompare(String(va));
    });
  }, [data.Рекомендации_К_Закупке, recSupplier, recSort, recAsc]);

  const supplierChartData = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of data.Рекомендации_К_Закупке) {
      const key = r.Поставщик || '—';
      map.set(key, (map.get(key) ?? 0) + r.Сумма_К_Заказу_BYN);
    }
    return Array.from(map.entries())
      .map(([name, sum]) => ({
        name: name.length > 22 ? `${name.slice(0, 22)}…` : name,
        fullName: name,
        Сумма: Number(sum.toFixed(2)),
      }))
      .sort((a, b) => b.Сумма - a.Сумма);
  }, [data.Рекомендации_К_Закупке]);

  // Frozen money
  const frzCategories = useMemo(() => {
    const set = new Set<string>();
    data.Замороженные_Деньги.forEach((r) => {
      if (r.Категория) set.add(r.Категория);
    });
    return ['Все', ...Array.from(set).sort()];
  }, [data.Замороженные_Деньги]);

  const frzLocations = useMemo(() => {
    const set = new Set<string>();
    data.Замороженные_Деньги.forEach((r) => {
      if (r.Локация) set.add(r.Локация);
    });
    return ['Все', ...Array.from(set).sort()];
  }, [data.Замороженные_Деньги]);

  const filteredFrozen = useMemo(() => {
    const q = frzSearch.trim().toLowerCase();
    const minDays = frzIdle === 'all' ? 0 : Number(frzIdle);
    return data.Замороженные_Деньги.filter((r) => {
      if (frzCategory !== 'Все' && r.Категория !== frzCategory) return false;
      if (frzLocation !== 'Все' && r.Локация !== frzLocation) return false;
      if (r.Дней_Без_Движения < minDays) return false;
      if (
        q &&
        !r.Артикул.toLowerCase().includes(q) &&
        !r.Наименование.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    }).sort((a, b) => {
      const va = a[frzSort];
      const vb = b[frzSort];
      if (typeof va === 'string' && typeof vb === 'string') {
        return frzAsc ? va.localeCompare(vb) : vb.localeCompare(va);
      }
      return frzAsc ? Number(va) - Number(vb) : Number(vb) - Number(va);
    });
  }, [data.Замороженные_Деньги, frzSearch, frzCategory, frzIdle, frzLocation, frzSort, frzAsc]);

  const pagedFrozen = useMemo(() => {
    const start = (frzPage - 1) * frzPageSize;
    return filteredFrozen.slice(start, start + frzPageSize);
  }, [filteredFrozen, frzPage, frzPageSize]);

  useEffect(() => {
    setFrzPage(1);
  }, [frzSearch, frzCategory, frzIdle, frzLocation, frzPageSize]);

  const frozenCatsChart = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of data.Замороженные_Деньги) {
      map.set(r.Категория, (map.get(r.Категория) ?? 0) + r.Заморожено_В_Закупке_BYN);
    }
    return Array.from(map.entries())
      .map(([name, sum]) => ({
        name: name.length > 22 ? `${name.slice(0, 22)}…` : name,
        fullName: name,
        Сумма: Number(sum.toFixed(2)),
      }))
      .sort((a, b) => b.Сумма - a.Сумма)
      .slice(0, 10);
  }, [data.Замороженные_Деньги]);

  const frozenMedianDays = useMemo(() => {
    if (data.Замороженные_Деньги.length === 0) return 0;
    const sorted = [...data.Замороженные_Деньги]
      .map((r) => r.Дней_Без_Движения)
      .sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 !== 0
      ? sorted[mid]
      : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
  }, [data.Замороженные_Деньги]);

  return (
    <div className="space-y-6">
      {/* Top Bento KPIs from Склады_и_Остатки */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <BentoKpiCard
          index={0}
          title="Себестоимость запасов"
          icon={Package}
          tone="sky"
          value={formatBYN(whTotals.cost, 0)}
          subtitle={`Складов: ${data.Склады_и_Остатки.length} · Позиций: ${formatNumber(whTotals.sku, 0)}`}
        />
        <BentoKpiCard
          index={1}
          title="Розничная стоимость"
          icon={TrendingUp}
          tone="emerald"
          value={formatBYN(whTotals.retail, 0)}
          subtitle={
            <span className="text-emerald-700 dark:text-emerald-300 font-medium">
              Расчётная наценка: +{whTotals.markupPct.toFixed(1)}% (×
              {whTotals.cost > 0 ? (whTotals.retail / whTotals.cost).toFixed(2) : '0.00'})
            </span>
          }
        />
        <BentoKpiCard
          index={2}
          title="Средняя оборачиваемость"
          icon={Clock}
          tone="slate"
          value={`${whTotals.avgTurn} дн.`}
          subtitle={`Упущено на дефиците: ${formatBYN(summary.deficitLostProfitWeek, 0)}/нед`}
        />
        <BentoKpiCard
          index={3}
          title="Заморожено в неликвидах"
          icon={Snowflake}
          tone="amber"
          value={formatBYN(summary.frozenTotalSum, 0)}
          subtitle={`${summary.frozenCount} позиций · ср. простой ${summary.frozenAvgDays} дн.`}
        />
      </div>

      {/* Subtabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap rounded-xl bg-slate-200/80 dark:bg-[#0B1222] border border-slate-300/70 dark:border-slate-800 p-1 gap-1">
          {[
            {
              id: 'deficit' as WarehouseSubTab,
              label: 'Дефицит товаров',
              count: data.Дефицит_Товаров.length,
              badgeClass:
                'bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-400/30',
            },
            {
              id: 'recommendations' as WarehouseSubTab,
              label: 'Рекомендации к закупке',
              count: data.Рекомендации_К_Закупке.length,
              badgeClass:
                'bg-sky-50 text-sky-800 border border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-400/30',
            },
            {
              id: 'frozen' as WarehouseSubTab,
              label: 'Замороженные деньги',
              count: data.Замороженные_Деньги.length,
              badgeClass:
                'bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-400/30',
            },
          ].map((tab) => {
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSubTabChange(tab.id)}
                className={`relative px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer flex items-center gap-2 ${
                  active
                    ? 'text-sky-700 dark:text-sky-300'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="whSubTabBg"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-lg bg-white dark:bg-sky-500/20 shadow-xs border border-slate-200 dark:border-sky-400/30"
                  />
                )}
                <span className="relative z-10 flex items-center gap-2">
                  {tab.label}
                  <span className={`px-2 py-0.5 rounded-md tabular-nums text-xs font-semibold ${tab.badgeClass}`}>
                    {tab.count}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Subtab 1: Deficit */}
      {subTab === 'deficit' && (
        <motion.div
          key="wh-deficit"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22 }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <BentoKpiCard
              index={0}
              title="Позиций в дефиците"
              icon={AlertTriangle}
              tone="amber"
              value={formatNumber(summary.deficitCount, 0)}
            />
            <BentoKpiCard
              index={1}
              title="Упущенная выгода / нед"
              icon={TrendingUp}
              tone="rose"
              value={formatBYN(summary.deficitLostProfitWeek, 2)}
            />
            <BentoKpiCard
              index={2}
              title="Нужно на закупку"
              icon={ShoppingBag}
              tone="sky"
              value={formatBYN(summary.deficitOrderSum, 2)}
            />
          </div>

          <div className="bi-card rounded-2xl overflow-hidden min-w-0">
            <div className="overflow-x-auto w-full">
              <table className="w-full text-sm">
                <thead className="sticky top-0 z-10 bg-slate-100/95 dark:bg-[#0B1221]/95 backdrop-blur-sm">
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300">
                    {(
                      [
                        ['Наименование', 'Наименование', 'left'],
                        ['Категория', 'Категория', 'left'],
                        ['Текущий_Остаток', 'Остаток', 'right'],
                        ['Продажи_в_День', 'Прод./день', 'right'],
                        ['Хватит_На_Дней', 'Хватит дн.', 'right'],
                        ['Упущенная_Выгода_Нед_BYN', 'Упущ. выг./нед', 'right'],
                        ['Рекомендован_Заказ_Шт', 'Заказ шт', 'right'],
                        ['Рекомендован_Заказ_BYN', 'Заказ BYN', 'right'],
                      ] as const
                    ).map(([key, label, align]) => (
                      <th
                        key={key}
                        className={`py-2.5 px-2.5 text-[11px] uppercase tracking-wide font-semibold whitespace-nowrap ${
                          align === 'right' ? 'text-right' : 'text-left'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            if (defSort === key) setDefAsc(!defAsc);
                            else {
                              setDefSort(key);
                              setDefAsc(false);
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
                  {sortedDeficit.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                        Нет данных
                      </td>
                    </tr>
                  ) : (
                    sortedDeficit.map((row, idx) => (
                      <tr
                        key={`${row.ID || 'def'}-${idx}`}
                        className="hover:bg-sky-50/50 dark:hover:bg-sky-500/[0.06] transition-colors"
                      >
                        <td className="py-2.5 px-2.5 text-slate-900 dark:text-slate-50 font-medium max-w-[210px]">
                          <div className="line-clamp-2 break-words" title={row.Наименование}>
                            {row.Наименование}
                          </div>
                          {row.Артикул && (
                            <div
                              className="text-xs font-mono text-slate-600 dark:text-slate-400 mt-0.5 line-clamp-2 break-all"
                              title={row.Артикул}
                            >
                              {row.Артикул}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-2.5 text-slate-700 dark:text-slate-300 max-w-[130px]">
                          <div className="truncate max-w-[110px]" title={row.Категория}>
                            {row.Категория}
                          </div>
                        </td>
                        <td className="py-2.5 px-2.5 text-right tabular-nums whitespace-nowrap">
                          {row.Текущий_Остаток === 0 ? (
                            <span className="px-2 py-0.5 rounded-md bg-rose-50 text-rose-800 border border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-400/30 font-semibold text-xs whitespace-nowrap">
                              0{row.Ед_Изм ? ` ${row.Ед_Изм}` : ''}
                            </span>
                          ) : (
                            <span className="text-slate-800 dark:text-slate-200">
                              {formatNumber(row.Текущий_Остаток, 0)}
                              {row.Ед_Изм ? ` ${row.Ед_Изм}` : ''}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-2.5 text-right tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {formatNumber(row.Продажи_в_День, 2)}
                        </td>
                        <td className="py-2.5 px-2.5 text-right tabular-nums whitespace-nowrap">
                          {row.Хватит_На_Дней === 0 ? (
                            <span className="px-2 py-0.5 rounded-md bg-rose-50 text-rose-800 border border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-400/30 font-semibold text-xs whitespace-nowrap">
                              0 дн.
                            </span>
                          ) : (
                            <span className="text-amber-700 dark:text-amber-300 font-semibold">
                              {formatNumber(row.Хватит_На_Дней, 1)}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-2.5 text-right tabular-nums text-rose-600 dark:text-rose-400 font-semibold whitespace-nowrap">
                          {formatBYN(row.Упущенная_Выгода_Нед_BYN, 0)}
                        </td>
                        <td className="py-2.5 px-2.5 text-right tabular-nums text-slate-800 dark:text-slate-200 whitespace-nowrap">
                          {formatNumber(row.Рекомендован_Заказ_Шт, 0)}
                          {row.Ед_Изм ? ` ${row.Ед_Изм}` : ''}
                        </td>
                        <td className="py-2.5 px-2.5 text-right tabular-nums text-sky-700 dark:text-sky-300 font-semibold whitespace-nowrap">
                          {formatBYN(row.Рекомендован_Заказ_BYN, 0)}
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

      {/* Subtab 2: Purchase Recommendations */}
      {subTab === 'recommendations' && (
        <motion.div
          key="wh-rec"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22 }}
          className="space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <select
                value={recSupplier}
                onChange={(e) => setRecSupplier(e.target.value)}
                className="rounded-xl bg-white dark:bg-[#0D1526] border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:border-sky-500"
              >
                {recSuppliers.map((s) => (
                  <option key={s} value={s}>
                    {s === 'Все' ? 'Все поставщики' : s}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              disabled={filteredRecs.length === 0}
              onClick={() => {
                exportPurchaseRecommendationsXlsx(filteredRecs);
                onNotify('success', 'Заказ экспортирован', `Выгружено позиций: ${filteredRecs.length}.`);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-sky-600 to-cyan-600 hover:from-sky-500 hover:to-cyan-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold text-sm transition-all active:scale-[0.98] cursor-pointer shadow-sm shadow-sky-600/25"
            >
              <Download className="w-4 h-4" />
              Скачать заказ в Excel (.xlsx)
            </button>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-5 gap-4">
            <ChartCard
              className="xl:col-span-2"
              title="Сумма заказа по поставщикам (BYN)"
            >
              <div className="h-[320px] w-full">
                {supplierChartData.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
                    Нет данных на листе «Рекомендации_К_Закупке»
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={supplierChartData}
                      layout="vertical"
                      margin={{ top: 16, right: 20, left: 10, bottom: 24 }}
                    >
                      <defs>
                        <linearGradient id="recSupGrad" x1="0" y1="0" x2="1" y2="0">
                          <stop offset="0%" stopColor="#0284C7" />
                          <stop offset="100%" stopColor="#38BDF8" />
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
                        width={185}
                        tick={{ fill: axisTickColor, fontSize: 12 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <ReferenceLine x={0} stroke={axisLineStroke} />
                      <Tooltip cursor={{ fill: cursorFill }} content={<DarkChartTooltip />} />
                      <Bar
                        dataKey="Сумма"
                        fill="url(#recSupGrad)"
                        radius={[0, 6, 6, 0]}
                        barSize={18}
                        animationDuration={650}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </ChartCard>

            <div className="xl:col-span-3 bi-card rounded-2xl overflow-hidden min-w-0">
              <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 z-10 bg-slate-100/95 dark:bg-[#0B1221]/95 backdrop-blur-sm">
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300">
                      {(
                        [
                          ['ID', 'ID', 'left'],
                          ['Поставщик', 'Поставщик', 'left'],
                          ['Категория', 'Категория', 'left'],
                          ['Ед_Изм', 'Ед.', 'left'],
                          ['Количество_К_Заказу', 'К заказу', 'right'],
                          ['Сумма_К_Заказу_BYN', 'Сумма к заказу', 'right'],
                          ['Срок_Поставки_Дней', 'Срок дн.', 'right'],
                        ] as const
                      ).map(([key, label, align]) => (
                        <th
                          key={key}
                          className={`py-3.5 px-3.5 text-xs uppercase tracking-wider font-semibold whitespace-nowrap text-${align}`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              if (recSort === key) setRecAsc(!recAsc);
                              else {
                                setRecSort(key);
                                setRecAsc(false);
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
                    {filteredRecs.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                          Нет данных
                        </td>
                      </tr>
                    ) : (
                      filteredRecs.map((row, idx) => (
                        <tr
                          key={`${row.ID || 'rec'}-${idx}`}
                          className="hover:bg-sky-50/50 dark:hover:bg-sky-500/[0.06] transition-colors"
                        >
                          <td className="py-3.5 px-3.5 font-mono text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                            {row.ID}
                          </td>
                          <td className="py-3.5 px-3.5 text-slate-900 dark:text-slate-50 font-medium max-w-[240px]">
                            <div className="line-clamp-2 break-words" title={row.Поставщик}>
                              {row.Поставщик}
                            </div>
                          </td>
                          <td className="py-3.5 px-3.5 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {row.Категория}
                          </td>
                          <td className="py-3.5 px-3.5 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {row.Ед_Изм}
                          </td>
                          <td className="py-3.5 px-3.5 text-right tabular-nums text-slate-800 dark:text-slate-200 whitespace-nowrap">
                            {formatNumber(row.Количество_К_Заказу, 0)}
                          </td>
                          <td className="py-3.5 px-3.5 text-right tabular-nums text-sky-700 dark:text-sky-300 font-semibold whitespace-nowrap">
                            {formatBYN(row.Сумма_К_Заказу_BYN, 2)}
                          </td>
                          <td className="py-3.5 px-3.5 text-right tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {row.Срок_Поставки_Дней === '' || row.Срок_Поставки_Дней === '-'
                              ? ''
                              : `${row.Срок_Поставки_Дней} дн.`}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </motion.div>
      )}

      {/* Subtab 3: Frozen Money */}
      {subTab === 'frozen' && (
        <motion.div
          key="wh-frozen"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22 }}
          className="space-y-4"
        >
          {/* Summary Bento Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <BentoKpiCard
              index={0}
              title="Заморожено в закупке"
              icon={Snowflake}
              tone="amber"
              value={formatBYN(summary.frozenTotalSum, 2)}
            />
            <BentoKpiCard
              index={1}
              title="Позиций без движения"
              icon={Archive}
              tone="slate"
              value={formatNumber(summary.frozenCount, 0)}
            />
            <BentoKpiCard
              index={2}
              title="Простой (среднее / медиана)"
              icon={Clock}
              tone="slate"
              value={`${summary.frozenAvgDays} / ${frozenMedianDays} дн.`}
            />
          </div>

          {/* Categories Chart */}
          <ChartCard title="Категории по замороженным средствам (BYN)">
            <div className="h-[320px] w-full">
              {frozenCatsChart.length === 0 ? (
                <div className="h-full flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
                  Нет данных на листе «Замороженные_Деньги»
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={frozenCatsChart}
                    layout="vertical"
                    margin={{ top: 16, right: 20, left: 10, bottom: 24 }}
                  >
                    <defs>
                      <linearGradient id="frzCatGrad" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="#D97706" />
                        <stop offset="100%" stopColor="#FBBF24" />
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
                      width={185}
                      tick={{ fill: axisTickColor, fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <ReferenceLine x={0} stroke={axisLineStroke} />
                    <Tooltip
                      cursor={{ fill: isDark ? 'rgba(251, 191, 36, 0.08)' : 'rgba(217, 119, 6, 0.07)' }}
                      content={<DarkChartTooltip />}
                    />
                    <Bar
                      dataKey="Сумма"
                      fill="url(#frzCatGrad)"
                      radius={[0, 6, 6, 0]}
                      barSize={18}
                      animationDuration={650}
                    />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </ChartCard>

          {/* Filter Panel + Export */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={frzSearch}
                  onChange={(e) => setFrzSearch(e.target.value)}
                  placeholder="Артикул или наименование…"
                  className="pl-9 pr-3.5 py-2 rounded-xl bg-white dark:bg-[#0D1526] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-50 placeholder:text-slate-400 focus:outline-none focus:border-sky-500 w-64"
                />
              </div>
              <select
                value={frzCategory}
                onChange={(e) => setFrzCategory(e.target.value)}
                className="rounded-xl bg-white dark:bg-[#0D1526] border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:border-sky-500"
              >
                {frzCategories.map((c) => (
                  <option key={c} value={c}>
                    {c === 'Все' ? 'Все категории' : c}
                  </option>
                ))}
              </select>
              <select
                value={frzLocation}
                onChange={(e) => setFrzLocation(e.target.value)}
                className="rounded-xl bg-white dark:bg-[#0D1526] border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:border-sky-500"
              >
                {frzLocations.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc === 'Все' ? 'Все локации' : loc}
                  </option>
                ))}
              </select>
              <div className="inline-flex rounded-xl bg-slate-200/80 dark:bg-[#0B1222] border border-slate-300/70 dark:border-slate-800 p-1 gap-0.5">
                {(
                  [
                    ['all', 'Все'],
                    ['60', '60+ дн'],
                    ['90', '90+ дн'],
                    ['180', '180+ дн'],
                    ['365', '365+ дн'],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setFrzIdle(val)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      frzIdle === val
                        ? 'bg-white dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              disabled={filteredFrozen.length === 0}
              onClick={() => {
                exportFrozenMoneyXlsx(filteredFrozen);
                onNotify(
                  'success',
                  'Экспорт неликвидов готов',
                  `Выгружено ${filteredFrozen.length} отфильтрованных строк в .xlsx.`
                );
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white dark:bg-[#0D1526] hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-sm font-medium transition-all active:scale-[0.98] cursor-pointer"
            >
              <Download className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              Экспорт отфильтрованного в Excel
            </button>
          </div>

          {/* Frozen Table with pagination (NO row animations for 2000+ rows performance) */}
          <div className="bi-card rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 z-10 bg-slate-100/95 dark:bg-[#0B1221]/95 backdrop-blur-sm">
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300">
                    {(
                      [
                        ['Артикул', 'Артикул', 'left'],
                        ['Наименование', 'Наименование', 'left'],
                        ['Категория', 'Категория', 'left'],
                        ['Остаток_На_Складе', 'Остаток', 'right'],
                        ['Заморожено_В_Закупке_BYN', 'Заморожено BYN', 'right'],
                        ['Дней_Без_Движения', 'Дней без движ.', 'right'],
                        ['Локация', 'Локация', 'left'],
                      ] as const
                    ).map(([key, label, align]) => (
                      <th
                        key={key}
                        className={`py-3.5 px-4 text-xs uppercase tracking-wider font-semibold whitespace-nowrap text-${align}`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            if (frzSort === key) setFrzAsc(!frzAsc);
                            else {
                              setFrzSort(key);
                              setFrzAsc(false);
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
                  {pagedFrozen.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                        Нет данных
                      </td>
                    </tr>
                  ) : (
                    pagedFrozen.map((row, idx) => (
                      <tr
                        key={`${row.ID || 'frz'}-${idx}`}
                        className="hover:bg-sky-50/50 dark:hover:bg-sky-500/[0.06] transition-colors"
                      >
                        <td className="py-3.5 px-4 font-mono text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {row.Артикул}
                        </td>
                        <td className="py-3.5 px-4 text-slate-900 dark:text-slate-50 font-medium min-w-[230px] max-w-[320px]">
                          <div className="line-clamp-2 break-words" title={row.Наименование}>
                            {row.Наименование}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {row.Категория}
                        </td>
                        <td className="py-3.5 px-4 text-right tabular-nums text-slate-800 dark:text-slate-200 whitespace-nowrap">
                          {formatNumber(row.Остаток_На_Складе, 0)} {row.Ед_Изм}
                        </td>
                        <td className="py-3.5 px-4 text-right tabular-nums text-amber-700 dark:text-amber-300 font-semibold whitespace-nowrap">
                          {formatBYN(row.Заморожено_В_Закупке_BYN, 2)}
                        </td>
                        <td
                          className={`py-3.5 px-4 text-right tabular-nums font-semibold whitespace-nowrap ${
                            row.Дней_Без_Движения >= 365
                              ? 'text-rose-600 dark:text-rose-400'
                              : row.Дней_Без_Движения >= 180
                                ? 'text-amber-600 dark:text-amber-300'
                                : 'text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {row.Дней_Без_Движения} дн.
                        </td>
                        <td className="py-3.5 px-4 text-slate-800 dark:text-slate-200 whitespace-nowrap">
                          {row.Локация}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <PaginationBar
              totalItems={filteredFrozen.length}
              pageSize={frzPageSize}
              currentPage={frzPage}
              onPageChange={setFrzPage}
              onPageSizeChange={(size) => {
                setFrzPageSize(size);
                setFrzPage(1);
              }}
            />
          </div>
        </motion.div>
      )}
    </div>
  );
}
