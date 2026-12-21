import { Link, useLocation, useNavigate } from 'react-router-dom';
import { cn } from '../../lib/utils';
import { useAuthStore } from '../../stores/authStore';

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
  compact?: boolean;
  className?: string;
}

/** Logo component.
 *  On click:
 *  - If user is authenticated: links to '/' (Overview page)
 *  - If user is NOT authenticated: links to '/login' with current page state
 */
export function Logo({ compact = false, className }: LogoProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const auth = useAuthStore((state) => state.status === 'authenticated');

  const handleClick = () => {
    if (auth) {
      navigate('/', { replace: true });
    } else {
      navigate('/login', { state: { from: location.pathname } });
    }
  };

  return (
    <div
      onClick={handleClick}
      className="cursor-pointer"
    >
      <LogoMark
        size={compact ? 32 : 36}
        className={cn('h-6 w-6', className)}
        aria-hidden="true"
      />
      <span
        className={cn(
          'font-semibold tracking-[0.2em] text-ink',
          compact ? 'text-[14px]' : 'text-[15px]',
        )}
      >
        DAYLINE
      </span>
    </div>
  );
}

/** Logo as a Link wrapper for direct navigation.
 *  Used in places where we want a simple <Link> element (e.g. mobile header).
 */
export function LogoLink({ compact = false, size = 36, className }: LogoProps & { size?: number }) {
  const auth = useAuthStore((state) => state.status === 'authenticated');

  return (
    <Link
      to={auth ? '/' : '/login'}
      replace
      className="flex items-center gap-2.5 cursor-pointer"
    >
      <LogoMark
        size={compact ? 32 : size}
        className={cn('h-6 w-6', className)}
        aria-hidden="true"
      />
      <span
        className={cn(
          'font-semibold tracking-[0.2em] text-ink',
          compact ? 'text-[14px]' : 'text-[15px]',
        )}
      >
        DAYLINE
      </span>
    </Link>
  );
}