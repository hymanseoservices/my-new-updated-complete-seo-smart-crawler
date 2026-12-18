import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Loader2, Mail, Sparkles, Trash2, Upload } from 'lucide-react';
import { SharedExportBar } from '../SharedExportBar';
import { exportRowsToCsv, parseUploadedSpreadsheetOrList } from '../exportUtils';
import type {
  BacklinkRecord,
  EmailExtractionRow,
  EmailFilterSpreadsheetRow,
  LiveTableControlState,
  UniqueDomainRow,
} from '../../shared/types';

// ---------------------------------------------------------------------------
// 9. Deep Email Extraction V21/V22
// ---------------------------------------------------------------------------
interface EmailExtractionPageProps {
  backlinks: BacklinkRecord[];
  uniqueDomains: UniqueDomainRow[];
  emailRows: EmailExtractionRow[];
  tableState: LiveTableControlState;
  onUpdateTableState: (patch: Partial<LiveTableControlState>) => void;
  onExtractEmails: (
    urls: string[],
    opts: { maxPages: number; deepScan: boolean; workers: number }
  ) => Promise<void>;
  onDeleteEmailRows?: (websitesToRemove: string[]) => void;
  busy: string | null;
  onNotify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}

export function EmailExtractionPage({
  backlinks,
  uniqueDomains,
  emailRows,
  tableState,
  onUpdateTableState,
  onExtractEmails,
  onDeleteEmailRows,
  busy,
  onNotify,
}: EmailExtractionPageProps) {
  const [source, setSource] = useState<'manual' | 'backlinks' | 'unique' | 'upload'>('manual');
  const [manualText, setManualText] = useState('');
  const [uploadedUrls, setUploadedUrls] = useState<string[]>([]);
  const [deepScan, setDeepScan] = useState(true);
  const [maxPages, setMaxPages] = useState(6);
  const [workers, setWorkers] = useState(2);
  const [expandedSite, setExpandedSite] = useState<string | null>(null);
  const [selectedWebsites, setSelectedWebsites] = useState<Set<string>>(new Set());

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const parsed = await parseUploadedSpreadsheetOrList(file);
    setUploadedUrls(parsed.urls);
    onNotify(`Loaded ${parsed.urls.length} websites from ${file.name}`, 'success');
  };

  const handleRun = async () => {
    let urls: string[] = [];
    if (source === 'manual') {
      urls = manualText.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    } else if (source === 'backlinks') {
      urls = Array.from(new Set(backlinks.map((b) => b.rootDomain).filter(Boolean))).map((d) => `https://${d}`);
    } else if (source === 'unique') {
      urls = uniqueDomains.map((u) => u.representativeUrl || `https://${u.rootDomain}`);
    } else {
      urls = uploadedUrls;
    }
    if (!urls.length) {
      onNotify('Provide at least one website URL.', 'error');
      return;
    }
    await onExtractEmails(urls.slice(0, 60), { maxPages, deepScan, workers });
  };

  const filtered = useMemo(() => {
    let rows = [...emailRows];
    if (tableState.onlyWithEmails) rows = rows.filter((r) => r.emailCount > 0);
    if (tableState.onlySameDomain) rows = rows.filter((r) => r.sameDomainCount > 0);
    if (tableState.onlyGmail) rows = rows.filter((r) => r.freeMailCount > 0);
    if (tableState.hideVendors) rows = rows.filter((r) => !/vendor|reseller|agency/i.test(r.vendorSignals || r.siteType));
    if (tableState.search.trim()) {
      const q = tableState.search.toLowerCase();
      rows = rows.filter(
        (r) =>
          r.website.toLowerCase().includes(q) ||
          r.bestEmail.toLowerCase().includes(q) ||
          r.sameDomainEmailsAll.toLowerCase().includes(q) ||
          r.siteType.toLowerCase().includes(q)
      );
    }
    if (tableState.sortBy) {
      const dir = tableState.sortDir === 'asc' ? 1 : -1;
      rows.sort((a, b) => {
        if (tableState.sortBy === 'emails') return (a.emailCount - b.emailCount) * dir;
        if (tableState.sortBy === 'same') return (a.sameDomainCount - b.sameDomainCount) * dir;
        if (tableState.sortBy === 'pages') return (a.pagesScanned - b.pagesScanned) * dir;
        return a.website.localeCompare(b.website) * dir;
      });
    }
    return rows;
  }, [emailRows, tableState]);

  const totalEmails = emailRows.reduce((s, r) => s + r.emailCount, 0);
  const sitesWithEmails = emailRows.filter((r) => r.emailCount > 0).length;
  const hiddenCount = emailRows.reduce((s, r) => s + r.hiddenObfuscatedCount, 0);

  return (
    <div className="space-y-5">
      {/* Colored Hero Banner */}
      <div className="rounded-2xl border border-sky-200/80 dark:border-sky-400/25 bg-gradient-to-r from-sky-50 via-indigo-50/70 to-blue-50 dark:from-sky-600/20 dark:via-indigo-500/12 dark:to-blue-500/10 p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white shadow-md shadow-sky-500/30">
            <Mail className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-white">Deep Email Extraction</h1>
            <p className="text-xs text-slate-600 dark:text-sky-100/80">
              Multi-page contact crawl with Cloudflare/obfuscation decode, same-domain role bucketing, Gmail detection, and vendor signals.
            </p>
          </div>
        </div>
      </div>

      <section className="rounded-xl border border-sky-200/70 dark:border-sky-400/20 bg-white/90 dark:bg-[#11182C]/90 p-5 space-y-4 shadow-sm">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'manual', label: 'Enter Websites' },
              { id: 'backlinks', label: `From Backlink Finder (${backlinks.length})` },
              { id: 'unique', label: `From Unique Domains (${uniqueDomains.length})` },
              { id: 'upload', label: 'Upload CSV / XLSX / TXT' },
            ] as const
          ).map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSource(s.id)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-all active:scale-[0.98] whitespace-nowrap ${
                source === s.id
                  ? 'bg-gradient-to-r from-sky-500 to-indigo-600 text-white shadow-md shadow-sky-500/25'
                  : 'border border-sky-200 dark:border-sky-400/20 bg-sky-50/50 dark:bg-sky-500/[0.06] text-sky-800 dark:text-sky-200 hover:bg-sky-100/70 dark:hover:bg-sky-500/[0.12]'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {source === 'manual' && (
          <textarea
            rows={4}
            value={manualText}
            onChange={(e) => setManualText(e.target.value)}
            placeholder={'https://example.com\nhttps://techblog.org'}
            className="w-full rounded-xl border border-sky-200 dark:border-sky-400/25 bg-sky-50/30 dark:bg-[#0B1020] p-3 text-xs font-mono text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
          />
        )}

        {source === 'upload' && (
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-sky-300 dark:border-sky-400/35 bg-sky-50/40 dark:bg-sky-500/[0.06] p-5 text-xs font-medium text-sky-800 dark:text-sky-200">
            <Upload className="h-4 w-4 text-sky-500" />
            <span>{uploadedUrls.length ? `${uploadedUrls.length} websites ready` : 'Upload CSV, XLSX, or TXT'}</span>
            <input type="file" accept=".csv,.xlsx,.xls,.txt" className="sr-only" onChange={(e) => void handleUpload(e)} />
          </label>
        )}

        <div className="flex flex-wrap items-center gap-5 text-xs text-slate-700 dark:text-slate-300">
          <label className="inline-flex items-center gap-2">
            <input type="checkbox" checked={deepScan} onChange={(e) => setDeepScan(e.target.checked)} className="accent-sky-600" />
            Deep scan contact/about/editorial pages
          </label>
          <label className="inline-flex items-center gap-2">
            Max pages:
            <input
              type="number"
              min={1}
              max={20}
              value={maxPages}
              onChange={(e) => setMaxPages(Math.min(20, Math.max(1, Number(e.target.value) || 6)))}
              className="w-16 rounded-lg border border-sky-200 dark:border-sky-400/25 bg-sky-50/30 dark:bg-[#0B1020] px-2 py-1 font-mono tabular-nums"
            />
          </label>
          <label className="inline-flex items-center gap-2">
            Workers:
            <input
              type="number"
              min={1}
              max={6}
              value={workers}
              onChange={(e) => setWorkers(Math.min(6, Math.max(1, Number(e.target.value) || 2)))}
              className="w-16 rounded-lg border border-sky-200 dark:border-sky-400/25 bg-sky-50/30 dark:bg-[#0B1020] px-2 py-1 font-mono tabular-nums"
            />
          </label>
        </div>

        <button
          type="button"
          disabled={busy !== null}
          onClick={() => void handleRun()}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 px-5 py-2.5 text-xs font-semibold text-white shadow-md shadow-sky-500/25 hover:from-sky-400 hover:to-indigo-500 active:scale-[0.98] transition-all disabled:opacity-50"
        >
          {busy === 'extract-emails' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Mail className="h-3.5 w-3.5" />}
          Start Email Extraction (up to 60 sites)
        </button>

        {emailRows.length === 0 && (
          <div className="rounded-xl border border-dashed border-sky-300/70 dark:border-sky-400/25 bg-sky-50/40 dark:bg-sky-500/[0.05] p-4 text-xs text-sky-900 dark:text-sky-200/85">
            Tip: Websites paste karein, CSV/Excel upload karein, ya session domains use karein — batch scan ke dauran upar live progress bar aur Stop button dikhega.
          </div>
        )}
      </section>

      {emailRows.length > 0 && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-sky-200/80 dark:border-sky-400/25 bg-gradient-to-br from-sky-50 to-blue-50 dark:from-sky-500/15 dark:to-blue-500/5 p-4 shadow-sm">
              <div className="text-xs font-medium text-sky-700 dark:text-sky-300">Sites Scanned</div>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-sky-900 dark:text-white">{emailRows.length}</div>
            </div>
            <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-400/25 bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-500/15 dark:to-teal-500/5 p-4 shadow-sm">
              <div className="text-xs font-medium text-emerald-700 dark:text-emerald-300">Sites With Emails</div>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-300">{sitesWithEmails}</div>
            </div>
            <div className="rounded-xl border border-indigo-200/80 dark:border-indigo-400/25 bg-gradient-to-br from-indigo-50 to-violet-50 dark:from-indigo-500/15 dark:to-violet-500/5 p-4 shadow-sm">
              <div className="text-xs font-medium text-indigo-700 dark:text-indigo-300">Total Emails</div>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-indigo-700 dark:text-indigo-300">{totalEmails}</div>
            </div>
            <div className="rounded-xl border border-amber-200/80 dark:border-amber-400/25 bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-500/15 dark:to-orange-500/5 p-4 shadow-sm">
              <div className="text-xs font-medium text-amber-700 dark:text-amber-300">Obfuscated Decoded</div>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-300">{hiddenCount}</div>
            </div>
          </div>

          <section className="rounded-xl border border-sky-200/70 dark:border-sky-400/20 bg-white/90 dark:bg-[#11182C]/90 p-5 space-y-3 shadow-sm">
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-700 dark:text-slate-300">
              <label className="inline-flex items-center gap-1.5">
                <input type="checkbox" checked={tableState.onlyWithEmails} onChange={(e) => onUpdateTableState({ onlyWithEmails: e.target.checked })} className="accent-indigo-600" />
                Only with emails
              </label>
              <label className="inline-flex items-center gap-1.5">
                <input type="checkbox" checked={tableState.onlySameDomain} onChange={(e) => onUpdateTableState({ onlySameDomain: e.target.checked })} className="accent-indigo-600" />
                Same domain
              </label>
              <label className="inline-flex items-center gap-1.5">
                <input type="checkbox" checked={tableState.onlyGmail} onChange={(e) => onUpdateTableState({ onlyGmail: e.target.checked })} className="accent-indigo-600" />
                Gmail / Free
              </label>
              <label className="inline-flex items-center gap-1.5">
                <input type="checkbox" checked={tableState.hideVendors} onChange={(e) => onUpdateTableState({ hideVendors: e.target.checked })} className="accent-indigo-600" />
                Hide vendor sites
              </label>
              <input
                type="text"
                value={tableState.search}
                onChange={(e) => onUpdateTableState({ search: e.target.value })}
                placeholder="Search site or email..."
                className="ml-auto rounded-lg border border-slate-300 dark:border-white/[0.1] bg-slate-50 dark:bg-[#0B0F17] px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
              />
            </div>

            {selectedWebsites.size > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-indigo-300 dark:border-indigo-400/30 bg-indigo-50/70 dark:bg-indigo-500/10 px-3 py-2 text-xs">
                <span className="font-medium text-indigo-800 dark:text-indigo-200 font-mono tabular-nums">
                  {selectedWebsites.size} website(s) selected
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const sel = filtered.filter((r) => selectedWebsites.has(r.website));
                      exportRowsToCsv(
                        sel.map((r) => ({
                          Website: r.website,
                          'Best Email': r.bestEmail,
                          'Same Domain Emails': r.sameDomainEmailsAll,
                          'Gmail / Free': r.gmailFreeEmails,
                        })),
                        'selected-email-sites'
                      );
                    }}
                    className="rounded-md bg-indigo-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-indigo-500"
                  >
                    Export Selected CSV
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const list = filtered
                        .filter((r) => selectedWebsites.has(r.website) && r.bestEmail)
                        .map((r) => r.bestEmail)
                        .join('\n');
                      if (list) {
                        await navigator.clipboard.writeText(list).catch(() => {});
                        onNotify('Selected best emails copied.', 'success');
                      }
                    }}
                    className="rounded-md border border-slate-300 dark:border-white/[0.12] px-2.5 py-1 text-[11px] text-slate-700 dark:text-slate-200"
                  >
                    Copy Best Emails
                  </button>
                  {onDeleteEmailRows && (
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteEmailRows(Array.from(selectedWebsites));
                        setSelectedWebsites(new Set());
                      }}
                      className="inline-flex items-center gap-1 rounded-md bg-rose-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-rose-500"
                    >
                      <Trash2 className="h-3 w-3" />
                      Remove Selected
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setSelectedWebsites(new Set())}
                    className="rounded-md border border-slate-300 dark:border-white/[0.12] px-2.5 py-1 text-[11px] text-slate-700 dark:text-slate-300"
                  >
                    Clear
                  </button>
                </div>
              </div>
            )}

            <div className="overflow-x-auto custom-scroll max-h-[420px] rounded-xl border border-sky-200/60 dark:border-sky-400/15">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-gradient-to-r from-sky-50 to-indigo-50 dark:from-sky-950/80 dark:to-indigo-950/80 text-sky-800 dark:text-sky-200 border-b border-sky-200/70 dark:border-sky-400/20">
                  <tr>
                    <th className="px-3 py-2 w-9">
                      <input
                        type="checkbox"
                        aria-label="Select all visible websites"
                        checked={filtered.length > 0 && filtered.every((r) => selectedWebsites.has(r.website))}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedWebsites(new Set(filtered.map((r) => r.website)));
                          } else {
                            setSelectedWebsites(new Set());
                          }
                        }}
                        className="accent-indigo-600"
                      />
                    </th>
                    <th className="px-3 py-2 font-medium">Website</th>
                    <th className="px-3 py-2 font-medium">Best Email</th>
                    <th className="px-3 py-2 font-medium text-right">Same</th>
                    <th className="px-3 py-2 font-medium text-right">Gmail</th>
                    <th className="px-3 py-2 font-medium">Type</th>
                    <th className="px-3 py-2 font-medium text-right">Pages</th>
                    <th className="px-3 py-2 font-medium">Log</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-white/[0.05]">
                  {filtered.map((r) => {
                    const checked = selectedWebsites.has(r.website);
                    return (
                      <tr
                        key={r.website}
                        className={`hover:bg-slate-50 dark:hover:bg-white/[0.03] ${
                          checked ? 'bg-indigo-50/50 dark:bg-indigo-500/8' : ''
                        }`}
                      >
                        <td className="px-3 py-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => {
                              setSelectedWebsites((prev) => {
                                const next = new Set(prev);
                                if (next.has(r.website)) next.delete(r.website);
                                else next.add(r.website);
                                return next;
                              });
                            }}
                            className="accent-indigo-600"
                          />
                        </td>
                        <td className="px-3 py-2 font-mono text-slate-900 dark:text-white max-w-[200px] truncate">{r.rootDomain}</td>
                        <td className="px-3 py-2 font-mono text-emerald-600 dark:text-emerald-400">{r.bestEmail || '-'}</td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums">{r.sameDomainCount}</td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums">{r.freeMailCount}</td>
                        <td className="px-3 py-2 text-slate-600 dark:text-slate-400 max-w-[160px] truncate">{r.siteType || r.status}</td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums">{r.pagesScanned}</td>
                        <td className="px-3 py-2">
                          <button
                            type="button"
                            onClick={() => setExpandedSite(expandedSite === r.website ? null : r.website)}
                            className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 hover:underline"
                          >
                            {expandedSite === r.website ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                            Log
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {expandedSite && (
              <div className="rounded-lg border border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-[#0B0F17] p-3 text-[11px] font-mono text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                {emailRows.find((r) => r.website === expandedSite)?.pageLog || 'No page log available.'}
              </div>
            )}

            <SharedExportBar
              rows={filtered.map((r) => ({
                Website: r.website,
                'Best Email': r.bestEmail,
                'Same Domain Emails': r.sameDomainEmailsAll,
                'Gmail / Free': r.gmailFreeEmails,
                'Other Domain': r.otherDomainEmails,
                'Info': r.infoEmails,
                'Admin': r.adminEmails,
                'Sales': r.salesEmails,
                'Names': r.namesEmails,
                'Vendor Signals': r.vendorSignals,
                'Site Type': r.siteType,
                'Pages Scanned': r.pagesScanned,
              }))}
              filename="deep-email-extraction"
              title="Deep Email Extraction"
            />
          </section>
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 10. Email Filter Spreadsheet (Persistent SQLite Cell Selection)
// ---------------------------------------------------------------------------
interface EmailFiltersPageProps {
  emailRows: EmailExtractionRow[];
  spreadsheetRows: EmailFilterSpreadsheetRow[];
  setSpreadsheetRows: (rows: EmailFilterSpreadsheetRow[]) => void;
  onNotify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}

function splitEmailList(raw: string): string[] {
  return raw
    .split(/[;,\s]+/)
    .map((e) => e.trim().toLowerCase())
    .filter((e) => e.includes('@'));
}

function hashRowsKey(rows: EmailFilterSpreadsheetRow[]): string {
  const sig = rows.map((r) => `${r.website}:${r.highPriority.join(',')}`).join('|');
  let h = 2166136261;
  for (let i = 0; i < sig.length; i++) {
    h ^= sig.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `ef-${(h >>> 0).toString(16)}`;
}

export function EmailFiltersPage({
  emailRows,
  spreadsheetRows,
  setSpreadsheetRows,
  onNotify,
}: EmailFiltersPageProps) {
  const [selectedSet, setSelectedSet] = useState<Set<string>>(new Set());
  const [analyzing, setAnalyzing] = useState(false);

  const fileHash = useMemo(() => hashRowsKey(spreadsheetRows), [spreadsheetRows]);

  useEffect(() => {
    if (!spreadsheetRows.length) return;
    let active = true;
    fetch(`/api/seo/email-filter-selections/${encodeURIComponent(fileHash)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { events?: Array<{ website: string; email: string; action: string }> } | null) => {
        if (!active || !data?.events) return;
        const next = new Set<string>();
        for (const ev of data.events) {
          const key = `${ev.website}::${ev.email}`;
          if (ev.action === 'select') next.add(key);
          else next.delete(key);
        }
        setSelectedSet(next);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [fileHash, spreadsheetRows.length]);

  const handleImportSession = () => {
    if (!emailRows.length) {
      onNotify('Run Email Extraction first or upload a spreadsheet.', 'error');
      return;
    }
    const built: EmailFilterSpreadsheetRow[] = emailRows.map((r, i) => {
      const high = Array.from(new Set([r.bestEmail, ...splitEmailList(r.sameDomainEmailsAll)].filter(Boolean)));
      const low = Array.from(new Set([...splitEmailList(r.gmailFreeEmails), ...splitEmailList(r.otherDomainEmails)]));
      return {
        rowId: i + 1,
        website: r.website,
        websiteType: r.siteType || 'Unclassified',
        publishing: r.vendorSignals ? 'Vendor Signal' : 'Editorial / General',
        evidence: r.vendorSignals || r.status,
        highPriority: high,
        lowPriority: low,
      };
    });
    setSpreadsheetRows(built);
    onNotify(`Imported ${built.length} websites into Email Filter Spreadsheet.`, 'success');
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const parsed = await parseUploadedSpreadsheetOrList(file);
    const built: EmailFilterSpreadsheetRow[] = parsed.rows.map((row, idx) => {
      const website = row.Website || row.website || row.URL || row.url || Object.values(row)[0] || '';
      const all = Object.values(row).flatMap((v) => splitEmailList(String(v)));
      const domain = website.replace(/^https?:\/\/(www\.)?/i, '').split('/')[0].toLowerCase();
      const high = all.filter((em) => domain && em.endsWith(domain));
      const low = all.filter((em) => !high.includes(em));
      return {
        rowId: idx + 1,
        website,
        websiteType: row['Site Type'] || 'Unclassified',
        publishing: row['Vendor Signals'] ? 'Vendor Signal' : 'Standard',
        evidence: row['Vendor Signals'] || '',
        highPriority: Array.from(new Set(high)),
        lowPriority: Array.from(new Set(low)),
      };
    });
    setSpreadsheetRows(built);
    onNotify(`Loaded ${built.length} rows from ${file.name}`, 'success');
  };

  const handleAnalyzeCategories = async () => {
    if (!spreadsheetRows.length) return;
    setAnalyzing(true);
    try {
      const res = await fetch('/api/seo/email-filter-analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ urls: spreadsheetRows.map((r) => r.website).slice(0, 30) }),
      });
      const data = (await res.json()) as {
        categories?: Record<string, { websiteType: string; publishing: string; evidence: string }>;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || 'Analysis failed.');
      const cats = data.categories || {};
      setSpreadsheetRows(
        spreadsheetRows.map((r) =>
          cats[r.website]
            ? {
                ...r,
                websiteType: cats[r.website].websiteType,
                publishing: cats[r.website].publishing,
                evidence: cats[r.website].evidence,
              }
            : r
        )
      );
      onNotify('Website categories analyzed.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Category analysis failed.', 'error');
    } finally {
      setAnalyzing(false);
    }
  };

  const toggleCell = async (website: string, email: string) => {
    const key = `${website}::${email}`;
    const wasSelected = selectedSet.has(key);
    const next = new Set(selectedSet);
    if (wasSelected) next.delete(key);
    else next.add(key);
    setSelectedSet(next);
    try {
      await fetch('/api/seo/email-filter-selections', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileHash, website, email, action: wasSelected ? 'unselect' : 'select' }),
      });
    } catch {
      // keep optimistic UI
    }
  };

  const selectedExportRows = useMemo(() => {
    const out: Array<Record<string, unknown>> = [];
    for (const r of spreadsheetRows) {
      for (const em of [...r.highPriority, ...r.lowPriority]) {
        if (selectedSet.has(`${r.website}::${em}`)) {
          out.push({
            Website: r.website,
            'Website Type': r.websiteType,
            Email: em,
            Priority: r.highPriority.includes(em) ? 'High' : 'Low',
          });
        }
      }
    }
    return out;
  }, [spreadsheetRows, selectedSet]);

  return (
    <div className="space-y-5">
      {/* Colored Hero Banner */}
      <div className="rounded-2xl border border-emerald-200/80 dark:border-emerald-400/25 bg-gradient-to-r from-emerald-50 via-cyan-50/70 to-teal-50 dark:from-emerald-600/20 dark:via-cyan-500/12 dark:to-teal-500/10 p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-cyan-500 text-white shadow-md shadow-emerald-500/30">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-white">Email Filter Spreadsheet</h1>
            <p className="text-xs text-slate-600 dark:text-emerald-100/80">
              Click any email cell to toggle persistent green selection (saved to SQLite) and export curated outreach lists.
            </p>
          </div>
        </div>
      </div>

      <section className="rounded-xl border border-emerald-200/70 dark:border-emerald-400/20 bg-white/90 dark:bg-[#11182C]/90 p-5 flex flex-wrap items-center gap-3 shadow-sm">
        <button
          type="button"
          onClick={handleImportSession}
          className="rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 px-4 py-2 text-xs font-semibold text-white shadow-md shadow-indigo-500/25 hover:from-indigo-400 hover:to-violet-500 active:scale-[0.98] transition-all"
        >
          Import from Email Extraction ({emailRows.length})
        </button>
        <label className="cursor-pointer inline-flex items-center gap-2 rounded-xl border border-sky-300/80 dark:border-sky-400/30 bg-sky-50 dark:bg-sky-500/10 px-4 py-2 text-xs font-semibold text-sky-700 dark:text-sky-200 hover:bg-sky-100 dark:hover:bg-sky-500/20 active:scale-[0.98] transition-all">
          <Upload className="h-3.5 w-3.5" />
          Upload CSV / Excel
          <input type="file" accept=".csv,.xlsx,.xls" className="sr-only" onChange={(e) => void handleUpload(e)} />
        </label>
        <button
          type="button"
          disabled={!spreadsheetRows.length || analyzing}
          onClick={() => void handleAnalyzeCategories()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300/80 dark:border-amber-400/30 bg-amber-50 dark:bg-amber-500/10 px-4 py-2 text-xs font-semibold text-amber-800 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-500/20 active:scale-[0.98] transition-all disabled:opacity-40"
        >
          {analyzing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5 text-amber-500" />}
          Analyze Website Categories
        </button>
      </section>

      {spreadsheetRows.length > 0 && (
        <section className="rounded-xl border border-emerald-200/70 dark:border-emerald-400/20 bg-white/90 dark:bg-[#11182C]/90 p-5 shadow-sm">
          <div className="mb-3 text-xs text-slate-600 dark:text-slate-300">
            Selected emails: <strong className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400">{selectedExportRows.length}</strong> (click any email button below to select/unselect)
          </div>
          <div className="overflow-x-auto custom-scroll max-h-[420px] rounded-xl border border-emerald-200/60 dark:border-emerald-400/15">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-gradient-to-r from-emerald-50 to-cyan-50 dark:from-emerald-950/80 dark:to-cyan-950/80 text-emerald-800 dark:text-emerald-200 border-b border-emerald-200/70 dark:border-emerald-400/20">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">Website</th>
                  <th className="px-3 py-2.5 font-semibold">Type</th>
                  <th className="px-3 py-2.5 font-semibold">High Priority 1</th>
                  <th className="px-3 py-2.5 font-semibold">High Priority 2</th>
                  <th className="px-3 py-2.5 font-semibold">High Priority 3</th>
                  <th className="px-3 py-2.5 font-semibold">Low Priority</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-white/[0.05]">
                {spreadsheetRows.map((r) => (
                  <tr key={r.rowId} className="hover:bg-emerald-50/40 dark:hover:bg-emerald-500/[0.05]">
                    <td className="px-3 py-2 font-mono text-slate-900 dark:text-white max-w-[180px] truncate">{r.website}</td>
                    <td className="px-3 py-2 text-slate-600 dark:text-slate-400 whitespace-nowrap">{r.websiteType}</td>
                    {[0, 1, 2].map((idx) => {
                      const em = r.highPriority[idx];
                      if (!em) return <td key={idx} className="px-3 py-2 text-slate-400">-</td>;
                      const active = selectedSet.has(`${r.website}::${em}`);
                      return (
                        <td key={idx} className="px-2 py-1.5">
                          <button
                            type="button"
                            onClick={() => void toggleCell(r.website, em)}
                            className={`rounded-lg px-2.5 py-1 font-mono text-[11px] font-medium transition-all active:scale-[0.97] whitespace-nowrap ${
                              active
                                ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-sm shadow-emerald-500/30'
                                : 'border border-emerald-200/80 dark:border-emerald-400/20 bg-emerald-50/40 dark:bg-white/[0.03] text-slate-800 dark:text-slate-200 hover:border-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-500/10'
                            }`}
                          >
                            {em}
                          </button>
                        </td>
                      );
                    })}
                    <td className="px-2 py-1.5">
                      <div className="flex flex-wrap gap-1">
                        {r.lowPriority.slice(0, 3).map((em) => {
                          const active = selectedSet.has(`${r.website}::${em}`);
                          return (
                            <button
                              key={em}
                              type="button"
                              onClick={() => void toggleCell(r.website, em)}
                              className={`rounded-lg px-2 py-0.5 font-mono text-[11px] font-medium transition-all active:scale-[0.97] ${
                                active
                                  ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-sm shadow-emerald-500/30'
                                  : 'border border-slate-200 dark:border-white/[0.1] text-slate-600 dark:text-slate-300 hover:border-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300'
                              }`}
                            >
                              {em}
                            </button>
                          );
                        })}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <SharedExportBar
            rows={selectedExportRows}
            filename="selected-outreach-emails"
            title="Selected Emails"
            label="Export Selected"
          />
          <SharedExportBar
            rows={spreadsheetRows.map((r) => ({
              Website: r.website,
              'Website Type': r.websiteType,
              Publishing: r.publishing,
              'High Priority': r.highPriority.join('; '),
              'Low Priority': r.lowPriority.join('; '),
            }))}
            filename="all-priority-emails"
            title="All Priority Emails"
            label="Export All Priority"
          />
        </section>
      )}
    </div>
  );
}
