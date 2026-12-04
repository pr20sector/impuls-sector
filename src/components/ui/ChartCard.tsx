import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';

export interface ChartLegendItem {
  label: string;
  colorClass: string;
}

interface ChartCardProps {
  title: string;
  subtitle?: string;
  legend?: ChartLegendItem[];
  actionLabel?: string;
  onAction?: () => void;
  delay?: number;
  className?: string;
  children: ReactNode;
}

export function ChartCard({
  title,
  subtitle,
  legend,
  actionLabel,
  onAction,
  delay = 0.08,
  className = '',
  children,
}: ChartCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.26, delay, ease: [0.16, 1, 0.3, 1] }}
      className={`bi-card rounded-2xl p-5 min-w-0 ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="min-w-0">
          <h3 className="text-xs uppercase tracking-wider text-slate-700 dark:text-slate-300 font-semibold">
            {title}
          </h3>
          {subtitle && (
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-4 shrink-0">
          {legend && legend.length > 0 && (
            <div className="flex flex-wrap items-center gap-3.5 text-xs text-slate-700 dark:text-slate-300 font-medium">
              {legend.map((item) => (
                <span key={item.label} className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <span className={`w-2.5 h-2.5 rounded-sm shrink-0 ${item.colorClass}`} />
                  {item.label}
                </span>
              ))}
            </div>
          )}

          {actionLabel && onAction && (
            <button
              type="button"
              onClick={onAction}
              className="text-sm text-sky-700 dark:text-sky-300 hover:text-sky-600 dark:hover:text-sky-200 font-medium inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
            >
              {actionLabel}
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {children}
    </motion.div>
  );
}
