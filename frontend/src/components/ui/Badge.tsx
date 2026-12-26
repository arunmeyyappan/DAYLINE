import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';

type BadgeTone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger' | 'outline';

interface BadgeProps {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
  dotColor?: string;
}

const toneClasses: Record<BadgeTone, string> = {
  neutral: 'bg-surface2 text-muted',
  accent: 'bg-accent/10 text-accent',
  success: 'bg-success/10 text-success',
  warning: 'bg-warning/10 text-warning',
  danger: 'bg-danger/10 text-danger',
  outline: 'border border-line text-muted',
};

export function Badge({ children, tone = 'neutral', className, dotColor }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex max-w-full items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium leading-5',
        toneClasses[tone],
        className,
      )}
    >
      {dotColor ? (
        <span
          aria-hidden="true"
          className="h-1.5 w-1.5 shrink-0 rounded-full"
          style={{ backgroundColor: dotColor }}
        />
      ) : null}
      <span className="truncate [&>svg]:mr-1 [&>svg]:inline-block [&>svg]:align-[-0.125em]">
        {children}
      </span>
    </span>
  );
}
