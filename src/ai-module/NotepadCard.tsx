import { useState } from 'react';
import { Download, Eye, EyeOff, FileText } from 'lucide-react';
import type { NotepadExportArtifact } from '../shared/types';
import { formatBytes } from '../core/exportUtils';

interface NotepadCardProps {
  artifact: NotepadExportArtifact;
}

export function NotepadCard({ artifact }: NotepadCardProps) {
  const [showPreview, setShowPreview] = useState(false);

  const handleDownload = () => {
    const blob = new Blob([artifact.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = artifact.filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mt-2.5 rounded-xl border border-white/[0.1] bg-[#0F141F] overflow-hidden">
      <div className="flex items-center justify-between gap-3 px-3 py-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-300 border border-indigo-400/20">
            <FileText className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-xs font-medium text-white font-mono">
              {artifact.filename}
            </div>
            <div className="text-[11px] text-slate-400 font-mono tabular-nums">
              {formatBytes(artifact.sizeBytes)} · {artifact.lineCount} lines
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setShowPreview((v) => !v)}
            aria-label={showPreview ? 'Hide preview' : 'Preview text file'}
            className="rounded-md p-1.5 text-slate-400 hover:bg-white/[0.06] hover:text-white transition-colors"
          >
            {showPreview ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-500 px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-indigo-400 transition-colors whitespace-nowrap"
          >
            <Download className="h-3 w-3" />
            Download
          </button>
        </div>
      </div>

      {showPreview && (
        <pre className="max-h-40 overflow-auto border-t border-white/[0.08] bg-[#0B0F17] p-3 text-[11px] leading-relaxed text-slate-300 font-mono custom-scroll whitespace-pre-wrap">
          {artifact.content.slice(0, 1200)}
          {artifact.content.length > 1200 ? '\n...' : ''}
        </pre>
      )}
    </div>
  );
}
