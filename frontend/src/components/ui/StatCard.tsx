import type { ReactNode } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Minus,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { Skeleton } from './Skeleton';

type Tone = 'accent' | 'success' | 'warning' | 'danger' | 'neutral';

const toneClasses: Record<Tone, string> = {
  accent: 'bg-accent/10 text-accent',
  success: 'bg-success/10 text-success',
  warning: 'bg-warning/10 text-warning',
  danger: 'bg-danger/10 text-danger',
  neutral: 'bg-surface2 text-muted',
};

export interface StatCardProps {
  label: string;
  value: ReactNode;
  hint?: string;
  icon?: LucideIcon;
  tone?: Tone;
  trend?: { value: number | null; label?: string };
  loading?: boolean;
  className?: string;
}

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'neutral',
  trend,
  loading = false,
  className,
}: StatCardProps) {
  if (loading) {
    return (
      <div className={cn('card p-4', className)} aria-hidden="true">
        <Skeleton className="h-8 w-8 rounded-xl" />
        <Skeleton className="mt-4 h-6 w-16" />
        <Skeleton className="mt-2 h-3 w-24" />
      </div>
    );
  }

  return (
    <div className={cn('card p-4 transition-shadow duration-300 hover:shadow-lift', className)}>
      <div className="flex items-start justify-between gap-2">
        {Icon ? (
          <span className={cn('grid h-9 w-9 place-items-center rounded-xl', toneClasses[tone])}>
            <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
          </span>
        ) : null}
        {trend ? (
          <span
            className={cn(
              'inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-semibold',
              trend.value === null
                ? 'bg-accent/10 text-accent'
                : trend.value > 0
                  ? 'bg-success/10 text-success'
                  : trend.value < 0
                    ? 'bg-danger/10 text-danger'
                    : 'bg-surface2 text-muted',
            )}
            title={trend.label ?? 'Compared with the previous period'}
          >
            {trend.value === null ? (
              'New'
            ) : trend.value > 0 ? (
              <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
            ) : trend.value < 0 ? (
              <ArrowDownRight className="h-3 w-3" aria-hidden="true" />
            ) : (
              <Minus className="h-3 w-3" aria-hidden="true" />
            )}
            {trend.value === null ? null : `${Math.abs(trend.value)}%`}
          </span>
        ) : null}
      </div>
      <p className="mt-3.5 text-[24px] font-semibold leading-none tracking-[-0.03em] text-ink tnum sm:text-[26px]">
        {value}
      </p>
      <p className="mt-1.5 text-[12.5px] font-medium text-muted">{label}</p>
      {hint ? <p className="mt-1 text-[11.5px] leading-snug text-muted/80">{hint}</p> : null}
    </div>
  );
}
