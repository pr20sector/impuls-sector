import { formatBYN, formatNumber } from '../../utils/formatters';

interface ChartTooltipProps {
  active?: boolean;
  payload?: Array<{
    name?: string;
    value?: number;
    color?: string;
    dataKey?: string;
    payload?: {
      fullName?: string;
      name?: string;
    };
  }>;
  label?: string;
  isCurrency?: boolean;
  suffix?: string;
}

export function DarkChartTooltip({
  active,
  payload,
  label,
  isCurrency = true,
  suffix = '',
}: ChartTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  const fullTitle = payload[0]?.payload?.fullName || label || payload[0]?.payload?.name;

  return (
    <div className="relative z-40 rounded-xl bg-white dark:bg-[#0B1221] border border-slate-300 dark:border-[#334155] px-4 py-3 shadow-2xl max-w-sm">
      {fullTitle && (
        <div className="text-sm font-semibold text-slate-900 dark:text-white mb-2 leading-snug border-b border-slate-200 dark:border-slate-700/80 pb-2 break-words">
          {fullTitle}
        </div>
      )}
      <div className="space-y-1.5">
        {payload.map((entry, idx) => {
          const val = Number(entry.value ?? 0);
          return (
            <div key={idx} className="flex items-center justify-between gap-5 text-xs">
              <span className="flex items-center gap-2 text-slate-700 dark:text-slate-300 min-w-0">
                <span
                  className="inline-block w-2.5 h-2.5 rounded-sm shrink-0"
                  style={{ backgroundColor: entry.color || '#38BDF8' }}
                />
                <span className="truncate max-w-[180px] font-medium">
                  {entry.name || entry.dataKey}
                </span>
              </span>
              <span className="tabular-nums font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                {isCurrency ? formatBYN(val, 2) : `${formatNumber(val, 0)}${suffix}`}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
