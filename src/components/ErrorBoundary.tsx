import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'Unexpected error occurred',
    };
  }

  componentDidCatch(error: Error): void {
    console.error('KiranaScan ErrorBoundary caught:', error);
  }

  handleReload = (): void => {
    window.location.reload();
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-900 text-white flex items-center justify-center p-6">
          <div className="max-w-sm w-full bg-slate-800 border border-slate-700 rounded-2xl p-6 text-center space-y-4">
            <div className="mx-auto w-14 h-14 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center">
              <AlertTriangle className="w-7 h-7" />
            </div>
            <h1 className="text-xl font-bold">KiranaScan paused unexpectedly</h1>
            <p className="text-sm text-slate-300">
              Your local data is safely saved on this phone. Tap below to restart.
            </p>
            {this.state.errorMessage && (
              <p className="text-xs text-slate-400 bg-slate-900/70 rounded-lg p-2.5 break-words">
                {this.state.errorMessage}
              </p>
            )}
            <button
              type="button"
              onClick={this.handleReload}
              className="w-full min-h-[48px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold flex items-center justify-center gap-2 transition"
            >
              <RotateCcw className="w-5 h-5" />
              Reload App
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
