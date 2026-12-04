import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationBarProps {
  totalItems: number;
  pageSize?: number;
  currentPage: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
}

const PAGE_SIZE_OPTIONS = [25, 50, 100];

export function PaginationBar({
  totalItems,
  pageSize = 50,
  currentPage,
  onPageChange,
  onPageSizeChange,
}: PaginationBarProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const start = totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const end = Math.min(totalItems, currentPage * pageSize);

  const pages: (number | 'dots')[] = [];
  for (let p = 1; p <= totalPages; p++) {
    if (p === 1 || p === totalPages || Math.abs(p - currentPage) <= 1) {
      pages.push(p);
    } else if (pages[pages.length - 1] !== 'dots') {
      pages.push('dots');
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 border-t border-slate-200 dark:border-slate-800 text-sm text-slate-700 dark:text-slate-300 bg-slate-50/90 dark:bg-[#090F1D]">
      <div className="flex flex-wrap items-center gap-3 tabular-nums">
        <span>
          Показано{' '}
          <span className="text-slate-900 dark:text-white font-semibold">
            {start}–{end}
          </span>{' '}
          из{' '}
          <span className="text-slate-900 dark:text-white font-semibold">{totalItems}</span>
        </span>

        {onPageSizeChange && (
          <div className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
            <span>На странице:</span>
            <div className="inline-flex rounded-lg bg-slate-200/70 dark:bg-slate-800/90 border border-slate-300/70 dark:border-slate-700 p-0.5">
              {PAGE_SIZE_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => onPageSizeChange(opt)}
                  className={`px-2 py-1 rounded-md text-xs tabular-nums font-semibold transition-colors cursor-pointer ${
                    pageSize === opt
                      ? 'bg-white dark:bg-sky-500/20 text-sky-700 dark:text-sky-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {totalItems > pageSize && (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => onPageChange(currentPage - 1)}
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1526] text-slate-700 dark:text-slate-200 hover:border-sky-400 dark:hover:border-sky-400/60 hover:text-slate-900 dark:hover:text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer active:scale-[0.98]"
            aria-label="Предыдущая страница"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          {pages.map((p, idx) =>
            p === 'dots' ? (
              <span key={`dots-${idx}`} className="px-2 text-slate-500 dark:text-slate-400">
                …
              </span>
            ) : (
              <button
                key={p}
                type="button"
                onClick={() => onPageChange(p)}
                className={`min-w-[34px] h-[34px] px-2.5 rounded-lg text-sm font-medium tabular-nums transition-all cursor-pointer active:scale-[0.98] ${
                  p === currentPage
                    ? 'bg-sky-600 dark:bg-sky-500 text-white border border-sky-600 dark:border-sky-400 font-semibold shadow-sm'
                    : 'bg-white dark:bg-[#0D1526] text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:text-slate-900 dark:hover:text-white hover:border-sky-400 dark:hover:border-sky-400/60'
                }`}
              >
                {p}
              </button>
            )
          )}

          <button
            type="button"
            disabled={currentPage >= totalPages}
            onClick={() => onPageChange(currentPage + 1)}
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1526] text-slate-700 dark:text-slate-200 hover:border-sky-400 dark:hover:border-sky-400/60 hover:text-slate-900 dark:hover:text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer active:scale-[0.98]"
            aria-label="Следующая страница"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
