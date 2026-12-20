import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { LogoMark } from '../components/layout/Logo';
import { Button } from '../components/ui/Button';

export default function NotFoundPage() {
  return (
    <div className="bg-dot-grid flex min-h-dvh flex-col items-center justify-center bg-bg px-6 text-center">
      <LogoMark size={44} />
      <p className="mt-8 text-[11px] font-semibold uppercase tracking-[0.22em] text-accent">
        Error 404
      </p>
      <h1 className="mt-2 text-[30px] font-semibold tracking-[-0.035em] text-ink sm:text-[38px]">
        This page fell off the timeline.
      </h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-muted">
        The page you were looking for doesn&apos;t exist or has been moved. Head
        back to your day.
      </p>
      <div className="mt-7 flex flex-wrap items-center justify-center gap-2">
        <Link to="/">
          <Button>
            <Compass className="h-4 w-4" aria-hidden="true" />
            Back to Overview
          </Button>
        </Link>
      </div>
    </div>
  );
}
