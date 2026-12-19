import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'An unexpected archive error occurred.' };
  }

  componentDidCatch(error: Error) {
    console.error('Archive ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#080B0A] text-[#E1E4DF] flex items-center justify-center p-6">
          <div className="max-w-md w-full border border-[#C6B89C]/20 bg-[#101C16] p-6 rounded-md space-y-4">
            <p className="font-mono-archive text-xs tracking-widest text-[#963C3C]">
              ARCHIVE RECOVERY
            </p>
            <h1 className="font-display text-3xl text-[#E1E4DF]">Connection Interrupted</h1>
            <p className="text-sm text-[#9BA39D] leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-xs font-medium bg-[#63C77B] text-[#080B0A] rounded hover:bg-[#77d48c] transition-colors"
            >
              Reload Archive
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
