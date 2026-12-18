import { useState } from 'react';
import { Copy, Check, FileSpreadsheet, FileText, Download } from 'lucide-react';
import {
  exportRowsToCsv,
  exportRowsToExcel,
  exportRowsToTxt,
  rowsToCsvString,
} from './exportUtils';

interface SharedExportBarProps {
  rows: Array<Record<string, unknown>>;
  filename: string;
  title: string;
  label?: string;
}

export function SharedExportBar({
  rows,
  filename,
  title,
  label = 'Export Results',
}: SharedExportBarProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(rowsToCsvString(rows.slice(0, 200)));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable in restricted frames
    }
  };

  return (
    <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between border-t border-slate-200 dark:border-white/[0.08] pt-3.5 mt-3">
      <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
        {label} ({rows.length} rows)
      </span>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={!rows.length}
          onClick={() => exportRowsToExcel(rows, filename, title)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-500 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm shadow-emerald-500/25 hover:from-emerald-400 hover:to-teal-400 active:scale-[0.98] transition-all disabled:opacity-40 whitespace-nowrap"
        >
          <FileSpreadsheet className="h-3.5 w-3.5" />
          Excel (.xlsx)
        </button>
        <button
          type="button"
          disabled={!rows.length}
          onClick={() => exportRowsToTxt(rows, filename, title)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-indigo-500 to-violet-500 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm shadow-indigo-500/25 hover:from-indigo-400 hover:to-violet-400 active:scale-[0.98] transition-all disabled:opacity-40 whitespace-nowrap"
        >
          <FileText className="h-3.5 w-3.5" />
          Notepad (.txt)
        </button>
        <button
          type="button"
          disabled={!rows.length}
          onClick={() => exportRowsToCsv(rows, filename)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-sky-500 to-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm shadow-sky-500/25 hover:from-sky-400 hover:to-blue-500 active:scale-[0.98] transition-all disabled:opacity-40 whitespace-nowrap"
        >
          <Download className="h-3.5 w-3.5" />
          CSV (.csv)
        </button>
        <button
          type="button"
          disabled={!rows.length}
          onClick={() => void handleCopy()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/35 bg-amber-50 dark:bg-amber-500/12 px-3 py-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-500/20 active:scale-[0.98] transition-all disabled:opacity-40 whitespace-nowrap"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? 'Copied!' : 'Copy CSV'}
        </button>
      </div>
    </div>
  );
}
