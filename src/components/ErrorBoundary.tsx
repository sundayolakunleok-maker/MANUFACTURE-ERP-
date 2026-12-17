import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    let displayMsg = error.message;
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && parsed.error) {
        displayMsg = `${parsed.operationType?.toUpperCase() || 'DATA'} error on ${parsed.path || 'record'}: ${parsed.error}`;
      }
    } catch {
      // plain error string
    }
    return { hasError: true, message: displayMsg };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#07152B] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl p-8 shadow-sm">
            <div className="flex items-center gap-3 text-[#DC2626] dark:text-[#FCA5A5] mb-3">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h2 className="text-lg font-semibold text-[#0F172A] dark:text-white">
                Application Error Encountered
              </h2>
            </div>
            <p className="text-sm text-[#475569] dark:text-[#9DB4D4] mb-6 break-words font-mono">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0A4DA2] hover:bg-[#1565C0] rounded-lg transition-colors whitespace-nowrap"
            >
              <RefreshCw className="w-4 h-4 text-[#F9E2AF]" />
              Reload Application
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
