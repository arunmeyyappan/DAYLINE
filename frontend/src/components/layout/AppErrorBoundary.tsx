import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, Home, RotateCcw } from 'lucide-react';
import { LogoMark } from './Logo';
import { Button } from '../ui/Button';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

/**
 * Last-resort boundary for unexpected render errors (including failed lazy
 * chunk loads). Keeps the app from going blank and gives the user a way out.
 */
export class AppErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('DAYLINE UI error:', error, info.componentStack);
  }

  private handleReload = (): void => {
    window.location.reload();
  };

  private handleHome = (): void => {
    window.location.assign('/');
  };

  render(): ReactNode {
    if (!this.state.hasError) return this.props.children;

    return (
      <div
        role="alert"
        className="bg-dot-grid flex min-h-dvh flex-col items-center justify-center bg-bg px-6 text-center"
      >
        <LogoMark size={44} />
        <div className="mt-6 flex h-11 w-11 items-center justify-center rounded-2xl bg-danger/10 text-danger">
          <AlertTriangle className="h-5 w-5" aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-[26px] font-semibold tracking-[-0.03em] text-ink sm:text-[32px]">
          Something tripped up the page.
        </h1>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-muted">
          An unexpected error interrupted this view. Your saved tasks, events and
          focus sessions are safe. Reload to try again, or head back to the
          Overview.
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-2">
          <Button onClick={this.handleReload}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Reload DAYLINE
          </Button>
          <Button variant="secondary" onClick={this.handleHome}>
            <Home className="h-4 w-4" aria-hidden="true" />
            Back to Overview
          </Button>
        </div>
      </div>
    );
  }
}
