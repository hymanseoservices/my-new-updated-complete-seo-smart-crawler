import { Loader2, Square } from 'lucide-react';
import type { ProgressState } from '../shared/types';

interface ProgressBannerProps {
  progress: ProgressState;
  onStop: () => void;
}

export function ProgressBanner({ progress, onStop }: ProgressBannerProps) {
  const pct =
    progress.total > 0
      ? Math.min(100, Math.round((progress.done / progress.total) * 100))
      : 0;

  return (
    <div
      role="status"
      className="rounded-xl border border-cyan-400/40 dark:border-cyan-400/30 bg-gradient-to-r from-indigo-50 via-cyan-50 to-emerald-50 dark:from-indigo-500/15 dark:via-cyan-500/12 dark:to-emerald-500/10 p-4 shadow-md shadow-cyan-500/10 space-y-2.5"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-cyan-500 text-white shadow-sm">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          </div>
          <span className="truncate text-xs font-semibold text-slate-900 dark:text-white">
            {progress.label}
          </span>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <span className="font-mono text-xs font-semibold tabular-nums text-cyan-700 dark:text-cyan-300">
            {progress.done} / {progress.total} ({pct}%)
          </span>
          <button
            type="button"
            onClick={onStop}
            className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-rose-500 to-orange-500 px-3 py-1.5 text-[11px] font-semibold text-white shadow-sm shadow-rose-500/25 hover:from-rose-400 hover:to-orange-400 active:scale-[0.98] transition-all whitespace-nowrap"
          >
            <Square className="h-3 w-3 fill-current" />
            Stop
          </button>
        </div>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-white/80 dark:bg-white/[0.1]">
        <div
          className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-cyan-400 to-emerald-400 transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
