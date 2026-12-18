import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface AiErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class AiErrorBoundary extends React.Component<
  { children: React.ReactNode },
  AiErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): AiErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unexpected error inside Chat with AI module.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('AI Module isolated error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="fixed right-4 bottom-4 z-50 w-80 rounded-xl border border-rose-500/30 bg-[#111827] p-4 shadow-2xl">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 shrink-0 text-rose-400 mt-0.5" />
            <div className="min-w-0">
              <p className="text-sm font-medium text-white">AI Module paused</p>
              <p className="mt-1 text-xs text-slate-400">
                SEO Smart Crawler is unaffected. {this.state.message}
              </p>
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, message: '' })}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-white/[0.08] px-3 py-1.5 text-xs font-medium text-white hover:bg-white/[0.14] transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reload AI Drawer
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
