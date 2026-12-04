import { FileSpreadsheet, Upload } from 'lucide-react';

interface EmptySheetStateProps {
  sheetName: string;
  title?: string;
  description?: string;
  onOpenImport?: () => void;
}

export function EmptySheetState({
  sheetName,
  title = 'Нет данных на листе',
  description = 'В текущем срезе 1С этот лист содержит 0 строк. Загрузите обновлённую выгрузку или заполните лист в шаблоне.',
  onOpenImport,
}: EmptySheetStateProps) {
  return (
    <div className="bi-card rounded-2xl border-dashed border-slate-300 dark:border-slate-700/80 px-6 py-14 text-center">
      <div className="mx-auto w-14 h-14 rounded-2xl bg-sky-50 dark:bg-sky-500/15 border border-sky-200 dark:border-sky-400/30 flex items-center justify-center text-sky-600 dark:text-sky-300 mb-4 shadow-sm">
        <FileSpreadsheet className="w-7 h-7" />
      </div>
      <div className="text-base font-semibold text-slate-900 dark:text-white">{title}</div>
      <div className="text-sm text-slate-600 dark:text-slate-300 mt-1.5 max-w-lg mx-auto leading-relaxed">
        Лист{' '}
        <span className="font-mono font-semibold text-sky-700 dark:text-sky-300 px-1.5 py-0.5 rounded bg-sky-50 dark:bg-sky-500/10 border border-sky-200 dark:border-sky-400/20">
          {sheetName}
        </span>
        : {description}
      </div>
      {onOpenImport && (
        <button
          type="button"
          onClick={onOpenImport}
          className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-sm font-semibold text-white transition-all active:scale-[0.98] shadow-sm shadow-sky-600/25 cursor-pointer"
        >
          <Upload className="w-4 h-4" />
          Загрузить другой файл (.pbs)
        </button>
      )}
    </div>
  );
}
