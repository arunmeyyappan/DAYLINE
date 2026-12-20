import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '../../lib/utils';

type Variant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'soft' | 'danger' | 'danger-ghost';
type Size = 'sm' | 'md' | 'lg' | 'icon' | 'icon-sm';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}

const variantClasses: Record<Variant, string> = {
  primary:
    'bg-accent text-white shadow-[0_10px_24px_-10px_rgb(var(--accent)/0.7)] hover:brightness-[1.06] dark:text-[#0d0b1a]',
  secondary:
    'border border-line bg-surface2 text-ink hover:border-line-strong hover:bg-surface2/70',
  outline:
    'border border-line bg-transparent text-ink hover:border-line-strong hover:bg-surface2',
  ghost: 'text-muted hover:bg-surface2 hover:text-ink',
  soft: 'bg-accent/10 text-accent hover:bg-accent/[0.16]',
  danger:
    'bg-danger text-white shadow-[0_10px_24px_-10px_rgb(var(--danger)/0.6)] hover:brightness-[1.05]',
  'danger-ghost': 'text-danger hover:bg-danger/10',
};

const sizeClasses: Record<Size, string> = {
  sm: 'h-9 rounded-xl px-3 text-[13px]',
  md: 'h-11 rounded-control px-4 text-sm',
  lg: 'h-12 rounded-2xl px-5 text-[15px]',
  icon: 'h-10 w-10 rounded-xl',
  'icon-sm': 'h-8 w-8 rounded-lg',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    { className, variant = 'primary', size = 'md', loading = false, disabled, children, type = 'button', ...props },
    ref,
  ) {
    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || loading}
        className={cn(
          'inline-flex select-none items-center justify-center gap-2 whitespace-nowrap font-medium transition-all duration-200 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50',
          variantClasses[variant],
          sizeClasses[size],
          className,
        )}
        {...props}
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
        {children}
      </button>
    );
  },
);
