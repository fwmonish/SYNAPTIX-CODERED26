import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
  fallbackTitle?: string;
  onFallbackAction?: () => void;
  fallbackActionLabel?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('SYNAPTIX View ErrorBoundary caught:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 14,
            padding: 28,
            textAlign: 'center',
            background: '#04070f',
          }}
          role="alert"
        >
          <AlertTriangle size={32} style={{ color: 'var(--accent-amber)' }} />
          <h3 style={{ fontSize: 18 }}>
            {this.props.fallbackTitle ?? 'Visualization Interrupted'}
          </h3>
          <p
            style={{
              fontSize: 13.5,
              color: 'var(--text-secondary)',
              maxWidth: 440,
              margin: 0,
            }}
          >
            {this.state.message}
          </p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => this.setState({ hasError: false, message: '' })}
            >
              <RotateCcw size={14} />
              Retry View
            </button>
            {this.props.onFallbackAction && (
              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  this.setState({ hasError: false, message: '' });
                  this.props.onFallbackAction?.();
                }}
              >
                {this.props.fallbackActionLabel ?? 'Switch View'}
              </button>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
