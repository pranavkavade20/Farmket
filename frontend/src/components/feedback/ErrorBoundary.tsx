import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AppIcon } from '@/components/icons';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // In production, send to error monitoring (Sentry, etc.)
    console.error('[ErrorBoundary caught error]', error, info.componentStack);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback;

      return (
        <div
          role="alert"
          className="flex min-h-[60dvh] w-full flex-col items-center justify-center bg-background p-4 min-[600px]:p-6 text-center"
        >
          <div className="w-full max-w-[440px] rounded-[var(--radius-dialog)] bg-surface border border-outline-variant p-6 min-[600px]:p-8 flex flex-col items-center">
            <div className="h-14 w-14 rounded-full bg-error-container text-error grid place-items-center mb-4">
              <AppIcon name="alert-circle" size="xl" />
            </div>

            <h2
              style={{ font: 'var(--type-headline)' }}
              className="text-on-surface mb-2"
            >
              Something went wrong
            </h2>

            <p
              style={{ font: 'var(--type-body)' }}
              className="text-on-surface-variant mb-6 line-clamp-2 max-w-sm"
            >
              We encountered an unexpected issue while loading this section. You can try refreshing the view or return home.
            </p>

            <div className="flex flex-col min-[600px]:flex-row gap-3 w-full justify-center">
              <button
                type="button"
                onClick={this.handleReset}
                style={{ font: 'var(--type-label)' }}
                className="flex-1 inline-flex items-center justify-center gap-2 h-[var(--size-control-h)] px-6 rounded-[var(--radius-button)] border border-outline text-primary state focus-ring touch-target cursor-pointer"
              >
                <span>Try again</span>
              </button>
              <button
                type="button"
                onClick={() => (window.location.href = '/')}
                style={{ font: 'var(--type-label)' }}
                className="flex-1 inline-flex items-center justify-center gap-2 h-[var(--size-control-h)] px-6 rounded-[var(--radius-button)] bg-primary text-on-primary state focus-ring touch-target cursor-pointer"
              >
                <AppIcon name="home" size="sm" />
                <span>Go Home</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
