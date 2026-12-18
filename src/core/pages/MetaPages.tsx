import { CheckCircle2, Moon, Sun, Trash2 } from 'lucide-react';
import { SharedExportBar } from '../SharedExportBar';
import type {
  BacklinkRecord,
  CompetitorAuditRow,
  ContentGapRow,
  EmailExtractionRow,
  KeywordRow,
  ScanHistoryItem,
  SerpHistoryRow,
  ToxicAuditRow,
  UniqueDomainRow,
} from '../../shared/types';

// ---------------------------------------------------------------------------
// 11. Reports Center
// ---------------------------------------------------------------------------
interface ReportsCenterPageProps {
  backlinks: BacklinkRecord[];
  verifiedBacklinks: BacklinkRecord[] | null;
  uniqueDomains: UniqueDomainRow[];
  keywords: KeywordRow[];
  compAudit: CompetitorAuditRow[];
  toxicRows: ToxicAuditRow[];
  contentGapRows: ContentGapRow[];
  serpHistory: SerpHistoryRow[];
  emailRows: EmailExtractionRow[];
}

export function ReportsCenterPage({
  backlinks,
  verifiedBacklinks,
  uniqueDomains,
  keywords,
  compAudit,
  toxicRows,
  contentGapRows,
  serpHistory,
  emailRows,
}: ReportsCenterPageProps) {
  const datasets: Array<{
    title: string;
    filename: string;
    rows: Array<Record<string, unknown>>;
  }> = [
    {
      title: 'Backlink Finder Results',
      filename: 'backlinks',
      rows: backlinks.map((b) => ({ ...b })),
    },
    {
      title: 'Verified Backlinks',
      filename: 'verified-backlinks',
      rows: (verifiedBacklinks || []).map((b) => ({ ...b })),
    },
    {
      title: 'Unique Root Domains',
      filename: 'unique-domains',
      rows: uniqueDomains.map((u) => ({ ...u })),
    },
    {
      title: 'Keyword Research',
      filename: 'keywords',
      rows: keywords.map((k) => ({ ...k })),
    },
    {
      title: 'Competitor SEO Audit',
      filename: 'competitor-audit',
      rows: compAudit.map((c) => ({ ...c })),
    },
    {
      title: 'Toxic Backlink Audit',
      filename: 'toxic-audit',
      rows: toxicRows.map((t) => ({ ...t })),
    },
    {
      title: 'Content Gap Topics',
      filename: 'content-gaps',
      rows: contentGapRows.map((g) => ({ ...g })),
    },
    {
      title: 'SERP Rank History',
      filename: 'serp-history',
      rows: serpHistory.map((s) => ({ ...s })),
    },
    {
      title: 'Email Extraction Results',
      filename: 'extracted-emails',
      rows: emailRows.map((e) => ({ ...e })),
    },
  ];

  const populated = datasets.filter((d) => d.rows.length > 0);

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-indigo-200 dark:border-indigo-400/25 bg-gradient-to-r from-indigo-50 via-blue-50/70 to-violet-50 dark:from-indigo-600/20 dark:via-blue-500/12 dark:to-violet-500/12 p-5 shadow-sm">
        <h1 className="text-lg font-bold text-indigo-900 dark:text-white">Reports Center</h1>
        <p className="mt-1 text-xs text-slate-600 dark:text-indigo-100/80">
          Download Excel (.xlsx), Notepad (.txt), or CSV (.csv) exports for every dataset collected in this session.
        </p>
      </div>

      {populated.length === 0 ? (
        <section className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111827] p-8 text-center text-sm text-slate-500 dark:text-slate-400">
          No reports generated yet. Run any crawler or research tool to populate downloadable reports here.
        </section>
      ) : (
        <div className="space-y-4">
          {populated.map((d) => (
            <section
              key={d.filename}
              className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111827] p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">{d.title}</h2>
                <span className="font-mono text-xs tabular-nums text-emerald-600 dark:text-emerald-400">
                  {d.rows.length} rows ready
                </span>
              </div>
              <SharedExportBar rows={d.rows} filename={d.filename} title={d.title} />
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 12. Scan History (Real SQLite)
// ---------------------------------------------------------------------------
interface ScanHistoryPageProps {
  historyItems: ScanHistoryItem[];
  onClearHistory: () => Promise<void>;
}

export function ScanHistoryPage({ historyItems, onClearHistory }: ScanHistoryPageProps) {
  const today = new Date().toISOString().slice(0, 10);
  const todayCount = historyItems.filter((h) => h.timestamp.startsWith(today)).length;
  const emailFoundCount = historyItems
    .filter((h) => h.tool === 'Email Extraction')
    .reduce((s, h) => s + h.primaryMetric, 0);
  const backlinksFoundCount = historyItems
    .filter((h) => h.tool === 'Backlink Finder')
    .reduce((s, h) => s + h.secondaryMetric, 0);

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-sky-200 dark:border-sky-400/25 bg-gradient-to-r from-sky-50 via-cyan-50/70 to-blue-50 dark:from-sky-600/20 dark:via-cyan-500/12 dark:to-blue-500/12 p-5 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-sky-900 dark:text-white">Scan History</h1>
          <p className="mt-1 text-xs text-slate-600 dark:text-sky-100/80">
            Persistent SQLite audit log across all SEO Smart Crawler tools.
          </p>
        </div>
        <button
          type="button"
          disabled={!historyItems.length}
          onClick={() => void onClearHistory()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-rose-500 to-orange-500 px-3.5 py-2 text-xs font-semibold text-white shadow-sm shadow-rose-500/25 hover:from-rose-400 hover:to-orange-400 active:scale-[0.98] transition-all disabled:opacity-40"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Clear History
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-sky-200 dark:border-sky-400/25 bg-gradient-to-br from-sky-50 to-blue-50/50 dark:from-sky-500/15 dark:to-blue-500/5 p-4">
          <div className="text-xs font-medium text-sky-700 dark:text-sky-200">Total Scans</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-sky-900 dark:text-white">{historyItems.length}</div>
        </div>
        <div className="rounded-xl border border-indigo-200 dark:border-indigo-400/25 bg-gradient-to-br from-indigo-50 to-violet-50/50 dark:from-indigo-500/15 dark:to-violet-500/5 p-4">
          <div className="text-xs font-medium text-indigo-700 dark:text-indigo-200">Today</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-indigo-700 dark:text-indigo-300">{todayCount}</div>
        </div>
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-400/25 bg-gradient-to-br from-emerald-50 to-teal-50/50 dark:from-emerald-500/15 dark:to-teal-500/5 p-4">
          <div className="text-xs font-medium text-emerald-700 dark:text-emerald-200">Emails Logged</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-300">{emailFoundCount}</div>
        </div>
        <div className="rounded-xl border border-cyan-200 dark:border-cyan-400/25 bg-gradient-to-br from-cyan-50 to-blue-50/50 dark:from-cyan-500/15 dark:to-blue-500/5 p-4">
          <div className="text-xs font-medium text-cyan-700 dark:text-cyan-200">Backlinks Logged</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-cyan-700 dark:text-cyan-300">{backlinksFoundCount}</div>
        </div>
      </div>

      <section className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111827] p-5">
        {historyItems.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">No scans logged yet.</p>
        ) : (
          <>
            <div className="overflow-x-auto custom-scroll max-h-[420px]">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-slate-100 dark:bg-[#0F141F] text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-white/[0.08]">
                  <tr>
                    <th className="px-3 py-2 font-medium">Timestamp</th>
                    <th className="px-3 py-2 font-medium">Tool</th>
                    <th className="px-3 py-2 font-medium">Target</th>
                    <th className="px-3 py-2 font-medium text-right">Primary</th>
                    <th className="px-3 py-2 font-medium text-right">Secondary</th>
                    <th className="px-3 py-2 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-white/[0.05]">
                  {historyItems.map((h, i) => (
                    <tr key={h.id ?? i}>
                      <td className="px-3 py-2 font-mono text-slate-500 whitespace-nowrap">{h.timestamp}</td>
                      <td className="px-3 py-2 font-medium text-slate-900 dark:text-white whitespace-nowrap">{h.tool}</td>
                      <td className="px-3 py-2 font-mono text-slate-600 dark:text-slate-300 max-w-xs truncate">{h.target}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">{h.primaryMetric}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">{h.secondaryMetric}</td>
                      <td className="px-3 py-2 text-emerald-600 dark:text-emerald-400 whitespace-nowrap">{h.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <SharedExportBar
              rows={historyItems.map((h) => ({ ...h }))}
              filename="scan-history"
              title="Scan History"
            />
          </>
        )}
      </section>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 13. Settings (Theme, Request Delay, Secrets Guidance — NO API key inputs)
// ---------------------------------------------------------------------------
interface SettingsPageProps {
  themeMode: 'dark' | 'light';
  onChangeTheme: (mode: 'dark' | 'light') => void;
  requestDelay: number;
  onChangeDelay: (sec: number) => void;
}

export function SettingsPage({
  themeMode,
  onChangeTheme,
  requestDelay,
  onChangeDelay,
}: SettingsPageProps) {
  return (
    <div className="space-y-5 max-w-3xl">
      <div className="rounded-2xl border border-purple-200 dark:border-purple-400/25 bg-gradient-to-r from-purple-50 via-indigo-50/70 to-fuchsia-50 dark:from-purple-600/20 dark:via-indigo-500/12 dark:to-fuchsia-500/12 p-5 shadow-sm">
        <h1 className="text-lg font-bold text-purple-900 dark:text-white">Settings</h1>
        <p className="mt-1 text-xs text-slate-600 dark:text-purple-100/80">
          Workspace appearance, global request throttling, and server-side AI provider setup instructions.
        </p>
      </div>

      <section className="rounded-xl border border-purple-200/70 dark:border-purple-400/20 bg-white/90 dark:bg-[#11182C]/90 p-5 space-y-4 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Interface Theme</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">Switch between vibrant Dark and Light mode.</p>
          </div>
          <div className="inline-flex rounded-lg border border-purple-200 dark:border-purple-400/25 bg-purple-50/60 dark:bg-[#0B1020] p-0.5">
            <button
              type="button"
              onClick={() => onChangeTheme('dark')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-all ${
                themeMode === 'dark' ? 'bg-gradient-to-r from-indigo-500 to-purple-500 text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Moon className="h-3.5 w-3.5" />
              Dark
            </button>
            <button
              type="button"
              onClick={() => onChangeTheme('light')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-all ${
                themeMode === 'light' ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Sun className="h-3.5 w-3.5" />
              Light
            </button>
          </div>
        </div>

        <div className="border-t border-slate-200 dark:border-white/[0.08] pt-4">
          <label className="block text-sm font-semibold text-slate-900 dark:text-white mb-1">
            Global Request Delay: <span className="font-mono tabular-nums text-indigo-600 dark:text-indigo-400">{requestDelay.toFixed(1)}s</span>
          </label>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
            Pause between outbound crawl requests to reduce rate limiting.
          </p>
          <input
            type="range"
            min={0.1}
            max={2.0}
            step={0.1}
            value={requestDelay}
            onChange={(e) => onChangeDelay(Number(e.target.value))}
            className="w-full max-w-sm accent-indigo-600"
          />
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111827] p-5 space-y-3">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
          AI Providers (Server-Side Secrets)
        </h2>
        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
          For security, API keys are never entered or stored in browser forms. Configure any of the 3 supported providers in <strong>Settings → Secrets</strong>:
        </p>
        <ul className="space-y-2 text-xs">
          {[
            { name: 'Google Gemini', env: 'GEMINI_API_KEY' },
            { name: 'GroqCloud', env: 'GROQ_API_KEY' },
            { name: 'OpenRouter', env: 'OPENROUTER_API_KEY' },
          ].map((p) => (
            <li
              key={p.env}
              className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-white/[0.07] bg-slate-50 dark:bg-[#0B0F17] px-3 py-2"
            >
              <span className="flex items-center gap-2 font-medium text-slate-900 dark:text-white">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                {p.name}
              </span>
              <code className="font-mono text-[11px] text-indigo-600 dark:text-indigo-300">{p.env}</code>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
