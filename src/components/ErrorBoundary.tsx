import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let friendly = 'Something unexpected happened while syncing your workspace.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string };
      if (parsed.error?.includes('Quota exceeded')) {
        friendly =
          'Cloud sync quota reached for today. Your quota resets tomorrow.';
      } else if (parsed.error?.includes('Missing or insufficient permissions')) {
        friendly =
          'Your session permissions could not be verified. Please sign in again to continue.';
      }
    } catch {
      if (error.message && error.message.length < 180) {
        friendly = error.message;
      }
    }
    return { hasError: true, message: friendly };
  }

  componentDidCatch(error: Error) {
    console.error('Nova ErrorBoundary:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#FFFFFF] dark:bg-[#0B0B0D] px-6">
          <div className="max-w-md w-full border border-black/[0.08] dark:border-white/[0.1] rounded-2xl p-8 bg-[#F5F5F7] dark:bg-[#141416]">
            <p className="font-display text-lg font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
              nova
            </p>
            <h1 className="mt-4 font-display text-xl font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
              Workspace paused
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#6E6E73] dark:text-[#98989D]">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 px-4 py-2.5 text-sm font-medium rounded-xl bg-[#1D1D1F] text-white dark:bg-[#F5F5F7] dark:text-[#1D1D1F] hover:opacity-90 transition-opacity whitespace-nowrap"
            >
              Reload Nova
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
