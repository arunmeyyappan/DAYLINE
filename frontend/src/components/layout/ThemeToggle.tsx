import { Moon, Sun } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useThemeMode } from '../../hooks/useThemeMode';

interface ThemeToggleProps {
  className?: string;
  sync?: boolean;
}

export function ThemeToggle({ className, sync = true }: ThemeToggleProps) {
  const { resolved, toggle } = useThemeMode(sync);
  const nextLabel = resolved === 'dark' ? 'Switch to light theme' : 'Switch to dark theme';
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={nextLabel}
      title={nextLabel}
      className={cn(
        'grid h-9 w-9 place-items-center rounded-xl text-muted transition-colors hover:bg-surface2 hover:text-ink',
        className,
      )}
    >
      {resolved === 'dark' ? (
        <Sun className="h-[18px] w-[18px]" aria-hidden="true" />
      ) : (
        <Moon className="h-[18px] w-[18px]" aria-hidden="true" />
      )}
    </button>
  );
}
