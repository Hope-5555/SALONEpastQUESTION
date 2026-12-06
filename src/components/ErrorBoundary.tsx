import { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('UI recovery boundary caught error:', error, info.componentStack);
  }

  handleReload = () => {
    window.location.href = '/';
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-light-surface text-light-on-surface flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-light-surface-container-lowest rounded-2xl border border-light-outline-variant p-6 shadow-sm flex flex-col items-center text-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-light-tertiary-container text-light-on-tertiary-container flex items-center justify-center">
              <AlertTriangle className="w-7 h-7" aria-hidden="true" />
            </div>
            <div className="flex flex-col gap-1.5">
              <h1 className="font-headline text-xl font-bold text-light-on-surface">
                Something Went Wrong
              </h1>
              <p className="font-body text-sm text-light-on-surface-variant">
                Your account and study progress are safe. Reload the page to continue preparing for your exams.
              </p>
            </div>
            <button
              type="button"
              onClick={this.handleReload}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-light-primary text-light-on-primary font-label text-sm font-bold inline-flex items-center justify-center gap-2 hover:bg-light-secondary"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Reload SALONEpassQUESTION</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
