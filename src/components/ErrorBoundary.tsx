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
        <div className="min-h-screen bg-[#F6F8FC] dark:bg-[#0A1526] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white dark:bg-[#101F36] border border-[#DCE5F2] dark:border-[#1E3356] rounded-xl p-8 shadow-sm">
            <div className="flex items-center gap-3 text-[#D94848] dark:text-[#FCA5A5] mb-3">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h2 className="text-lg font-semibold text-[#0F2442] dark:text-white">
                Application Error Encountered
              </h2>
            </div>
            <p className="text-sm text-[#5B6B84] dark:text-[#9DB0CE] mb-6 break-words font-mono">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors whitespace-nowrap"
            >
              <RefreshCw className="w-4 h-4 text-[#F3C64F]" />
              Reload Application
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
