import { useMemo, useState } from 'react';
import { Filter, Globe2, Layers, Loader2, Upload } from 'lucide-react';
import { SharedExportBar } from '../SharedExportBar';
import { parseUploadedSpreadsheetOrList } from '../exportUtils';
import type { BacklinkRecord, GroupedUrlRow, UniqueDomainRow } from '../../shared/types';

// ---------------------------------------------------------------------------
// 1. Unique Domain Finder
// ---------------------------------------------------------------------------
interface UniqueDomainFinderPageProps {
  backlinks: BacklinkRecord[];
  uniqueDomains: UniqueDomainRow[];
  groupedUrls: GroupedUrlRow[];
  summary: { totalUrls: number; uniqueDomains: number; duplicateDomainUrls: number } | null;
  onGroupDomains: (items: Array<Record<string, string>>) => Promise<void>;
  busy: string | null;
  onNotify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}

export function UniqueDomainFinderPage({
  backlinks,
  uniqueDomains,
  groupedUrls,
  summary,
  onGroupDomains,
  busy,
  onNotify,
}: UniqueDomainFinderPageProps) {
  const [source, setSource] = useState<'paste' | 'upload' | 'session'>('paste');
  const [pasted, setPasted] = useState('');
  const [uploadedItems, setUploadedItems] = useState<Array<Record<string, string>>>([]);
  const [uploadedName, setUploadedName] = useState('');
  const [viewMode, setViewMode] = useState<'unique' | 'all'>('unique');
  const [search, setSearch] = useState('');

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await parseUploadedSpreadsheetOrList(file);
      const items = parsed.urls.map((u) => ({ url: u, anchorText: '', sourceArticleUrl: '', type: '' }));
      setUploadedItems(items);
      setUploadedName(file.name);
      onNotify(`Loaded ${items.length} URLs from ${file.name}`, 'success');
    } catch {
      onNotify('Could not read uploaded file.', 'error');
    }
  };

  const handleRun = async () => {
    let items: Array<Record<string, string>> = [];
    if (source === 'paste') {
      items = pasted
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean)
        .map((u) => ({ url: u, anchorText: '', sourceArticleUrl: '', type: '' }));
    } else if (source === 'upload') {
      items = uploadedItems;
    } else {
      items = backlinks.map((b) => ({
        url: b.backlinkUrl,
        anchorText: b.anchorText,
        sourceArticleUrl: b.sourceArticleUrl,
        type: b.type,
      }));
    }
    if (!items.length) {
      onNotify('Provide at least one URL or extract backlinks first.', 'error');
      return;
    }
    await onGroupDomains(items);
  };

  const filteredUnique = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return uniqueDomains;
    return uniqueDomains.filter(
      (r) =>
        r.rootDomain.toLowerCase().includes(q) ||
        r.representativeUrl.toLowerCase().includes(q) ||
        r.subdomains.toLowerCase().includes(q)
    );
  }, [uniqueDomains, search]);

  const filteredAll = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return groupedUrls;
    return groupedUrls.filter(
      (r) =>
        r.rootDomain.toLowerCase().includes(q) ||
        r.backlinkUrl.toLowerCase().includes(q) ||
        r.anchorText.toLowerCase().includes(q)
    );
  }, [groupedUrls, search]);

  const exportRows =
    viewMode === 'unique'
      ? filteredUnique.map((r) => ({
          'Root Domain': r.rootDomain,
          'Representative URL': r.representativeUrl,
          'Matched URLs': r.matchedUrlsCount,
          'Distinct Page URLs': r.distinctPageUrls,
          Subdomains: r.subdomains,
          Status: r.status,
          'All Matched URLs': r.allMatchedUrls,
        }))
      : filteredAll.map((r) => ({
          'Root Domain': r.rootDomain,
          'Group Order': r.groupOrder,
          'Backlink URL': r.backlinkUrl,
          Host: r.host,
          'Grouping Status': r.groupingStatus,
          'Anchor Text': r.anchorText,
          'Source Article': r.sourceArticleUrl,
          Type: r.type,
        }));

  return (
    <div className="space-y-5">
      {/* Colored Hero Banner */}
      <div className="rounded-2xl border border-cyan-200/80 dark:border-cyan-400/25 bg-gradient-to-r from-cyan-50 via-teal-50/70 to-sky-50 dark:from-cyan-600/20 dark:via-teal-500/12 dark:to-sky-500/10 p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-teal-500 text-white shadow-md shadow-cyan-500/30">
            <Globe2 className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-white">
              Unique Domain Finder
            </h1>
            <p className="text-xs text-slate-600 dark:text-cyan-100/80">
              Multi-level TLD root domain grouping (e.g. .co.uk, .com.pk) with Unique vs All Grouped view.
            </p>
          </div>
        </div>
      </div>

      <section className="rounded-xl border border-cyan-200/70 dark:border-cyan-400/20 bg-white/90 dark:bg-[#11182C]/90 p-5 space-y-4 shadow-sm">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'paste', label: 'Paste URLs' },
              { id: 'upload', label: 'Upload CSV / XLSX / TXT' },
              { id: 'session', label: `Import from Backlink Finder (${backlinks.length})` },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setSource(opt.id)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-all active:scale-[0.98] whitespace-nowrap ${
                source === opt.id
                  ? 'bg-gradient-to-r from-cyan-500 to-teal-500 text-white shadow-md shadow-cyan-500/25'
                  : 'border border-cyan-200 dark:border-cyan-400/20 bg-cyan-50/50 dark:bg-cyan-500/[0.06] text-cyan-800 dark:text-cyan-200 hover:bg-cyan-100/80 dark:hover:bg-cyan-500/[0.12]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {source === 'paste' && (
          <textarea
            rows={5}
            value={pasted}
            onChange={(e) => setPasted(e.target.value)}
            placeholder={'https://blog.example.co.uk/article-1\nhttps://www.example.co.uk/about\nhttps://news.site.com/post'}
            className="w-full rounded-xl border border-cyan-200 dark:border-cyan-400/25 bg-cyan-50/30 dark:bg-[#0B1020] p-3 text-xs font-mono text-slate-900 dark:text-white placeholder-slate-400 focus:border-cyan-500 focus:outline-none"
          />
        )}

        {source === 'upload' && (
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-cyan-300 dark:border-cyan-400/35 bg-cyan-50/40 dark:bg-cyan-500/[0.06] p-6 text-xs font-medium text-cyan-800 dark:text-cyan-200 hover:border-teal-400 transition-colors">
            <Upload className="h-4 w-4 text-cyan-500" />
            <span>
              {uploadedName
                ? `${uploadedName} (${uploadedItems.length} URLs loaded)`
                : 'Choose CSV, Excel, or TXT file'}
            </span>
            <input type="file" accept=".csv,.xlsx,.xls,.txt" className="sr-only" onChange={(e) => void handleFile(e)} />
          </label>
        )}

        {source === 'session' && (
          <p className="text-xs text-slate-600 dark:text-cyan-100/75">
            {backlinks.length > 0
              ? `Ready to group ${backlinks.length} extracted backlink URLs from your current session.`
              : 'No backlinks extracted yet. Run Backlink Finder first or paste/upload URLs.'}
          </p>
        )}

        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => void handleRun()}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-teal-500 px-5 py-2.5 text-xs font-semibold text-white shadow-md shadow-cyan-500/25 hover:from-cyan-400 hover:to-teal-400 active:scale-[0.98] transition-all disabled:opacity-50"
          >
            {busy === 'unique-domains' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Globe2 className="h-3.5 w-3.5" />}
            Group Unique Domains
          </button>
        </div>
      </section>

      {summary && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-cyan-200/80 dark:border-cyan-400/25 bg-gradient-to-br from-cyan-50 to-sky-50 dark:from-cyan-500/15 dark:to-sky-500/5 p-4 shadow-sm">
            <div className="text-xs font-medium text-cyan-700 dark:text-cyan-300">Total Input URLs</div>
            <div className="mt-1 text-2xl font-bold text-cyan-900 dark:text-white font-mono tabular-nums">
              {summary.totalUrls}
            </div>
          </div>
          <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-400/25 bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-500/15 dark:to-teal-500/5 p-4 shadow-sm">
            <div className="text-xs font-medium text-emerald-700 dark:text-emerald-300">Unique Root Domains</div>
            <div className="mt-1 text-2xl font-bold text-emerald-700 dark:text-emerald-300 font-mono tabular-nums">
              {summary.uniqueDomains}
            </div>
          </div>
          <div className="rounded-xl border border-amber-200/80 dark:border-amber-400/25 bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-500/15 dark:to-orange-500/5 p-4 shadow-sm">
            <div className="text-xs font-medium text-amber-700 dark:text-amber-300">Duplicate Domain URLs</div>
            <div className="mt-1 text-2xl font-bold text-amber-700 dark:text-amber-300 font-mono tabular-nums">
              {summary.duplicateDomainUrls}
            </div>
          </div>
        </div>
      )}

      {(uniqueDomains.length > 0 || groupedUrls.length > 0) && (
        <section className="rounded-xl border border-cyan-200/70 dark:border-cyan-400/20 bg-white/90 dark:bg-[#11182C]/90 p-5 shadow-sm">
          <div className="mb-3 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="inline-flex rounded-xl border border-cyan-200/80 dark:border-cyan-400/20 bg-cyan-50/50 dark:bg-[#0B1020] p-1">
              <button
                type="button"
                onClick={() => setViewMode('unique')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
                  viewMode === 'unique'
                    ? 'bg-gradient-to-r from-cyan-500 to-teal-500 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-cyan-700 dark:hover:text-cyan-200'
                }`}
              >
                Unique Domains ({uniqueDomains.length})
              </button>
              <button
                type="button"
                onClick={() => setViewMode('all')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
                  viewMode === 'all'
                    ? 'bg-gradient-to-r from-cyan-500 to-teal-500 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-cyan-700 dark:hover:text-cyan-200'
                }`}
              >
                All Grouped URLs ({groupedUrls.length})
              </button>
            </div>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter domains or URLs..."
              className="w-full sm:w-64 rounded-xl border border-cyan-200 dark:border-cyan-400/25 bg-cyan-50/30 dark:bg-[#0B1020] px-3 py-1.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div className="overflow-x-auto custom-scroll max-h-[420px] rounded-xl border border-cyan-200/60 dark:border-cyan-400/15">
            {viewMode === 'unique' ? (
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-gradient-to-r from-cyan-50 to-teal-50 dark:from-cyan-950/80 dark:to-teal-950/80 text-cyan-800 dark:text-cyan-200 border-b border-cyan-200/70 dark:border-cyan-400/20">
                  <tr>
                    <th className="px-3 py-2.5 font-semibold">Root Domain</th>
                    <th className="px-3 py-2.5 font-semibold">Representative URL</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Matched</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Distinct</th>
                    <th className="px-3 py-2.5 font-semibold">Subdomains</th>
                    <th className="px-3 py-2.5 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-white/[0.05]">
                  {filteredUnique.map((r) => (
                    <tr key={r.rootDomain} className="hover:bg-cyan-50/40 dark:hover:bg-cyan-500/[0.06]">
                      <td className="px-3 py-2 font-mono font-medium text-slate-900 dark:text-white whitespace-nowrap">{r.rootDomain}</td>
                      <td className="px-3 py-2 font-mono text-cyan-700 dark:text-cyan-300 max-w-xs truncate">
                        <a href={r.representativeUrl} target="_blank" rel="noreferrer" className="hover:underline">
                          {r.representativeUrl}
                        </a>
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">{r.matchedUrlsCount}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">{r.distinctPageUrls}</td>
                      <td className="px-3 py-2 text-slate-600 dark:text-slate-400 max-w-[200px] truncate">{r.subdomains || '-'}</td>
                      <td className="px-3 py-2 text-slate-600 dark:text-slate-400 whitespace-nowrap">{r.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-gradient-to-r from-cyan-50 to-teal-50 dark:from-cyan-950/80 dark:to-teal-950/80 text-cyan-800 dark:text-cyan-200 border-b border-cyan-200/70 dark:border-cyan-400/20">
                  <tr>
                    <th className="px-3 py-2.5 font-semibold">Root Domain</th>
                    <th className="px-3 py-2.5 font-semibold text-right">#</th>
                    <th className="px-3 py-2.5 font-semibold">Backlink URL</th>
                    <th className="px-3 py-2.5 font-semibold">Grouping Status</th>
                    <th className="px-3 py-2.5 font-semibold">Type</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-white/[0.05]">
                  {filteredAll.map((r, i) => (
                    <tr key={`${r.backlinkUrl}-${i}`} className="hover:bg-slate-50 dark:hover:bg-white/[0.03]">
                      <td className="px-3 py-2 font-mono text-slate-900 dark:text-white whitespace-nowrap">{r.rootDomain}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-500">{r.groupOrder}</td>
                      <td className="px-3 py-2 font-mono text-indigo-600 dark:text-indigo-300 max-w-sm truncate">{r.backlinkUrl}</td>
                      <td className="px-3 py-2 text-slate-600 dark:text-slate-400 whitespace-nowrap">{r.groupingStatus}</td>
                      <td className="px-3 py-2 text-slate-600 dark:text-slate-400 whitespace-nowrap">{r.type || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <SharedExportBar
            rows={exportRows}
            filename={viewMode === 'unique' ? 'unique-domains' : 'all-grouped-urls'}
            title={viewMode === 'unique' ? 'Unique Domains' : 'All Grouped URLs'}
          />
        </section>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 2. Domain Filtering
// ---------------------------------------------------------------------------
interface DomainFilteringPageProps {
  defaultExcluded: string[];
  onNotify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}

function extractHostForFilter(raw: string): string {
  const s = raw.trim().toLowerCase();
  if (!s) return '';
  try {
    const u = new URL(s.includes('://') ? s : `https://${s}`);
    return u.hostname.replace(/^www\./, '');
  } catch {
    return s.split('/')[0].replace(/^www\./, '');
  }
}

export function DomainFilteringPage({ defaultExcluded, onNotify }: DomainFilteringPageProps) {
  const [rawRows, setRawRows] = useState<Array<Record<string, string>>>([]);
  const [columns, setColumns] = useState<string[]>([]);
  const [selectedCol, setSelectedCol] = useState('');
  const [excludedText, setExcludedText] = useState(defaultExcluded.join('\n'));
  const [allowlistText, setAllowlistText] = useState('');
  const [blocklistText, setBlocklistText] = useState('');
  const [activeTab, setActiveTab] = useState<'useful' | 'filtered'>('useful');
  const [fileName, setFileName] = useState('');

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await parseUploadedSpreadsheetOrList(file);
      if (!parsed.rows.length) {
        onNotify('File is empty.', 'error');
        return;
      }
      const cols = Object.keys(parsed.rows[0]);
      setRawRows(parsed.rows);
      setColumns(cols);
      const bestCol = cols.find((c) => /url|domain|website|site/i.test(c)) || cols[0];
      setSelectedCol(bestCol);
      setFileName(file.name);
      onNotify(`Loaded ${parsed.rows.length} rows from ${file.name}`, 'success');
    } catch {
      onNotify('Failed to parse file.', 'error');
    }
  };

  const { usefulRows, filteredRows } = useMemo(() => {
    if (!rawRows.length || !selectedCol) return { usefulRows: [], filteredRows: [] };
    const excludedList = excludedText
      .split(/\r?\n/)
      .map((l) => l.trim().toLowerCase().replace(/^www\./, ''))
      .filter(Boolean);
    const allowList = allowlistText
      .split(/\r?\n/)
      .map((l) => l.trim().toLowerCase().replace(/^www\./, ''))
      .filter(Boolean);
    const blockList = blocklistText
      .split(/\r?\n/)
      .map((l) => l.trim().toLowerCase().replace(/^www\./, ''))
      .filter(Boolean);

    const useful: Array<Record<string, string>> = [];
    const filtered: Array<Record<string, string>> = [];

    for (const row of rawRows) {
      const host = extractHostForFilter(row[selectedCol] || '');
      const matchesList = (list: string[]) =>
        list.some((suffix) => host === suffix || host.endsWith(`.${suffix}`) || host.includes(suffix));

      if (matchesList(allowList)) {
        useful.push({ ...row, 'Filter Reason': 'Allowlisted' });
      } else if (matchesList(blockList)) {
        filtered.push({ ...row, 'Filter Reason': 'Custom Blocklist' });
      } else if (matchesList(excludedList)) {
        filtered.push({ ...row, 'Filter Reason': 'Excluded Domain' });
      } else {
        useful.push({ ...row, 'Filter Reason': 'Useful' });
      }
    }
    return { usefulRows: useful, filteredRows: filtered };
  }, [rawRows, selectedCol, excludedText, allowlistText, blocklistText]);

  const currentRows = activeTab === 'useful' ? usefulRows : filteredRows;
  const displayCols = currentRows[0] ? Object.keys(currentRows[0]) : [];

  return (
    <div className="space-y-5">
      {/* Colored Hero Banner */}
      <div className="rounded-2xl border border-teal-200/80 dark:border-teal-400/25 bg-gradient-to-r from-teal-50 via-emerald-50/70 to-cyan-50 dark:from-teal-600/20 dark:via-emerald-500/12 dark:to-cyan-500/10 p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 to-emerald-500 text-white shadow-md shadow-teal-500/30">
            <Filter className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-white">Domain Filtering</h1>
            <p className="text-xs text-slate-600 dark:text-teal-100/80">
              Upload any CSV, Excel, or TXT list and separate useful outreach domains from excluded platforms, allowlists, and blocklists.
            </p>
          </div>
        </div>
      </div>

      <section className="rounded-xl border border-teal-200/70 dark:border-teal-400/20 bg-white/90 dark:bg-[#11182C]/90 p-5 space-y-4 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <label className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-teal-300 dark:border-teal-400/35 bg-teal-50/40 dark:bg-teal-500/[0.06] p-4 text-xs font-medium text-teal-800 dark:text-teal-200 hover:border-emerald-400 transition-colors">
            <Upload className="h-4 w-4 text-teal-500" />
            <span>{fileName ? `${fileName} (${rawRows.length} rows)` : 'Upload CSV, XLSX, or TXT domain list'}</span>
            <input type="file" accept=".csv,.xlsx,.xls,.txt" className="sr-only" onChange={(e) => void handleUpload(e)} />
          </label>
          {columns.length > 0 && (
            <div className="sm:w-56">
              <label className="block text-[11px] font-semibold text-teal-700 dark:text-teal-300 mb-1">
                Domain / URL Column
              </label>
              <select
                value={selectedCol}
                onChange={(e) => setSelectedCol(e.target.value)}
                className="w-full rounded-xl border border-teal-200 dark:border-teal-400/25 bg-teal-50/30 dark:bg-[#0B1020] px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-teal-500 focus:outline-none"
              >
                {columns.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold text-amber-700 dark:text-amber-300 mb-1">
              Excluded Domains (Default + Editable)
            </label>
            <textarea
              rows={5}
              value={excludedText}
              onChange={(e) => setExcludedText(e.target.value)}
              className="w-full rounded-xl border border-amber-300/80 dark:border-amber-400/30 bg-amber-50/30 dark:bg-amber-950/20 p-2.5 text-xs font-mono text-slate-900 dark:text-white focus:border-amber-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-emerald-700 dark:text-emerald-300 mb-1">
              Allowlist (Always Keep)
            </label>
            <textarea
              rows={5}
              value={allowlistText}
              onChange={(e) => setAllowlistText(e.target.value)}
              placeholder={'example.org\npartner-site.com'}
              className="w-full rounded-xl border border-emerald-300/80 dark:border-emerald-400/30 bg-emerald-50/30 dark:bg-emerald-950/20 p-2.5 text-xs font-mono text-slate-900 dark:text-white placeholder-slate-400 focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-rose-700 dark:text-rose-300 mb-1">
              Custom Blocklist (Always Remove)
            </label>
            <textarea
              rows={5}
              value={blocklistText}
              onChange={(e) => setBlocklistText(e.target.value)}
              placeholder={'spam-directory.xyz\nlow-quality.net'}
              className="w-full rounded-xl border border-rose-300/80 dark:border-rose-400/30 bg-rose-50/30 dark:bg-rose-950/20 p-2.5 text-xs font-mono text-slate-900 dark:text-white placeholder-slate-400 focus:border-rose-500 focus:outline-none"
            />
          </div>
        </div>
      </section>

      {rawRows.length > 0 && (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-indigo-200/80 dark:border-indigo-400/25 bg-gradient-to-br from-indigo-50 to-blue-50 dark:from-indigo-500/15 dark:to-blue-500/5 p-4 flex items-center gap-3 shadow-sm">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-blue-500 text-white shadow-sm">
                <Layers className="h-4 w-4" />
              </div>
              <div>
                <div className="text-xs font-medium text-indigo-700 dark:text-indigo-300">Total Uploaded</div>
                <div className="text-xl font-bold font-mono tabular-nums text-indigo-900 dark:text-white">{rawRows.length}</div>
              </div>
            </div>
            <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-400/25 bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-500/15 dark:to-teal-500/5 p-4 flex items-center gap-3 shadow-sm">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-500 to-teal-500 text-white shadow-sm">
                <Filter className="h-4 w-4" />
              </div>
              <div>
                <div className="text-xs font-medium text-emerald-700 dark:text-emerald-300">Useful Domains</div>
                <div className="text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-300">{usefulRows.length}</div>
              </div>
            </div>
            <div className="rounded-xl border border-rose-200/80 dark:border-rose-400/25 bg-gradient-to-br from-rose-50 to-orange-50 dark:from-rose-500/15 dark:to-orange-500/5 p-4 flex items-center gap-3 shadow-sm">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-rose-500 to-orange-500 text-white shadow-sm">
                <Filter className="h-4 w-4" />
              </div>
              <div>
                <div className="text-xs font-medium text-rose-700 dark:text-rose-300">Filtered Out</div>
                <div className="text-xl font-bold font-mono tabular-nums text-rose-700 dark:text-rose-300">{filteredRows.length}</div>
              </div>
            </div>
          </div>

          <section className="rounded-xl border border-teal-200/70 dark:border-teal-400/20 bg-white/90 dark:bg-[#11182C]/90 p-5 shadow-sm">
            <div className="mb-3 inline-flex rounded-xl border border-teal-200/80 dark:border-teal-400/20 bg-teal-50/50 dark:bg-[#0B1020] p-1">
              <button
                type="button"
                onClick={() => setActiveTab('useful')}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
                  activeTab === 'useful'
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-emerald-700 dark:hover:text-emerald-300'
                }`}
              >
                Useful Domains ({usefulRows.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('filtered')}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
                  activeTab === 'filtered'
                    ? 'bg-gradient-to-r from-rose-500 to-orange-500 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-rose-700 dark:hover:text-rose-300'
                }`}
              >
                Filtered Out ({filteredRows.length})
              </button>
            </div>

            <div className="overflow-x-auto custom-scroll max-h-[380px] rounded-xl border border-teal-200/60 dark:border-teal-400/15">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-gradient-to-r from-teal-50 to-emerald-50 dark:from-teal-950/80 dark:to-emerald-950/80 text-teal-800 dark:text-teal-200 border-b border-teal-200/70 dark:border-teal-400/20">
                  <tr>
                    {displayCols.map((c) => (
                      <th key={c} className="px-3 py-2.5 font-semibold whitespace-nowrap">{c}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-white/[0.05]">
                  {currentRows.slice(0, 300).map((row, i) => (
                    <tr key={i} className="hover:bg-teal-50/40 dark:hover:bg-teal-500/[0.06]">
                      {displayCols.map((c) => (
                        <td key={c} className="px-3 py-2 font-mono text-slate-700 dark:text-slate-300 max-w-xs truncate">
                          {row[c]}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <SharedExportBar
              rows={currentRows}
              filename={activeTab === 'useful' ? 'useful-domains' : 'filtered-out-domains'}
              title={activeTab === 'useful' ? 'Useful Domains' : 'Filtered Out Domains'}
              label={`Export ${activeTab === 'useful' ? 'Useful' : 'Filtered'}`}
            />
          </section>
        </>
      )}
    </div>
  );
}
