import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { exportRowsToCsv } from '../exportUtils';
import { SharedExportBar } from '../SharedExportBar';
import type {
  ArticleRow,
  BacklinkRecord,
  LiveTableControlState,
  PaginationInfo,
  WorkspacePage,
} from '../../shared/types';

interface BacklinkFinderPageProps {
  paginationInfo: PaginationInfo | null;
  articles: ArticleRow[];
  setArticles: (rows: ArticleRow[]) => void;
  backlinks: BacklinkRecord[];
  verifiedBacklinks: BacklinkRecord[] | null;
  tableState: LiveTableControlState;
  onUpdateTableState: (patch: Partial<LiveTableControlState>) => void;
  onDetectPages: (url: string) => Promise<void>;
  onFetchArticles: (fromPage: number, toPage: number) => Promise<void>;
  onExtractBacklinks: (selectedUrls: string[], workers: number) => Promise<void>;
  onVerifyBacklinks: (workers: number) => Promise<void>;
  onDeleteBacklinks?: (urlsToRemove: string[]) => void;
  onNavigate: (page: WorkspacePage) => void;
  busy: string | null;
  fetchErrors: string[];
  extractErrors: Array<{ url: string; error: string }>;
}

export function BacklinkFinderPage({
  paginationInfo,
  articles,
  setArticles,
  backlinks,
  verifiedBacklinks,
  tableState,
  onUpdateTableState,
  onDetectPages,
  onFetchArticles,
  onExtractBacklinks,
  onVerifyBacklinks,
  onDeleteBacklinks,
  busy,
  fetchErrors,
  extractErrors,
}: BacklinkFinderPageProps) {
  const [categoryUrl, setCategoryUrl] = useState(paginationInfo?.firstUrl || '');
  const [pageFrom, setPageFrom] = useState(1);
  const [pageTo, setPageTo] = useState(3);
  const [workers, setWorkers] = useState(5);
  const [verifyWorkers, setVerifyWorkers] = useState(6);
  const [selectedUrls, setSelectedUrls] = useState<Set<string>>(new Set());

  const selectedArticleUrls = useMemo(
    () => articles.filter((a) => a.select).map((a) => a.articleUrl),
    [articles]
  );

  const filteredBacklinks = useMemo(() => {
    let list = [...backlinks];
    if (tableState.relFilter !== 'all') {
      list = list.filter((b) => b.type === tableState.relFilter);
    }
    if (tableState.search.trim()) {
      const q = tableState.search.trim().toLowerCase();
      list = list.filter(
        (b) =>
          b.backlinkUrl.toLowerCase().includes(q) ||
          b.anchorText.toLowerCase().includes(q) ||
          b.rootDomain.toLowerCase().includes(q)
      );
    }
    if (tableState.dedupMode === 'unique-url') {
      const seen = new Set<string>();
      list = list.filter((b) => {
        if (seen.has(b.backlinkUrl)) return false;
        seen.add(b.backlinkUrl);
        return true;
      });
    } else if (tableState.dedupMode === 'one-per-domain') {
      const seen = new Set<string>();
      list = list.filter((b) => {
        if (seen.has(b.rootDomain)) return false;
        seen.add(b.rootDomain);
        return true;
      });
    }
    if (tableState.sortBy === 'domain') {
      list.sort((a, b) => a.rootDomain.localeCompare(b.rootDomain) * (tableState.sortDir === 'asc' ? 1 : -1));
    } else if (tableState.sortBy === 'type') {
      list.sort((a, b) => a.type.localeCompare(b.type) * (tableState.sortDir === 'asc' ? 1 : -1));
    }
    return list;
  }, [backlinks, tableState]);

  const verifiedCounts = useMemo(() => {
    const out = { live: 0, broken: 0, redirect: 0, uncertain: 0 };
    (verifiedBacklinks || []).forEach((r) => {
      if (r.backlinkStatus === 'Live') out.live += 1;
      else if (r.backlinkStatus === 'Broken') out.broken += 1;
      else if (r.backlinkStatus === 'Redirect') out.redirect += 1;
      else out.uncertain += 1;
    });
    return out;
  }, [verifiedBacklinks]);

  const uniqueDomainsCount = useMemo(
    () => new Set(backlinks.map((b) => b.rootDomain)).size,
    [backlinks]
  );

  return (
    <div className="space-y-5">
      {/* Colored Hero Banner */}
      <div className="rounded-2xl border border-blue-200/80 dark:border-cyan-400/25 bg-gradient-to-r from-blue-50 via-cyan-50/70 to-sky-50 dark:from-blue-600/20 dark:via-cyan-500/12 dark:to-sky-500/10 p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-cyan-500 text-white shadow-md shadow-blue-500/30">
            <Search className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-white">Backlink Finder</h1>
            <p className="text-xs text-slate-600 dark:text-cyan-100/80">
              Category URL do — tool total pages batayega, phir select kar ke sirf asal articles se DoFollow/NoFollow backlinks extract karo.
            </p>
          </div>
        </div>
      </div>

      {/* Step 1: Detect Total Pages */}
      <section className="rounded-xl border border-blue-200/70 dark:border-cyan-400/20 bg-white/90 dark:bg-[#11182C]/90 p-5 space-y-4 shadow-sm">
        <div>
          <h3 className="text-sm font-bold text-blue-700 dark:text-cyan-300">
            1. Category URL &amp; Total Pages
          </h3>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (categoryUrl.trim()) void onDetectPages(categoryUrl.trim());
          }}
          className="flex flex-col sm:flex-row gap-3"
        >
          <input
            type="text"
            value={categoryUrl}
            onChange={(e) => setCategoryUrl(e.target.value)}
            placeholder="https://example.com/category/technology/"
            className="flex-1 rounded-xl border border-blue-200 dark:border-cyan-400/25 bg-blue-50/40 dark:bg-[#0B1020] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={busy === 'detect-pages'}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-500 to-cyan-500 px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-blue-500/25 hover:from-blue-400 hover:to-cyan-400 active:scale-[0.98] transition-all disabled:opacity-50 whitespace-nowrap"
          >
            {busy === 'detect-pages' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Search className="h-4 w-4" />
            )}
            Detect Total Pages
          </button>
        </form>

        {paginationInfo && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 border-t border-slate-200 dark:border-white/[0.08] pt-4 text-xs">
            <div>
              <div className="text-slate-500 dark:text-slate-400">Total Pages Detected</div>
              <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
                {paginationInfo.exact ? paginationInfo.total : `${paginationInfo.total}+`}
              </div>
            </div>
            <div>
              <div className="text-slate-500 dark:text-slate-400">Pagination Mode</div>
              <div className="mt-1 font-medium text-slate-900 dark:text-slate-200 capitalize">
                {paginationInfo.mode}
              </div>
            </div>
            <div>
              <div className="text-slate-500 dark:text-slate-400">Scan Limit</div>
              <div className="mt-1 font-medium text-emerald-600 dark:text-emerald-400">
                Up to 50 pages / 120 articles
              </div>
            </div>
          </div>
        )}

        {!paginationInfo && articles.length === 0 && backlinks.length === 0 && (
          <div className="rounded-lg border border-dashed border-slate-300 dark:border-white/[0.12] bg-slate-50 dark:bg-[#0B0F17] p-4 text-xs text-slate-600 dark:text-slate-400 space-y-2">
            <div className="font-medium text-slate-800 dark:text-slate-200">
              Shuru kaise karein?
            </div>
            <ol className="list-decimal list-inside space-y-1">
              <li>Upar kisi blog category ka URL paste karein aur <strong>Detect Total Pages</strong> dabayein.</li>
              <li>Page range chunein — live progress bar aur <strong>Stop</strong> button ke sath articles jama honge.</li>
              <li>Sirf pasandeeda articles select kar ke external backlinks nikalein aur verify karein.</li>
            </ol>
          </div>
        )}
      </section>

      {/* Step 2: Select Page Range & Fetch Articles */}
      {paginationInfo && (
        <section className="rounded-xl border border-indigo-200/70 dark:border-indigo-400/20 bg-white/90 dark:bg-[#11182C]/90 p-5 space-y-4 shadow-sm">
          <h3 className="text-sm font-bold text-indigo-700 dark:text-indigo-300">
            2. Kitne Pages Scan Karne Hain?
          </h3>
          <div className="grid grid-cols-2 gap-4 max-w-md">
            <div>
              <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                From Page #
              </label>
              <input
                type="number"
                min={1}
                max={paginationInfo.total}
                value={pageFrom}
                onChange={(e) => setPageFrom(Math.max(1, Number(e.target.value) || 1))}
                className="w-full rounded-lg border border-slate-300 dark:border-white/[0.1] bg-slate-50 dark:bg-[#0B0F17] px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                To Page #
              </label>
              <input
                type="number"
                min={pageFrom}
                max={paginationInfo.total}
                value={Math.min(Math.max(pageTo, pageFrom), paginationInfo.total)}
                onChange={(e) => setPageTo(Math.max(pageFrom, Number(e.target.value) || pageFrom))}
                className="w-full rounded-lg border border-slate-300 dark:border-white/[0.1] bg-slate-50 dark:bg-[#0B0F17] px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>
          <button
            type="button"
            disabled={busy === 'fetch-articles'}
            onClick={() =>
              void onFetchArticles(
                pageFrom,
                Math.min(Math.max(pageTo, pageFrom), paginationInfo.total)
              )
            }
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-blue-500 px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-500/25 hover:from-indigo-400 hover:to-blue-400 active:scale-[0.98] transition-all disabled:opacity-50"
          >
            {busy === 'fetch-articles' && <Loader2 className="h-4 w-4 animate-spin" />}
            Fetch Articles from These Pages
          </button>

          {fetchErrors.length > 0 && (
            <div className="space-y-1 text-xs text-amber-600 dark:text-amber-300">
              {fetchErrors.map((err, i) => (
                <div key={i}>{err}</div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Step 3 & 4: Select Articles & Extract Backlinks */}
      {articles.length > 0 && (
        <section className="rounded-xl border border-cyan-200/70 dark:border-cyan-400/20 bg-white/90 dark:bg-[#11182C]/90 p-5 space-y-4 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-cyan-700 dark:text-cyan-300">
                3. Articles Select Karein ({selectedArticleUrls.length} / {articles.length})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Sirf asal article cards jama kiye gaye hain (menu/sidebar excluded).
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setArticles(articles.map((a) => ({ ...a, select: true })))}
                className="rounded-lg border border-cyan-300/80 dark:border-cyan-400/30 bg-cyan-50 dark:bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-800 dark:text-cyan-200 hover:bg-cyan-100 dark:hover:bg-cyan-500/20"
              >
                Select All
              </button>
              <button
                type="button"
                onClick={() => setArticles(articles.map((a) => ({ ...a, select: false })))}
                className="rounded-lg border border-slate-300 dark:border-white/[0.12] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
              >
                Deselect All
              </button>
            </div>
          </div>

          <div className="max-h-72 overflow-y-auto custom-scroll rounded-xl border border-cyan-200/60 dark:border-cyan-400/15">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-gradient-to-r from-blue-50 to-cyan-50 dark:from-blue-950/80 dark:to-cyan-950/80 border-b border-cyan-200/70 dark:border-cyan-400/20 text-blue-800 dark:text-cyan-200">
                <tr>
                  <th className="px-3 py-2.5 w-10">Pick</th>
                  <th className="px-3 py-2.5 w-16">Page</th>
                  <th className="px-3 py-2.5">Title</th>
                  <th className="px-3 py-2.5">Article URL</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                {articles.map((a, idx) => (
                  <tr key={a.articleUrl} className="hover:bg-slate-50 dark:hover:bg-white/[0.03]">
                    <td className="px-3 py-2">
                      <input
                        type="checkbox"
                        checked={a.select}
                        onChange={() =>
                          setArticles(
                            articles.map((item, i) =>
                              i === idx ? { ...item, select: !item.select } : item
                            )
                          )
                        }
                        className="accent-indigo-500"
                      />
                    </td>
                    <td className="px-3 py-2 font-mono tabular-nums text-slate-500">{a.page}</td>
                    <td className="px-3 py-2 text-slate-900 dark:text-slate-100 font-medium max-w-[260px] truncate">
                      {a.title}
                    </td>
                    <td className="px-3 py-2 font-mono text-slate-500 dark:text-slate-400 max-w-[300px] truncate">
                      <a href={a.articleUrl} target="_blank" rel="noopener noreferrer" className="hover:text-indigo-400">
                        {a.articleUrl}
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
            <label className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
              Parallel workers:
              <input
                type="number"
                min={1}
                max={12}
                value={workers}
                onChange={(e) => setWorkers(Math.min(12, Math.max(1, Number(e.target.value) || 5)))}
                className="w-16 rounded-lg border border-slate-300 dark:border-white/[0.1] bg-slate-50 dark:bg-[#0B0F17] px-2 py-1 font-mono text-slate-900 dark:text-white"
              />
            </label>
            <button
              type="button"
              disabled={!selectedArticleUrls.length || busy === 'extract-backlinks'}
              onClick={() => void onExtractBacklinks(selectedArticleUrls, workers)}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-500 via-cyan-500 to-teal-500 px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-cyan-500/25 hover:from-blue-400 hover:via-cyan-400 hover:to-teal-400 active:scale-[0.98] transition-all disabled:opacity-50"
            >
              {busy === 'extract-backlinks' && <Loader2 className="h-4 w-4 animate-spin" />}
              Extract Backlinks from Selected Articles
            </button>
          </div>
        </section>
      )}

      {/* Extracted Backlinks Results */}
      {backlinks.length > 0 && (
        <section className="rounded-xl border border-blue-200/70 dark:border-cyan-400/20 bg-white/90 dark:bg-[#11182C]/90 p-5 space-y-4 shadow-sm">
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="rounded-xl border border-blue-200/80 dark:border-blue-400/25 bg-gradient-to-br from-blue-50 to-sky-50 dark:from-blue-500/15 dark:to-sky-500/5 p-3">
              <div className="text-xs font-medium text-blue-700 dark:text-blue-300">Backlinks Extracted</div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-blue-900 dark:text-white">
                {backlinks.length}
              </div>
            </div>
            <div className="rounded-xl border border-cyan-200/80 dark:border-cyan-400/25 bg-gradient-to-br from-cyan-50 to-teal-50 dark:from-cyan-500/15 dark:to-teal-500/5 p-3">
              <div className="text-xs font-medium text-cyan-700 dark:text-cyan-300">Unique Root Domains</div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-cyan-900 dark:text-white">
                {uniqueDomainsCount}
              </div>
            </div>
            <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-400/25 bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-500/15 dark:to-teal-500/5 p-3">
              <div className="text-xs font-medium text-emerald-700 dark:text-emerald-300">DoFollow</div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                {backlinks.filter((b) => b.type === 'DoFollow').length}
              </div>
            </div>
          </div>

          {/* Filter controls */}
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={tableState.search}
              onChange={(e) => onUpdateTableState({ search: e.target.value })}
              placeholder="Filter domain or anchor text..."
              className="w-56 rounded-xl border border-blue-200 dark:border-cyan-400/25 bg-blue-50/30 dark:bg-[#0B1020] px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:border-cyan-500 focus:outline-none"
            />
            <div className="inline-flex rounded-xl border border-blue-200/80 dark:border-cyan-400/20 bg-blue-50/50 dark:bg-[#0B1020] p-1">
              {(['all', 'DoFollow', 'NoFollow'] as const).map((rel) => (
                <button
                  key={rel}
                  type="button"
                  onClick={() => onUpdateTableState({ relFilter: rel })}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold transition-all ${
                    tableState.relFilter === rel
                      ? 'bg-gradient-to-r from-blue-500 to-cyan-500 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-blue-700 dark:hover:text-cyan-200'
                  }`}
                >
                  {rel === 'all' ? 'All' : rel}
                </button>
              ))}
            </div>
            <select
              value={tableState.dedupMode}
              onChange={(e) =>
                onUpdateTableState({
                  dedupMode: e.target.value as LiveTableControlState['dedupMode'],
                })
              }
              className="rounded-lg border border-slate-300 dark:border-white/[0.1] bg-slate-50 dark:bg-[#0B0F17] px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
            >
              <option value="all">All Backlink Records</option>
              <option value="unique-url">Unique Backlink URLs Only</option>
              <option value="one-per-domain">One per Root Domain</option>
            </select>
          </div>

          {selectedUrls.size > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-indigo-300 dark:border-indigo-400/30 bg-indigo-50/70 dark:bg-indigo-500/10 px-3 py-2 text-xs">
              <span className="font-medium text-indigo-800 dark:text-indigo-200 font-mono tabular-nums">
                {selectedUrls.size} row(s) selected
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const sel = filteredBacklinks.filter((b) => selectedUrls.has(b.backlinkUrl));
                    exportRowsToCsv(
                      sel.map((b) => ({
                        'Backlink URL': b.backlinkUrl,
                        'Root Domain': b.rootDomain,
                        'Anchor Text': b.anchorText,
                        Type: b.type,
                        Status: b.backlinkStatus || '',
                      })),
                      'selected_backlinks'
                    );
                  }}
                  className="rounded-md bg-indigo-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-indigo-500"
                >
                  Export Selected CSV
                </button>
                {onDeleteBacklinks && (
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteBacklinks(Array.from(selectedUrls));
                      setSelectedUrls(new Set());
                    }}
                    className="inline-flex items-center gap-1 rounded-md bg-rose-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-rose-500"
                  >
                    <Trash2 className="h-3 w-3" />
                    Remove Selected
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedUrls(new Set())}
                  className="rounded-md border border-slate-300 dark:border-white/[0.12] px-2.5 py-1 text-[11px] text-slate-700 dark:text-slate-300"
                >
                  Clear
                </button>
              </div>
            </div>
          )}

          <div className="overflow-x-auto custom-scroll rounded-xl border border-blue-200/60 dark:border-cyan-400/15 max-h-96">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-gradient-to-r from-blue-50 to-cyan-50 dark:from-blue-950/80 dark:to-cyan-950/80 border-b border-blue-200/70 dark:border-cyan-400/20 text-blue-800 dark:text-cyan-200">
                <tr>
                  <th className="px-3 py-2.5 w-9">
                    <input
                      type="checkbox"
                      aria-label="Select all visible backlinks"
                      checked={
                        filteredBacklinks.length > 0 &&
                        filteredBacklinks.every((b) => selectedUrls.has(b.backlinkUrl))
                      }
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedUrls(new Set(filteredBacklinks.map((b) => b.backlinkUrl)));
                        } else {
                          setSelectedUrls(new Set());
                        }
                      }}
                      className="accent-indigo-500"
                    />
                  </th>
                  <th className="px-3 py-2.5">Root Domain</th>
                  <th className="px-3 py-2.5">Backlink URL</th>
                  <th className="px-3 py-2.5">Anchor Text</th>
                  <th className="px-3 py-2.5">Type</th>
                  <th className="px-3 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                {filteredBacklinks.map((b, i) => {
                  const checked = selectedUrls.has(b.backlinkUrl);
                  return (
                    <tr
                      key={`${b.backlinkUrl}-${i}`}
                      className={`hover:bg-slate-50 dark:hover:bg-white/[0.03] ${
                        checked ? 'bg-indigo-50/50 dark:bg-indigo-500/8' : ''
                      }`}
                    >
                      <td className="px-3 py-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            setSelectedUrls((prev) => {
                              const next = new Set(prev);
                              if (next.has(b.backlinkUrl)) next.delete(b.backlinkUrl);
                              else next.add(b.backlinkUrl);
                              return next;
                            });
                          }}
                          className="accent-indigo-500"
                        />
                      </td>
                      <td className="px-3 py-2 font-mono font-medium text-slate-900 dark:text-white whitespace-nowrap">
                        {b.rootDomain}
                      </td>
                      <td className="px-3 py-2 max-w-[260px] truncate font-mono text-slate-500 dark:text-slate-400">
                        <a href={b.backlinkUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-indigo-400">
                          {b.backlinkUrl}
                          <ExternalLink className="h-3 w-3 shrink-0" />
                        </a>
                      </td>
                      <td className="px-3 py-2 max-w-[200px] truncate text-slate-700 dark:text-slate-200">
                        {b.anchorText}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap">
                        <span className={b.type === 'DoFollow' ? 'text-emerald-600 dark:text-emerald-400 font-medium' : 'text-slate-500'}>
                          {b.type}
                        </span>
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap text-slate-500 dark:text-slate-400">
                        {b.backlinkStatus ? `${b.backlinkStatus} (${b.httpStatusCode || '-'})` : 'Not checked'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <SharedExportBar
            rows={filteredBacklinks.map((b) => ({
              'Backlink URL': b.backlinkUrl,
              'Anchor Text': b.anchorText,
              'Source Article URL': b.sourceArticleUrl,
              Type: b.type,
              'Target Domain': b.targetDomain,
              'Root Domain': b.rootDomain,
              'Article Title': b.articleTitle,
              Context: b.context,
              Status: b.backlinkStatus || '',
              'HTTP Code': b.httpStatusCode || '',
            }))}
            filename="extracted_backlink_urls"
            title="Extracted Backlinks"
            label="Export Extracted Backlinks"
          />
        </section>
      )}

      {/* Live Backlink Verification */}
      {backlinks.length > 0 && (
        <section className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111827] p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-indigo-400" />
                Live Backlink Verification (Live / Broken / Redirect)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Unique backlink URLs ki live HTTP availability verify karein.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={1}
                max={16}
                value={verifyWorkers}
                onChange={(e) => setVerifyWorkers(Math.min(16, Math.max(1, Number(e.target.value) || 6)))}
                className="w-16 rounded-lg border border-slate-300 dark:border-white/[0.1] bg-slate-50 dark:bg-[#0B0F17] px-2 py-1.5 text-xs font-mono text-slate-900 dark:text-white"
              />
              <button
                type="button"
                disabled={busy === 'verify-backlinks'}
                onClick={() => void onVerifyBacklinks(verifyWorkers)}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-4 py-2 text-xs font-semibold text-white shadow-md shadow-emerald-500/25 hover:from-emerald-400 hover:to-teal-400 active:scale-[0.98] transition-all disabled:opacity-50 whitespace-nowrap"
              >
                {busy === 'verify-backlinks' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                )}
                Verify Live Backlinks
              </button>
            </div>
          </div>

          {verifiedBacklinks && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center text-xs">
                <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 p-3">
                  <div className="text-emerald-700 dark:text-emerald-300">Live</div>
                  <div className="font-mono text-xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-200">
                    {verifiedCounts.live}
                  </div>
                </div>
                <div className="rounded-lg border border-rose-500/25 bg-rose-500/10 p-3">
                  <div className="text-rose-700 dark:text-rose-300">Broken</div>
                  <div className="font-mono text-xl font-semibold tabular-nums text-rose-700 dark:text-rose-200">
                    {verifiedCounts.broken}
                  </div>
                </div>
                <div className="rounded-lg border border-amber-500/25 bg-amber-500/10 p-3">
                  <div className="text-amber-700 dark:text-amber-300">Redirect</div>
                  <div className="font-mono text-xl font-semibold tabular-nums text-amber-700 dark:text-amber-200">
                    {verifiedCounts.redirect}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-300 dark:border-white/[0.1] bg-slate-100 dark:bg-white/[0.04] p-3">
                  <div className="text-slate-600 dark:text-slate-400">Uncertain</div>
                  <div className="font-mono text-xl font-semibold tabular-nums text-slate-900 dark:text-white">
                    {verifiedCounts.uncertain}
                  </div>
                </div>
              </div>
              <SharedExportBar
                rows={verifiedBacklinks.map((r) => ({
                  'Backlink URL': r.backlinkUrl,
                  Status: r.backlinkStatus || '',
                  'HTTP Code': r.httpStatusCode || '',
                  'Final URL': r.finalUrl || '',
                  'Response (ms)': r.responseTimeMs || '',
                  Note: r.verificationNote || '',
                }))}
                filename="live_verification_results"
                title="Live Verification Report"
                label="Export Live Verification Report"
              />
            </>
          )}
        </section>
      )}

      {extractErrors.length > 0 && (
        <details className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-800 dark:text-amber-200">
          <summary className="cursor-pointer font-medium">
            Article Scan Warnings ({extractErrors.length})
          </summary>
          <ul className="mt-2 space-y-1 font-mono">
            {extractErrors.map((e, idx) => (
              <li key={idx}>
                {e.url}: {e.error}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
