import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowDownUp, Search } from 'lucide-react';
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
import { AbcXyzRow, PulseDataSet } from '../../types/bi';
import { formatBYN, formatCompactAxisTick, formatNumber, formatPercent } from '../../utils/formatters';
import { ChartCard } from '../ui/ChartCard';
import { DarkChartTooltip } from '../ui/ChartTooltip';
import { PaginationBar } from '../ui/PaginationBar';

type AbcFilter = 'ALL' | 'A' | 'B' | 'C';

interface Tab06AbcXyzProps {
  data: PulseDataSet;
}

export function Tab06AbcXyz({ data }: Tab06AbcXyzProps) {
  const { isDark } = useTheme();
  const [groupFilter, setGroupFilter] = useState<AbcFilter>('ALL');
  const [catFilter, setCatFilter] = useState('Все');
  const [onlyDeficit, setOnlyDeficit] = useState(false);
  const [search, setSearch] = useState('');
  const [sortCol, setSortCol] = useState<keyof AbcXyzRow>('Выручка_BYN');
  const [sortAsc, setSortAsc] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  const axisTickColor = isDark ? '#CBD5E1' : '#334155';
  const gridStroke = isDark ? '#1E293B' : '#E2E8F0';
  const axisLineStroke = isDark ? '#334155' : '#CBD5E1';
  const cursorFill = isDark ? 'rgba(56, 189, 248, 0.08)' : 'rgba(14, 165, 233, 0.06)';

  const combined = useMemo(() => {
    return [
      ...data.ABC_XYZ_Группа_A.map((r) => ({ ...r, _group: 'A' as const })),
      ...data.ABC_XYZ_Группа_B.map((r) => ({ ...r, _group: 'B' as const })),
      ...data.ABC_XYZ_Группа_C.map((r) => ({ ...r, _group: 'C' as const })),
    ];
  }, [data.ABC_XYZ_Группа_A, data.ABC_XYZ_Группа_B, data.ABC_XYZ_Группа_C]);

  const groupStats = useMemo(() => {
    const revA = data.ABC_XYZ_Группа_A.reduce((a, r) => a + r.Выручка_BYN, 0);
    const revB = data.ABC_XYZ_Группа_B.reduce((a, r) => a + r.Выручка_BYN, 0);
    const revC = data.ABC_XYZ_Группа_C.reduce((a, r) => a + r.Выручка_BYN, 0);
    const total = revA + revB + revC;
    const isDef = (s: string) => s.toLowerCase().includes('дефиц');
    return [
      {
        id: 'A' as const,
        title: 'Группа A',
        count: data.ABC_XYZ_Группа_A.length,
        rev: revA,
        pct: total > 0 ? (revA / total) * 100 : 0,
        deficitCount: data.ABC_XYZ_Группа_A.filter((r) => isDef(r.Статус)).length,
        pctClass: 'text-emerald-600 dark:text-emerald-400',
        topBar: 'from-emerald-500 to-teal-400',
        gradFill: 'url(#abcGradA)',
      },
      {
        id: 'B' as const,
        title: 'Группа B',
        count: data.ABC_XYZ_Группа_B.length,
        rev: revB,
        pct: total > 0 ? (revB / total) * 100 : 0,
        deficitCount: data.ABC_XYZ_Группа_B.filter((r) => isDef(r.Статус)).length,
        pctClass: 'text-sky-600 dark:text-sky-400',
        topBar: 'from-sky-500 to-cyan-400',
        gradFill: 'url(#abcGradB)',
      },
      {
        id: 'C' as const,
        title: 'Группа C',
        count: data.ABC_XYZ_Группа_C.length,
        rev: revC,
        pct: total > 0 ? (revC / total) * 100 : 0,
        deficitCount: data.ABC_XYZ_Группа_C.filter((r) => isDef(r.Статус)).length,
        pctClass: 'text-amber-600 dark:text-amber-300',
        topBar: 'from-amber-500 to-yellow-400',
        gradFill: 'url(#abcGradC)',
      },
    ];
  }, [data.ABC_XYZ_Группа_A, data.ABC_XYZ_Группа_B, data.ABC_XYZ_Группа_C]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    combined.forEach((r) => {
      if (r.Категория) set.add(r.Категория);
    });
    return ['Все', ...Array.from(set).sort()];
  }, [combined]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return combined
      .filter((r) => {
        if (groupFilter !== 'ALL' && r._group !== groupFilter) return false;
        if (catFilter !== 'Все' && r.Категория !== catFilter) return false;
        if (onlyDeficit && !r.Статус.toLowerCase().includes('дефиц')) return false;
        if (
          q &&
          !r.SKU.toLowerCase().includes(q) &&
          !r.Товар.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        const va = a[sortCol];
        const vb = b[sortCol];
        if (typeof va === 'string' && typeof vb === 'string') {
          return sortAsc ? va.localeCompare(vb) : vb.localeCompare(va);
        }
        return sortAsc ? Number(va) - Number(vb) : Number(vb) - Number(va);
      });
  }, [combined, groupFilter, catFilter, onlyDeficit, search, sortCol, sortAsc]);

  const paged = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, page, pageSize]);

  useEffect(() => {
    setPage(1);
  }, [groupFilter, catFilter, onlyDeficit, search, pageSize]);

  const chartData = useMemo(
    () =>
      groupStats.map((g) => ({
        name: g.title,
        fullName: g.title,
        Выручка: g.rev,
        fill: g.gradFill,
      })),
    [groupStats]
  );

  return (
    <div className="space-y-6">
      {/* 3 Group Filter Bento Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {groupStats.map((g) => {
          const active = groupFilter === g.id;
          return (
            <motion.button
              key={g.id}
              type="button"
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.99 }}
              onClick={() => setGroupFilter(active ? 'ALL' : g.id)}
              className={`relative overflow-hidden text-left rounded-2xl p-5 border transition-all cursor-pointer min-w-0 ${
                active
                  ? 'bg-sky-50/90 dark:bg-sky-500/15 border-sky-400 dark:border-sky-400/60 ring-2 ring-sky-500/25 shadow-sm'
                  : 'bi-card-interactive'
              }`}
            >
              <div className={`absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r ${g.topBar}`} />
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs uppercase tracking-wider text-slate-600 dark:text-slate-300 font-semibold">
                  {g.title}
                </span>
                <span className="text-xs tabular-nums font-semibold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
                  {g.count} поз.
                </span>
              </div>
              <div className="mt-2.5 flex items-baseline justify-between gap-2">
                <span className="text-2xl font-bold tabular-nums text-slate-900 dark:text-white whitespace-nowrap">
                  {formatBYN(g.rev, 0)}
                </span>
                <span className={`text-sm tabular-nums font-bold ${g.pctClass}`}>
                  {g.pct.toFixed(1)}%
                </span>
              </div>
              <div className="mt-3.5 pt-3 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between text-sm">
                <span className="text-slate-600 dark:text-slate-300">В дефиците</span>
                <span
                  className={`tabular-nums font-semibold ${
                    g.deficitCount > 0
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  {g.deficitCount} поз.
                </span>
              </div>
            </motion.button>
          );
        })}
      </div>

      {/* Revenue Contribution Chart */}
      <ChartCard
        title="Вклад групп A / B / C в общую выручку (BYN)"
        legend={[
          { label: 'Группа A', colorClass: 'bg-emerald-500' },
          { label: 'Группа B', colorClass: 'bg-sky-500' },
          { label: 'Группа C', colorClass: 'bg-amber-400' },
        ]}
      >
        <div className="h-[280px] w-full">
          {combined.length === 0 ? (
            <div className="h-full flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
              Нет данных на листах «ABC_XYZ_Группа_A / B / C»
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                margin={{ top: 16, right: 20, left: 10, bottom: 24 }}
              >
                <defs>
                  <linearGradient id="abcGradA" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#34D399" />
                    <stop offset="100%" stopColor="#059669" />
                  </linearGradient>
                  <linearGradient id="abcGradB" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#38BDF8" />
                    <stop offset="100%" stopColor="#0284C7" />
                  </linearGradient>
                  <linearGradient id="abcGradC" x1="0" y1="0" x2="0" y2="1">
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
                  dataKey="Выручка"
                  radius={[8, 8, 0, 0]}
                  barSize={52}
                  maxBarSize={56}
                  animationDuration={650}
                >
                  {chartData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </ChartCard>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-xl bg-slate-200/80 dark:bg-[#0B1222] border border-slate-300/70 dark:border-slate-800 p-1 gap-0.5">
            {(['ALL', 'A', 'B', 'C'] as const).map((g) => {
              const active = groupFilter === g;
              return (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGroupFilter(g)}
                  className={`relative px-3.5 py-1.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                    active
                      ? 'text-sky-700 dark:text-sky-300'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="abcGroupTabBg"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-lg bg-white dark:bg-sky-500/20 shadow-xs border border-slate-200 dark:border-sky-400/30"
                    />
                  )}
                  <span className="relative z-10">{g === 'ALL' ? 'Все' : `Группа ${g}`}</span>
                </button>
              );
            })}
          </div>

          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="rounded-xl bg-white dark:bg-[#0D1526] border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:border-sky-500"
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                {c === 'Все' ? 'Все категории' : c}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setOnlyDeficit(!onlyDeficit)}
            className={`px-3.5 py-2 rounded-xl border text-sm font-medium transition-colors cursor-pointer ${
              onlyDeficit
                ? 'bg-rose-50 border-rose-300 text-rose-800 dark:bg-rose-500/15 dark:border-rose-400/40 dark:text-rose-300'
                : 'bg-white dark:bg-[#0D1526] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Только дефицит
          </button>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Поиск по артикулу или товару…"
            className="pl-9 pr-3.5 py-2 rounded-xl bg-white dark:bg-[#0D1526] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-50 placeholder:text-slate-400 focus:outline-none focus:border-sky-500 w-64"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bi-card rounded-2xl overflow-hidden min-w-0">
        <div className="overflow-x-auto w-full">
          <table className="w-full text-sm">
            <thead className="sticky top-0 z-10 bg-slate-100/95 dark:bg-[#0B1221]/95 backdrop-blur-sm">
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300">
                {(
                  [
                    ['Товар', 'Товар', 'left'],
                    ['Категория', 'Категория', 'left'],
                    ['Выручка_BYN', 'Выручка BYN', 'right'],
                    ['Прибыль_BYN', 'Прибыль BYN', 'right'],
                    ['Маржа_%', 'Маржа %', 'right'],
                    ['ABC_XYZ', 'ABC/XYZ', 'center'],
                    ['Остаток', 'Остаток', 'right'],
                    ['Статус', 'Статус', 'center'],
                  ] as const
                ).map(([key, label, align]) => (
                  <th
                    key={key}
                    className={`py-2.5 px-2.5 text-[11px] uppercase tracking-wide font-semibold whitespace-nowrap ${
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
                        if (sortCol === key) setSortAsc(!sortAsc);
                        else {
                          setSortCol(key);
                          setSortAsc(false);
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
              {paged.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                    Нет данных
                  </td>
                </tr>
              ) : (
                paged.map((row, idx) => {
                  const st = row.Статус.toLowerCase();
                  const isDef = st.includes('дефиц');
                  const isExcess = st.includes('излиш');
                  return (
                    <tr
                      key={`${row.ID || 'abc'}-${idx}`}
                      className="hover:bg-sky-50/50 dark:hover:bg-sky-500/[0.06] transition-colors"
                    >
                      <td className="py-2.5 px-2.5 text-slate-900 dark:text-slate-50 font-medium max-w-[220px]">
                        <div className="line-clamp-2 break-words" title={row.Товар}>
                          {row.Товар}
                        </div>
                        {row.SKU && (
                          <div
                            className="text-xs font-mono text-slate-600 dark:text-slate-400 mt-0.5 line-clamp-2 break-all"
                            title={row.SKU}
                          >
                            {row.SKU}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-2.5 text-slate-700 dark:text-slate-300 max-w-[150px]">
                        <div className="truncate max-w-[130px]" title={row.Категория}>
                          {row.Категория}
                        </div>
                      </td>
                      <td className="py-2.5 px-2.5 text-right tabular-nums text-sky-700 dark:text-sky-300 font-semibold whitespace-nowrap">
                        {formatBYN(row.Выручка_BYN, 2)}
                      </td>
                      <td className="py-2.5 px-2.5 text-right tabular-nums text-emerald-700 dark:text-emerald-300 whitespace-nowrap">
                        {formatBYN(row.Прибыль_BYN, 2)}
                      </td>
                      <td className="py-2.5 px-2.5 text-right tabular-nums text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        {formatPercent(row['Маржа_%'], 1)}
                      </td>
                      <td className="py-2.5 px-2.5 text-center whitespace-nowrap">
                        {row.ABC_XYZ ? (
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-xs font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                            {row.ABC_XYZ}
                          </span>
                        ) : null}
                      </td>
                      <td className="py-2.5 px-2.5 text-right tabular-nums text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        {formatNumber(row.Остаток, 0)}
                      </td>
                      <td className="py-2.5 px-2.5 text-center whitespace-nowrap">
                        {row.Статус ? (
                          <span
                            className={`px-2 py-0.5 rounded-md text-xs font-medium border whitespace-nowrap ${
                              isDef
                                ? 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-400/30'
                                : isExcess
                                  ? 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-400/30'
                                  : 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/30'
                            }`}
                          >
                            {row.Статус}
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
        <PaginationBar
          totalItems={filtered.length}
          pageSize={pageSize}
          currentPage={page}
          onPageChange={setPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setPage(1);
          }}
        />
      </div>
    </div>
  );
}
