import { cn } from '../../utils/cn';

interface LoadingScreenProps {
  message?: string;
  size?: 'sm' | 'md' | 'lg';
  fullScreen?: boolean;
}

export function LoadingScreen({ message = 'Loading...', size = 'md', fullScreen = true }: LoadingScreenProps) {
  const spinnerSizes = {
    sm: 'w-4 h-4 border-2',
    md: 'w-8 h-8 border-3',
    lg: 'w-12 h-12 border-4',
  };

  const textSizes = {
    sm: 'text-sm',
    md: 'text-base',
    lg: 'text-lg',
  };

  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-3',
        fullScreen ? 'fixed inset-0 z-[var(--z-toast)] bg-background/80 backdrop-blur-sm' : 'py-12'
      )}
      role="status"
      aria-live="polite"
      aria-label={message}
    >
      <div
        className={cn(
          'rounded-full border-accent-primary border-t-transparent',
          spinnerSizes[size],
          'animate-spin'
        )}
        aria-hidden="true"
      />
      {message && (
        <p className={cn('text-text-secondary', textSizes[size])}>
          {message}
        </p>
      )}
    </div>
  );
}

export function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'animate-pulse bg-gradient-to-r from-surface-secondary via-border to-surface-secondary bg-[length:200%_100%]',
        'rounded-md',
        className
      )}
      {...props}
    />
  );
}

export function SkeletonText({ lines = 3, className, ...props }: { lines?: number; className?: string } & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('space-y-2', className)} {...props}>
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton key={i} className="h-4 w-full" style={{ width: i === lines - 1 ? '60%' : '100%' }} />
      ))}
    </div>
  );
}

export function SkeletonCard({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('card p-4 space-y-4', className)} {...props}>
      <div className="flex items-center gap-3">
        <Skeleton className="w-10 h-10 rounded-full" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-4 w-1/4" />
          <Skeleton className="h-3 w-1/6" />
        </div>
      </div>
      <SkeletonText lines={2} />
    </div>
  );
}