import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error): void {
    console.error('Application boundary caught error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F7F8F6] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E2E6E1] rounded-2xl p-6">
            <div className="w-11 h-11 rounded-xl bg-red-50 text-red-700 flex items-center justify-center mb-4">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <h1 className="font-display text-xl font-semibold text-[#121714]">
              Something interrupted this view
            </h1>
            <p className="mt-2 text-sm text-[#525B56] leading-relaxed">
              {this.state.message.includes('Missing or insufficient permissions')
                ? 'Your account does not have permission for that action. Please sign in with the right account and try again.'
                : 'Please reload the page to resume using Konekt Services.'}
            </p>
            <button
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#0F6A4A] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#0B5239] transition"
            >
              <RotateCcw className="w-4 h-4" />
              Reload App
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
