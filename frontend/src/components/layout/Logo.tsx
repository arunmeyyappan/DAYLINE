import { Link } from 'react-router-dom';
import { cn } from '../../lib/utils';

export function LogoMark({ size = 36, className }: { size?: number; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'grid shrink-0 place-items-center rounded-[12px] bg-accent text-white shadow-[0_8px_18px_-8px_rgb(var(--accent)/0.8)] dark:text-[#0d0b1a]',
        className,
      )}
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 24 24" width={size * 0.62} height={size * 0.62} fill="none">
        <circle cx="12" cy="9.5" r="3.4" fill="currentColor" />
        <path
          d="M3.5 16.5h17"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M7.5 20h9"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          opacity="0.55"
        />
      </svg>
    </span>
  );
}

interface LogoProps {
  to?: string;
  compact?: boolean;
  className?: string;
}

export function Logo({ to = '/', compact = false, className }: LogoProps) {
  const content = (
    <>
      <LogoMark size={compact ? 32 : 36} />
      <span
        className={cn(
          'font-semibold tracking-[0.2em] text-ink',
          compact ? 'text-[14px]' : 'text-[15px]',
        )}
      >
        DAYLINE
      </span>
    </>
  );

  if (!to) {
    return <div className={cn('flex items-center gap-2.5', className)}>{content}</div>;
  }

  return (
    <Link
      to={to}
      aria-label="DAYLINE home"
      className={cn('flex items-center gap-2.5 rounded-xl', className)}
    >
      {content}
    </Link>
  );
}
