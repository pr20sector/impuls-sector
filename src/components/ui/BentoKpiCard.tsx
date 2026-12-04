import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import type { LucideIcon } from 'lucide-react';

export type BentoTone = 'sky' | 'emerald' | 'rose' | 'amber' | 'slate';

export interface BentoDetailRow {
  label: string;
  value: string;
  tone?: BentoTone;
}

interface BentoKpiCardProps {
  title: string;
  value: ReactNode;
  valueTitle?: string;
  tone?: BentoTone;
  icon?: LucideIcon;
  badge?: {
    text: string;
    tone: BentoTone;
  };
  progressPct?: number;
  progressTone?: 'sky' | 'rose' | 'emerald' | 'amber';
  subtitle?: ReactNode;
  details?: BentoDetailRow[];
  highlighted?: boolean;
  index?: number;
  onClick?: () => void;
  interactive?: boolean;
}

const ICON_TONE: Record<BentoTone, string> = {
  sky: 'bg-sky-50 text-sky-600 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-400/30',
  emerald:
    'bg-emerald-50 text-emerald-600 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/30',
  rose: 'bg-rose-50 text-rose-600 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-400/30',
  amber:
    'bg-amber-50 text-amber-600 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-400/30',
  slate:
    'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
};

const VALUE_TONE: Record<BentoTone, string> = {
  sky: 'text-sky-700 dark:text-sky-300',
  emerald: 'text-emerald-600 dark:text-emerald-400',
  rose: 'text-rose-600 dark:text-rose-400',
  amber: 'text-amber-600 dark:text-amber-300',
  slate: 'text-slate-900 dark:text-white',
};

const DETAIL_TONE: Record<BentoTone, string> = {
  sky: 'text-sky-700 dark:text-sky-300',
  emerald: 'text-emerald-700 dark:text-emerald-300',
  rose: 'text-rose-600 dark:text-rose-400',
  amber: 'text-amber-700 dark:text-amber-300',
  slate: 'text-slate-900 dark:text-slate-100',
};

const BADGE_TONE: Record<BentoTone, string> = {
  sky: 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-400/30',
  emerald:
    'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/30',
  rose: 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-400/30',
  amber:
    'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-400/30',
  slate:
    'bg-slate-100 text-slate-800 border-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700',
};

const PROGRESS_TONE = {
  sky: 'from-sky-500 to-cyan-400',
  rose: 'from-rose-500 to-rose-400',
  emerald: 'from-emerald-500 to-teal-400',
  amber: 'from-amber-500 to-yellow-400',
};

export function BentoKpiCard({
  title,
  value,
  valueTitle,
  tone = 'slate',
  icon: Icon,
  badge,
  progressPct,
  progressTone = 'sky',
  subtitle,
  details,
  highlighted = false,
  index = 0,
  onClick,
  interactive = true,
}: BentoKpiCardProps) {
  const cardClasses = `rounded-2xl p-5 flex flex-col justify-between min-w-0 text-left ${
    interactive || onClick ? 'bi-card-interactive' : 'bi-card'
  } ${highlighted ? 'ring-2 ring-sky-500/40 border-sky-400/70 dark:border-sky-400/60' : ''} ${
    onClick ? 'cursor-pointer w-full' : ''
  }`;

  const content = (
    <>
      <div className="min-w-0">
        <div className="flex items-start justify-between gap-2.5">
          <div className="min-w-0 flex-1">
            <span className="block text-xs uppercase tracking-wider text-slate-600 dark:text-slate-300 font-semibold leading-snug">
              {title}
            </span>
            {badge && (
              <span
                className={`mt-1.5 inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold tabular-nums border ${BADGE_TONE[badge.tone]}`}
              >
                {badge.text}
              </span>
            )}
          </div>
          {Icon && (
            <div
              className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${ICON_TONE[tone]}`}
            >
              <Icon className="w-4 h-4" />
            </div>
          )}
        </div>

        <div
          className={`mt-3 text-2xl 2xl:text-3xl font-bold tracking-tight tabular-nums whitespace-nowrap overflow-hidden text-ellipsis ${VALUE_TONE[tone]}`}
          title={valueTitle}
        >
          {value}
        </div>

        {subtitle && (
          <div className="mt-1.5 text-xs text-slate-600 dark:text-slate-300 tabular-nums leading-relaxed">
            {subtitle}
          </div>
        )}

        {typeof progressPct === 'number' && (
          <div className="mt-3 h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${Math.max(0, Math.min(100, progressPct))}%` }}
              transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
              className={`h-full rounded-full bg-gradient-to-r ${PROGRESS_TONE[progressTone]}`}
            />
          </div>
        )}
      </div>

      {details && details.length > 0 && (
        <div className="mt-4 pt-3.5 border-t border-slate-200/80 dark:border-slate-800/90 space-y-2 text-sm">
          {details.map((row, idx) => (
            <div key={idx} className="flex items-center justify-between gap-2 min-w-0">
              <span className="text-slate-600 dark:text-slate-300 truncate">{row.label}</span>
              <span
                className={`tabular-nums font-semibold whitespace-nowrap shrink-0 ${
                  DETAIL_TONE[row.tone ?? 'slate']
                }`}
              >
                {row.value}
              </span>
            </div>
          ))}
        </div>
      )}
    </>
  );

  if (onClick) {
    return (
      <motion.button
        type="button"
        onClick={onClick}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: index * 0.05, duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
        className={cardClasses}
      >
        {content}
      </motion.button>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05, duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
      className={cardClasses}
    >
      {content}
    </motion.div>
  );
}
