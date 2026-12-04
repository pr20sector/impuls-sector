import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowDownUp, Search } from 'lucide-react';
import { PulseDataSet } from '../../types/bi';
import { formatBYN, formatNumber } from '../../utils/formatters';
import { PaginationBar } from '../ui/PaginationBar';

type OpSheetKey =
  | 'КП_Выставлено'
  | 'Заказы_Резерв'
  | 'Заказы_Не_Отгружено'
  | 'Заказы_Отгружено'
  | 'Возвраты_Покупателей'
  | 'Возвраты_Поставщику'
  | 'Списание_Хоз_Расходы';

interface Tab04OrdersOperationsProps {
  data: PulseDataSet;
}

const WRAP_COLUMNS = new Set(['Клиент', 'Контрагент', 'Товар', 'Комментарий', 'Номер_Заказа']);

export function Tab04OrdersOperations({ data }: Tab04OrdersOperationsProps) {
  const [activeSheet, setActiveSheet] = useState<OpSheetKey>('КП_Выставлено');
  const [search, setSearch] = useState('');
  const [sortCol, setSortCol] = useState<string>('');
  const [sortAsc, setSortAsc] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  useEffect(() => {
    setPage(1);
    setSortCol('');
  }, [activeSheet, search]);

  useEffect(() => {
    setPage(1);
  }, [pageSize]);

  const cards = useMemo(
    () => [
      {
        group: 'funnel',
        key: 'КП_Выставлено' as OpSheetKey,
        title: 'КП выставлено',
        count: data.КП_Выставлено.length,
        sumLabel: formatBYN(
          data.КП_Выставлено.reduce((a, r) => a + r.Сумма_Заказа, 0),
          0
        ),
        accent: 'text-sky-700 dark:text-sky-300',
        topBar: 'from-sky-500 to-cyan-400',
      },
      {
        group: 'funnel',
        key: 'Заказы_Резерв' as OpSheetKey,
        title: 'В резерве',
        count: data.Заказы_Резерв.length,
        sumLabel: formatBYN(
          data.Заказы_Резерв.reduce((a, r) => a + r.Сумма, 0),
          0
        ),
        accent: 'text-sky-700 dark:text-sky-300',
        topBar: 'from-sky-500 to-indigo-400',
      },
      {
        group: 'funnel',
        key: 'Заказы_Не_Отгружено' as OpSheetKey,
        title: 'Не отгружено',
        count: data.Заказы_Не_Отгружено.length,
        sumLabel: formatBYN(
          data.Заказы_Не_Отгружено.reduce((a, r) => a + r.Сумма_Заказа, 0),
          0
        ),
        accent: 'text-amber-600 dark:text-amber-300',
        topBar: 'from-amber-500 to-yellow-400',
      },
      {
        group: 'funnel',
        key: 'Заказы_Отгружено' as OpSheetKey,
        title: 'Отгружено',
        count: data.Заказы_Отгружено.length,
        sumLabel: formatBYN(
          data.Заказы_Отгружено.reduce((a, r) => a + r.Сумма_Заказа, 0),
          0
        ),
        accent: 'text-emerald-600 dark:text-emerald-400',
        topBar: 'from-emerald-500 to-teal-400',
      },
      {
        group: 'returns',
        key: 'Возвраты_Покупателей' as OpSheetKey,
        title: 'Возвраты покупателей',
        count: data.Возвраты_Покупателей.length,
        sumLabel: formatBYN(
          data.Возвраты_Покупателей.reduce((a, r) => a + r.Сумма, 0),
          0
        ),
        accent: 'text-rose-600 dark:text-rose-400',
        topBar: 'from-rose-500 to-pink-500',
      },
      {
        group: 'returns',
        key: 'Возвраты_Поставщику' as OpSheetKey,
        title: 'Возвраты поставщику',
        count: data.Возвраты_Поставщику.length,
        sumLabel: formatBYN(
          data.Возвраты_Поставщику.reduce((a, r) => a + r.Сумма, 0),
          0
        ),
        accent: 'text-amber-600 dark:text-amber-300',
        topBar: 'from-amber-500 to-orange-400',
      },
      {
        group: 'returns',
        key: 'Списание_Хоз_Расходы' as OpSheetKey,
        title: 'Списания и хоз. расходы',
        count: data.Списание_Хоз_Расходы.length,
        sumLabel: `${formatNumber(
          data.Списание_Хоз_Расходы.reduce((a, r) => a + r.Количество, 0),
          0
        )} ед.`,
        accent: 'text-slate-900 dark:text-white',
        topBar: 'from-slate-500 to-slate-400',
      },
    ],
    [data]
  );

  const columnsMap: Record<OpSheetKey, { key: string; label: string; isNum?: boolean; isMoney?: boolean }[]> = {
    КП_Выставлено: [
      { key: 'ID', label: 'ID' },
      { key: 'Дата', label: 'Дата' },
      { key: 'Номер_Заказа', label: 'Номер заказа / КП' },
      { key: 'Сумма_Заказа', label: 'Сумма заказа', isNum: true, isMoney: true },
    ],
    Заказы_Отгружено: [
      { key: 'ID', label: 'ID' },
      { key: 'Дата', label: 'Дата' },
      { key: 'Номер_Заказа', label: 'Номер заказа' },
      { key: 'Сумма_Заказа', label: 'Сумма заказа', isNum: true, isMoney: true },
    ],
    Заказы_Не_Отгружено: [
      { key: 'ID', label: 'ID' },
      { key: 'Дата', label: 'Дата' },
      { key: 'Номер_Заказа', label: 'Номер заказа' },
      { key: 'Сумма_Заказа', label: 'Сумма заказа', isNum: true, isMoney: true },
    ],
    Заказы_Резерв: [
      { key: 'ID', label: 'ID' },
      { key: 'Номер_Заказа', label: 'Номер заказа' },
      { key: 'Клиент', label: 'Клиент' },
      { key: 'Количество', label: 'Количество', isNum: true },
      { key: 'Сумма', label: 'Сумма', isNum: true, isMoney: true },
    ],
    Возвраты_Покупателей: [
      { key: 'ID', label: 'ID' },
      { key: 'Дата', label: 'Дата' },
      { key: 'Контрагент', label: 'Контрагент' },
      { key: 'Товар', label: 'Товар' },
      { key: 'Сумма', label: 'Сумма', isNum: true, isMoney: true },
    ],
    Возвраты_Поставщику: [
      { key: 'ID', label: 'ID' },
      { key: 'Дата', label: 'Дата' },
      { key: 'Контрагент', label: 'Поставщик' },
      { key: 'Товар', label: 'Товар' },
      { key: 'Сумма', label: 'Сумма', isNum: true, isMoney: true },
    ],
    Списание_Хоз_Расходы: [
      { key: 'ID', label: 'ID' },
      { key: 'Дата', label: 'Дата' },
      { key: 'Комментарий', label: 'Комментарий' },
      { key: 'Товар', label: 'Товар' },
      { key: 'Количество', label: 'Количество', isNum: true },
    ],
  };

  const activeRows = useMemo(() => {
    const raw = (data[activeSheet] as unknown as Record<string, unknown>[]) ?? [];
    const q = search.trim().toLowerCase();
    const filtered = q
      ? raw.filter((r) =>
          Object.values(r).some((v) => String(v ?? '').toLowerCase().includes(q))
        )
      : raw;

    if (!sortCol) return filtered;
    return [...filtered].sort((a, b) => {
      const va = a[sortCol];
      const vb = b[sortCol];
      if (typeof va === 'number' && typeof vb === 'number') {
        return sortAsc ? va - vb : vb - va;
      }
      return sortAsc
        ? String(va ?? '').localeCompare(String(vb ?? ''))
        : String(vb ?? '').localeCompare(String(va ?? ''));
    });
  }, [data, activeSheet, search, sortCol, sortAsc]);

  const pagedRows = useMemo(() => {
    const start = (page - 1) * pageSize;
    return activeRows.slice(start, start + pageSize);
  }, [activeRows, page, pageSize]);

  const columns = columnsMap[activeSheet];

  return (
    <div className="space-y-6">
      {/* Group 1: Order Funnel */}
      <div className="space-y-3">
        <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
          Воронка заказов
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {cards
            .filter((c) => c.group === 'funnel')
            .map((card) => {
              const active = activeSheet === card.key;
              return (
                <motion.button
                  key={card.key}
                  type="button"
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.99 }}
                  onClick={() => setActiveSheet(card.key)}
                  className={`relative overflow-hidden text-left rounded-2xl p-4 border transition-all cursor-pointer min-w-0 ${
                    active
                      ? 'bg-sky-50/90 dark:bg-sky-500/15 border-sky-400 dark:border-sky-400/60 ring-2 ring-sky-500/25 shadow-sm'
                      : 'bi-card-interactive'
                  }`}
                >
                  <div className={`absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r ${card.topBar}`} />
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-slate-700 dark:text-slate-200 truncate">
                      {card.title}
                    </span>
                    <span className="text-xs tabular-nums font-semibold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 shrink-0">
                      {card.count} зап.
                    </span>
                  </div>
                  <div className={`text-2xl font-bold tabular-nums mt-2.5 whitespace-nowrap ${card.accent}`}>
                    {card.sumLabel}
                  </div>
                </motion.button>
              );
            })}
        </div>
      </div>

      {/* Group 2: Returns & Write-offs */}
      <div className="space-y-3">
        <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
          Возвраты и списания
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {cards
            .filter((c) => c.group === 'returns')
            .map((card) => {
              const active = activeSheet === card.key;
              return (
                <motion.button
                  key={card.key}
                  type="button"
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.99 }}
                  onClick={() => setActiveSheet(card.key)}
                  className={`relative overflow-hidden text-left rounded-2xl p-4 border transition-all cursor-pointer min-w-0 ${
                    active
                      ? 'bg-sky-50/90 dark:bg-sky-500/15 border-sky-400 dark:border-sky-400/60 ring-2 ring-sky-500/25 shadow-sm'
                      : 'bi-card-interactive'
                  }`}
                >
                  <div className={`absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r ${card.topBar}`} />
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-slate-700 dark:text-slate-200 truncate">
                      {card.title}
                    </span>
                    <span className="text-xs tabular-nums font-semibold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 shrink-0">
                      {card.count} зап.
                    </span>
                  </div>
                  <div className={`text-2xl font-bold tabular-nums mt-2.5 whitespace-nowrap ${card.accent}`}>
                    {card.sumLabel}
                  </div>
                </motion.button>
              );
            })}
        </div>
      </div>

      {/* Active Sheet Table */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs uppercase tracking-wider text-slate-600 dark:text-slate-300 font-semibold">
            Лист 1С:{' '}
            <span className="font-mono text-sky-700 dark:text-sky-300">{activeSheet}</span>
          </div>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Поиск по таблице…"
              className="pl-9 pr-3.5 py-2 rounded-xl bg-white dark:bg-[#0D1526] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-50 placeholder:text-slate-400 focus:outline-none focus:border-sky-500 w-72"
            />
          </div>
        </div>

        <div className="bi-card rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 z-10 bg-slate-100/95 dark:bg-[#0B1221]/95 backdrop-blur-sm">
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300">
                  {columns.map((col) => (
                    <th
                      key={col.key}
                      className={`py-3.5 px-4 text-xs uppercase tracking-wider font-semibold whitespace-nowrap ${
                        col.isNum ? 'text-right' : 'text-left'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (sortCol === col.key) setSortAsc(!sortAsc);
                          else {
                            setSortCol(col.key);
                            setSortAsc(false);
                          }
                        }}
                        className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                      >
                        {col.label}
                        <ArrowDownUp className="w-3.5 h-3.5" />
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
                {pagedRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={columns.length}
                      className="py-12 text-center text-sm text-slate-500 dark:text-slate-400"
                    >
                      Нет данных
                    </td>
                  </tr>
                ) : (
                  pagedRows.map((row, idx) => (
                    <tr
                      key={`${String(row.ID || 'op')}-${idx}`}
                      className="hover:bg-sky-50/50 dark:hover:bg-sky-500/[0.06] transition-colors"
                    >
                      {columns.map((col) => {
                        const val = row[col.key];
                        const formatted = col.isMoney
                          ? formatBYN(Number(val ?? 0), 2)
                          : col.isNum
                            ? formatNumber(Number(val ?? 0), 0)
                            : String(val ?? '');
                        const shouldWrap = WRAP_COLUMNS.has(col.key);
                        return (
                          <td
                            key={col.key}
                            className={`py-3.5 px-4 ${
                              col.isNum
                                ? 'text-right tabular-nums font-semibold text-slate-900 dark:text-white whitespace-nowrap'
                                : col.key === 'ID'
                                  ? 'font-mono text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap'
                                  : shouldWrap
                                    ? 'text-slate-900 dark:text-slate-100 font-medium max-w-[280px]'
                                    : 'text-slate-800 dark:text-slate-200 whitespace-nowrap'
                            }`}
                          >
                            {shouldWrap ? (
                              <div className="line-clamp-2 break-words" title={formatted}>
                                {formatted}
                              </div>
                            ) : (
                              formatted
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <PaginationBar
            totalItems={activeRows.length}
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
    </div>
  );
}
