import { useMemo, useState } from 'react';
import {
  Download,
  FileWarning,
  Gauge,
  GitCompareArrows,
  Layers,
  Loader2,
  Search,
  ShieldAlert,
  TrendingUp,
  Upload,
} from 'lucide-react';
import { SharedExportBar } from '../SharedExportBar';
import { exportPlainText, parseUploadedSpreadsheetOrList } from '../exportUtils';
import type {
  BacklinkRecord,
  CompetitorAnchorRow,
  CompetitorAuditRow,
  CompetitorGapRow,
  ContentGapRow,
  KeywordDifficultyResult,
  KeywordRow,
  SerpHistoryRow,
  ToxicAuditRow,
} from '../../shared/types';

// ---------------------------------------------------------------------------
// 3. Keyword Research
// ---------------------------------------------------------------------------
interface KeywordResearchPageProps {
  keywords: KeywordRow[];
  onRunSeed: (seed: string, maxIdeas: number) => Promise<void>;
  onRunOnpage: (url: string, topN: number) => Promise<void>;
  busy: string | null;
}

export function KeywordResearchPage({ keywords, onRunSeed, onRunOnpage, busy }: KeywordResearchPageProps) {
  const [mode, setMode] = useState<'seed' | 'onpage'>('seed');
  const [seed, setSeed] = useState('');
  const [maxIdeas, setMaxIdeas] = useState(35);
  const [targetUrl, setTargetUrl] = useState('');
  const [topN, setTopN] = useState(25);
  const [intentFilter, setIntentFilter] = useState('All');

  const intents = useMemo(() => ['All', ...Array.from(new Set(keywords.map((k) => k.intent)))], [keywords]);
  const visible = useMemo(
    () => (intentFilter === 'All' ? keywords : keywords.filter((k) => k.intent === intentFilter)),
    [keywords, intentFilter]
  );

  return (
    <div className="space-y-5">
      {/* Colored Hero Banner */}
      <div className="rounded-2xl border border-amber-200/80 dark:border-amber-400/25 bg-gradient-to-r from-amber-50 via-yellow-50/70 to-orange-50 dark:from-amber-600/20 dark:via-yellow-500/10 dark:to-orange-500/10 p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-md shadow-amber-500/30">
            <Search className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-white">Keyword Research</h1>
            <p className="text-xs text-slate-600 dark:text-amber-100/80">
              Generate autocomplete long-tail opportunities or extract on-page keywords with intent and opportunity score.
            </p>
          </div>
        </div>
      </div>

      <section className="rounded-xl border border-amber-200/70 dark:border-amber-400/20 bg-white/90 dark:bg-[#11182C]/90 p-5 space-y-4 shadow-sm">
        <div className="inline-flex rounded-xl border border-amber-200/80 dark:border-amber-400/20 bg-amber-50/50 dark:bg-[#0B1020] p-1">
          <button
            type="button"
            onClick={() => setMode('seed')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
              mode === 'seed'
                ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-amber-700 dark:hover:text-amber-200'
            }`}
          >
            Seed Autocomplete
          </button>
          <button
            type="button"
            onClick={() => setMode('onpage')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
              mode === 'onpage'
                ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-amber-700 dark:hover:text-amber-200'
            }`}
          >
            On-Page URL Extractor
          </button>
        </div>

        {mode === 'seed' ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_140px_auto] items-end">
            <div>
              <label className="block text-xs font-semibold text-amber-800 dark:text-amber-300 mb-1">Seed Keyword</label>
              <input
                type="text"
                value={seed}
                onChange={(e) => setSeed(e.target.value)}
                placeholder="e.g. guest posting sites"
                className="w-full rounded-xl border border-amber-200 dark:border-amber-400/25 bg-amber-50/30 dark:bg-[#0B1020] px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-amber-800 dark:text-amber-300 mb-1">Max Ideas</label>
              <input
                type="number"
                min={5}
                max={80}
                value={maxIdeas}
                onChange={(e) => setMaxIdeas(Number(e.target.value))}
                className="w-full rounded-xl border border-amber-200 dark:border-amber-400/25 bg-amber-50/30 dark:bg-[#0B1020] px-3 py-2 text-xs font-mono tabular-nums text-slate-900 dark:text-white focus:border-amber-500 focus:outline-none"
              />
            </div>
            <button
              type="button"
              disabled={busy !== null || !seed.trim()}
              onClick={() => void onRunSeed(seed, maxIdeas)}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-5 py-2.5 text-xs font-semibold text-white shadow-md shadow-amber-500/25 hover:from-amber-400 hover:to-orange-400 active:scale-[0.98] transition-all disabled:opacity-50 whitespace-nowrap"
            >
              {busy === 'keyword-research' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
              Find Keywords
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_140px_auto] items-end">
            <div>
              <label className="block text-xs font-semibold text-amber-800 dark:text-amber-300 mb-1">Target Page URL</label>
              <input
                type="url"
                value={targetUrl}
                onChange={(e) => setTargetUrl(e.target.value)}
                placeholder="https://example.com/blog/seo-guide"
                className="w-full rounded-xl border border-amber-200 dark:border-amber-400/25 bg-amber-50/30 dark:bg-[#0B1020] px-3 py-2 text-xs font-mono text-slate-900 dark:text-white focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-amber-800 dark:text-amber-300 mb-1">Top Keywords</label>
              <input
                type="number"
                min={5}
                max={60}
                value={topN}
                onChange={(e) => setTopN(Number(e.target.value))}
                className="w-full rounded-xl border border-amber-200 dark:border-amber-400/25 bg-amber-50/30 dark:bg-[#0B1020] px-3 py-2 text-xs font-mono tabular-nums text-slate-900 dark:text-white focus:border-amber-500 focus:outline-none"
              />
            </div>
            <button
              type="button"
              disabled={busy !== null || !targetUrl.trim()}
              onClick={() => void onRunOnpage(targetUrl, topN)}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-5 py-2.5 text-xs font-semibold text-white shadow-md shadow-amber-500/25 hover:from-amber-400 hover:to-orange-400 active:scale-[0.98] transition-all disabled:opacity-50 whitespace-nowrap"
            >
              {busy === 'keyword-research' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
              Extract On-Page
            </button>
          </div>
        )}
      </section>

      {keywords.length > 0 && (
        <section className="rounded-xl border border-amber-200/70 dark:border-amber-400/20 bg-white/90 dark:bg-[#11182C]/90 p-5 shadow-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-amber-800 dark:text-amber-200">
              {visible.length} keyword opportunities
            </span>
            <select
              value={intentFilter}
              onChange={(e) => setIntentFilter(e.target.value)}
              className="rounded-xl border border-amber-200 dark:border-amber-400/25 bg-amber-50/30 dark:bg-[#0B1020] px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
            >
              {intents.map((i) => (
                <option key={i} value={i}>{i}</option>
              ))}
            </select>
          </div>
          <div className="overflow-x-auto custom-scroll max-h-[420px] rounded-xl border border-amber-200/60 dark:border-amber-400/15">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/80 dark:to-orange-950/80 text-amber-800 dark:text-amber-200 border-b border-amber-200/70 dark:border-amber-400/20">
                <tr>
                  <th className="px-3 py-2 font-medium">Keyword</th>
                  <th className="px-3 py-2 font-medium">Type</th>
                  <th className="px-3 py-2 font-medium">Intent</th>
                  <th className="px-3 py-2 font-medium text-right">Score</th>
                  <th className="px-3 py-2 font-medium text-right">Count</th>
                  <th className="px-3 py-2 font-medium text-right">Density</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-white/[0.05]">
                {visible.map((k, i) => (
                  <tr key={`${k.keyword}-${i}`} className="hover:bg-slate-50 dark:hover:bg-white/[0.03]">
                    <td className="px-3 py-2 font-medium text-slate-900 dark:text-white">{k.keyword}</td>
                    <td className="px-3 py-2 text-slate-600 dark:text-slate-400 whitespace-nowrap">{k.type}</td>
                    <td className="px-3 py-2 text-slate-600 dark:text-slate-400 whitespace-nowrap">{k.intent}</td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">{k.opportunityScore}</td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">{k.count ?? '-'}</td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">{k.densityPct !== undefined ? `${k.densityPct}%` : '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <SharedExportBar
            rows={visible.map((k) => ({
              Keyword: k.keyword,
              Type: k.type,
              Intent: k.intent,
              Score: k.opportunityScore,
              Words: k.words ?? '',
              Count: k.count ?? '',
              'Density %': k.densityPct ?? '',
              'In Title': k.inTitle ?? '',
              'In H1': k.inH1 ?? '',
              Source: k.sourceUrl ?? k.triggerQuery ?? '',
            }))}
            filename="keyword-research"
            title="Keyword Research"
          />
        </section>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 4. Competitor Analysis
// ---------------------------------------------------------------------------
interface CompetitorAnalysisPageProps {
  backlinks: BacklinkRecord[];
  auditRows: CompetitorAuditRow[];
  gapRows: CompetitorGapRow[];
  anchorRows: CompetitorAnchorRow[];
  onRunAudit: (yourUrl: string, compUrls: string[]) => Promise<void>;
  onRunGap: (yourDomain: string, compDomains: string[]) => Promise<void>;
  busy: string | null;
}

export function CompetitorAnalysisPage({
  backlinks,
  auditRows,
  gapRows,
  anchorRows,
  onRunAudit,
  onRunGap,
  busy,
}: CompetitorAnalysisPageProps) {
  const [tab, setTab] = useState<'audit' | 'gap'>('audit');
  const [yourUrl, setYourUrl] = useState('');
  const [compText, setCompText] = useState('');
  const [yourDomain, setYourDomain] = useState('');
  const [compDomainText, setCompDomainText] = useState('');

  return (
    <div className="space-y-5">
      {/* Colored Hero Banner */}
      <div className="rounded-2xl border border-violet-200/80 dark:border-violet-400/25 bg-gradient-to-r from-violet-50 via-purple-50/70 to-indigo-50 dark:from-violet-600/20 dark:via-purple-500/12 dark:to-indigo-500/10 p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 text-white shadow-md shadow-violet-500/30">
            <GitCompareArrows className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-white">Competitor Analysis</h1>
            <p className="text-xs text-slate-600 dark:text-violet-100/80">
              Run side-by-side on-page SEO audits and discover referring domain & anchor gaps vs competitors.
            </p>
          </div>
        </div>
      </div>

      <section className="rounded-xl border border-violet-200/70 dark:border-violet-400/20 bg-white/90 dark:bg-[#11182C]/90 p-5 space-y-4 shadow-sm">
        <div className="inline-flex rounded-xl border border-violet-200/80 dark:border-violet-400/20 bg-violet-50/50 dark:bg-[#0B1020] p-1">
          <button
            type="button"
            onClick={() => setTab('audit')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
              tab === 'audit'
                ? 'bg-gradient-to-r from-violet-500 to-purple-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-violet-700 dark:hover:text-violet-200'
            }`}
          >
            On-Page SEO Audit
          </button>
          <button
            type="button"
            onClick={() => setTab('gap')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
              tab === 'gap'
                ? 'bg-gradient-to-r from-violet-500 to-purple-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-violet-700 dark:hover:text-violet-200'
            }`}
          >
            Backlink & Anchor Gap ({backlinks.length} session links)
          </button>
        </div>

        {tab === 'audit' ? (
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-violet-800 dark:text-violet-300 mb-1">Your Website URL</label>
              <input
                type="url"
                value={yourUrl}
                onChange={(e) => setYourUrl(e.target.value)}
                placeholder="https://yoursite.com"
                className="w-full rounded-xl border border-violet-200 dark:border-violet-400/25 bg-violet-50/30 dark:bg-[#0B1020] px-3 py-2 text-xs font-mono text-slate-900 dark:text-white focus:border-violet-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-violet-800 dark:text-violet-300 mb-1">Competitor URLs (one per line, up to 5)</label>
              <textarea
                rows={3}
                value={compText}
                onChange={(e) => setCompText(e.target.value)}
                placeholder={'https://competitor1.com\nhttps://competitor2.com'}
                className="w-full rounded-xl border border-violet-200 dark:border-violet-400/25 bg-violet-50/30 dark:bg-[#0B1020] p-2.5 text-xs font-mono text-slate-900 dark:text-white focus:border-violet-500 focus:outline-none"
              />
            </div>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void onRunAudit(yourUrl, compText.split(/\r?\n/).map((s) => s.trim()).filter(Boolean))}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-500 to-purple-600 px-5 py-2.5 text-xs font-semibold text-white shadow-md shadow-violet-500/25 hover:from-violet-400 hover:to-purple-500 active:scale-[0.98] transition-all disabled:opacity-50"
            >
              {busy === 'competitor-audit' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Run Side-by-Side Audit
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-violet-800 dark:text-violet-300 mb-1">Your Domain</label>
              <input
                type="text"
                value={yourDomain}
                onChange={(e) => setYourDomain(e.target.value)}
                placeholder="yoursite.com"
                className="w-full rounded-xl border border-violet-200 dark:border-violet-400/25 bg-violet-50/30 dark:bg-[#0B1020] px-3 py-2 text-xs font-mono text-slate-900 dark:text-white focus:border-violet-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-violet-800 dark:text-violet-300 mb-1">Competitor Domains (one per line)</label>
              <textarea
                rows={3}
                value={compDomainText}
                onChange={(e) => setCompDomainText(e.target.value)}
                placeholder={'competitor1.com\ncompetitor2.com'}
                className="w-full rounded-xl border border-violet-200 dark:border-violet-400/25 bg-violet-50/30 dark:bg-[#0B1020] p-2.5 text-xs font-mono text-slate-900 dark:text-white focus:border-violet-500 focus:outline-none"
              />
            </div>
            <button
              type="button"
              disabled={busy !== null || !backlinks.length}
              onClick={() => void onRunGap(yourDomain, compDomainText.split(/\r?\n/).map((s) => s.trim()).filter(Boolean))}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-500 to-purple-600 px-5 py-2.5 text-xs font-semibold text-white shadow-md shadow-violet-500/25 hover:from-violet-400 hover:to-purple-500 active:scale-[0.98] transition-all disabled:opacity-50"
            >
              {busy === 'competitor-gap' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Analyze Backlink Gap
            </button>
          </div>
        )}
      </section>

      {tab === 'audit' && auditRows.length > 0 && (
        <section className="rounded-xl border border-violet-200/70 dark:border-violet-400/20 bg-white/90 dark:bg-[#11182C]/90 p-5 shadow-sm">
          <div className="overflow-x-auto custom-scroll rounded-xl border border-violet-200/60 dark:border-violet-400/15">
            <table className="w-full text-left text-xs">
              <thead className="bg-gradient-to-r from-violet-50 to-purple-50 dark:from-violet-950/80 dark:to-purple-950/80 text-violet-800 dark:text-violet-200 border-b border-violet-200/70 dark:border-violet-400/20">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">Role</th>
                  <th className="px-3 py-2.5 font-semibold">Domain</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Health</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Words</th>
                  <th className="px-3 py-2.5 font-semibold text-right">H1 / H2</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Load ms</th>
                  <th className="px-3 py-2.5 font-semibold">Schema</th>
                  <th className="px-3 py-2.5 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-white/[0.05]">
                {auditRows.map((r) => (
                  <tr key={r.url} className="hover:bg-violet-50/40 dark:hover:bg-violet-500/[0.06]">
                    <td className="px-3 py-2 font-medium text-slate-900 dark:text-white whitespace-nowrap">{r.siteRole}</td>
                    <td className="px-3 py-2 font-mono text-violet-700 dark:text-violet-300 whitespace-nowrap">{r.rootDomain}</td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">{r.seoHealthScore}</td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">{r.wordCount}</td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">{r.h1Count} / {r.h2Count}</td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">{r.loadTimeMs}</td>
                    <td className="px-3 py-2 text-slate-600 dark:text-slate-400 whitespace-nowrap">{r.schemaJsonLd}</td>
                    <td className="px-3 py-2 text-slate-600 dark:text-slate-400 whitespace-nowrap">{r.error || r.httpStatus}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <SharedExportBar
            rows={auditRows.map((r) => ({ ...r }))}
            filename="competitor-seo-audit"
            title="Competitor SEO Audit"
          />
        </section>
      )}

      {tab === 'gap' && (gapRows.length > 0 || anchorRows.length > 0) && (
        <section className="rounded-xl border border-violet-200/70 dark:border-violet-400/20 bg-white/90 dark:bg-[#11182C]/90 p-5 space-y-5 shadow-sm">
          {gapRows.length > 0 && (
            <div>
              <h3 className="text-xs font-bold text-violet-800 dark:text-violet-200 mb-2">Missing Referring Domains ({gapRows.length})</h3>
              <div className="overflow-x-auto custom-scroll max-h-[300px] rounded-xl border border-violet-200/60 dark:border-violet-400/15">
                <table className="w-full text-left text-xs">
                  <thead className="bg-gradient-to-r from-violet-50 to-purple-50 dark:from-violet-950/80 dark:to-purple-950/80 text-violet-800 dark:text-violet-200 border-b border-violet-200/70 dark:border-violet-400/20">
                    <tr>
                      <th className="px-3 py-2.5 font-semibold">Referring Domain</th>
                      <th className="px-3 py-2.5 font-semibold text-right">Comps Linked</th>
                      <th className="px-3 py-2.5 font-semibold text-right">DoFollow</th>
                      <th className="px-3 py-2.5 font-semibold">Sample Anchors</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-white/[0.05]">
                    {gapRows.map((g) => (
                      <tr key={g.referringDomain} className="hover:bg-violet-50/40 dark:hover:bg-violet-500/[0.06]">
                        <td className="px-3 py-2 font-mono text-slate-900 dark:text-white">{g.referringDomain}</td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums">{g.competitorsLinkedCount}</td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400">{g.dofollowLinks}</td>
                        <td className="px-3 py-2 text-slate-600 dark:text-slate-400 max-w-xs truncate">{g.sampleAnchors}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          {anchorRows.length > 0 && (
            <div>
              <h3 className="text-xs font-bold text-violet-800 dark:text-violet-200 mb-2">Anchor Profile Comparison</h3>
              <div className="overflow-x-auto custom-scroll rounded-xl border border-violet-200/60 dark:border-violet-400/15">
                <table className="w-full text-left text-xs">
                  <thead className="bg-gradient-to-r from-violet-50 to-purple-50 dark:from-violet-950/80 dark:to-purple-950/80 text-violet-800 dark:text-violet-200 border-b border-violet-200/70 dark:border-violet-400/20">
                    <tr>
                      <th className="px-3 py-2 font-medium">Domain</th>
                      <th className="px-3 py-2 font-medium">Role</th>
                      <th className="px-3 py-2 font-medium text-right">Links</th>
                      <th className="px-3 py-2 font-medium text-right">Ref Domains</th>
                      <th className="px-3 py-2 font-medium text-right">DoFollow %</th>
                      <th className="px-3 py-2 font-medium">Top Anchors</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-white/[0.05]">
                    {anchorRows.map((a) => (
                      <tr key={a.domain}>
                        <td className="px-3 py-2 font-mono text-slate-900 dark:text-white">{a.domain}</td>
                        <td className="px-3 py-2 text-slate-600 dark:text-slate-400">{a.role}</td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums">{a.totalBacklinks}</td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums">{a.uniqueReferringDomains}</td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums">{a.dofollowPct}</td>
                        <td className="px-3 py-2 text-slate-600 dark:text-slate-400 max-w-xs truncate">{a.topAnchors}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          <SharedExportBar
            rows={gapRows.map((g) => ({ ...g }))}
            filename="competitor-backlink-gap"
            title="Competitor Backlink Gap"
          />
        </section>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 5. Toxic Backlink Audit
// ---------------------------------------------------------------------------
interface ToxicAuditPageProps {
  backlinks: BacklinkRecord[];
  toxicRows: ToxicAuditRow[];
  disavowText: string;
  onRunToxicAudit: (
    entries: Array<{ url: string; anchor?: string; linkType?: string; title?: string }>,
    targetDomain: string,
    threshold: number
  ) => Promise<void>;
  busy: string | null;
  onNotify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}

export function ToxicAuditPage({
  backlinks,
  toxicRows,
  disavowText,
  onRunToxicAudit,
  busy,
  onNotify,
}: ToxicAuditPageProps) {
  const [source, setSource] = useState<'session' | 'paste' | 'upload'>(backlinks.length ? 'session' : 'paste');
  const [pasted, setPasted] = useState('');
  const [uploadedUrls, setUploadedUrls] = useState<string[]>([]);
  const [targetDomain, setTargetDomain] = useState('');
  const [threshold, setThreshold] = useState(60);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const parsed = await parseUploadedSpreadsheetOrList(file);
    setUploadedUrls(parsed.urls);
    onNotify(`Loaded ${parsed.urls.length} URLs from ${file.name}`, 'success');
  };

  const handleRun = async () => {
    let entries: Array<{ url: string; anchor?: string; linkType?: string; title?: string }> = [];
    if (source === 'session') {
      entries = backlinks.map((b) => ({
        url: b.backlinkUrl,
        anchor: b.anchorText,
        linkType: b.type,
        title: b.articleTitle,
      }));
    } else if (source === 'paste') {
      entries = pasted
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean)
        .map((url) => ({ url }));
    } else {
      entries = uploadedUrls.map((url) => ({ url }));
    }
    if (!entries.length) {
      onNotify('Provide at least one URL to audit.', 'error');
      return;
    }
    await onRunToxicAudit(entries, targetDomain, threshold);
  };

  const highRiskCount = toxicRows.filter((r) => r.spamScoreNum >= threshold).length;
  const liveCount = toxicRows.filter((r) => r.liveStatus === 'Live').length;

  return (
    <div className="space-y-5">
      {/* Colored Hero Banner */}
      <div className="rounded-2xl border border-rose-200/80 dark:border-rose-400/25 bg-gradient-to-r from-rose-50 via-orange-50/70 to-amber-50 dark:from-rose-600/20 dark:via-orange-500/12 dark:to-amber-500/10 p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-rose-500 to-orange-500 text-white shadow-md shadow-rose-500/30">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-white">Toxic Backlink Audit &amp; Disavow</h1>
            <p className="text-xs text-slate-600 dark:text-rose-100/80">
              Score referring URLs for Spam Score, estimated DA/PA, risk flags, and generate a Google Search Console disavow.txt.
            </p>
          </div>
        </div>
      </div>

      <section className="rounded-xl border border-rose-200/70 dark:border-rose-400/20 bg-white/90 dark:bg-[#11182C]/90 p-5 space-y-4 shadow-sm">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'session', label: `Use Backlink Finder (${backlinks.length})` },
              { id: 'paste', label: 'Paste URLs' },
              { id: 'upload', label: 'Upload CSV / XLSX / TXT' },
            ] as const
          ).map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSource(s.id)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-all active:scale-[0.98] whitespace-nowrap ${
                source === s.id
                  ? 'bg-gradient-to-r from-rose-500 to-orange-500 text-white shadow-md shadow-rose-500/25'
                  : 'border border-rose-200 dark:border-rose-400/20 bg-rose-50/50 dark:bg-rose-500/[0.06] text-rose-800 dark:text-rose-200 hover:bg-rose-100/70 dark:hover:bg-rose-500/[0.12]'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {source === 'paste' && (
          <textarea
            rows={4}
            value={pasted}
            onChange={(e) => setPasted(e.target.value)}
            placeholder={'https://example-blog.com/post-1\nhttps://suspicious-site.xyz/links'}
            className="w-full rounded-xl border border-rose-200 dark:border-rose-400/25 bg-rose-50/30 dark:bg-[#0B1020] p-3 text-xs font-mono text-slate-900 dark:text-white focus:border-rose-500 focus:outline-none"
          />
        )}

        {source === 'upload' && (
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-rose-300 dark:border-rose-400/35 bg-rose-50/40 dark:bg-rose-500/[0.06] p-5 text-xs font-medium text-rose-800 dark:text-rose-200">
            <Upload className="h-4 w-4 text-rose-500" />
            <span>{uploadedUrls.length ? `${uploadedUrls.length} URLs loaded` : 'Upload CSV, XLSX, or TXT'}</span>
            <input type="file" accept=".csv,.xlsx,.xls,.txt" className="sr-only" onChange={(e) => void handleUpload(e)} />
          </label>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-rose-800 dark:text-rose-300 mb-1">
              Target Domain (optional)
            </label>
            <input
              type="text"
              value={targetDomain}
              onChange={(e) => setTargetDomain(e.target.value)}
              placeholder="yoursite.com"
              className="w-full rounded-xl border border-rose-200 dark:border-rose-400/25 bg-rose-50/30 dark:bg-[#0B1020] px-3 py-2 text-xs font-mono text-slate-900 dark:text-white focus:border-rose-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-rose-800 dark:text-rose-300 mb-1">
              Disavow Spam Threshold: <span className="font-mono tabular-nums">{threshold}%</span>
            </label>
            <input
              type="range"
              min={25}
              max={90}
              value={threshold}
              onChange={(e) => setThreshold(Number(e.target.value))}
              className="w-full accent-rose-500"
            />
          </div>
        </div>

        <button
          type="button"
          disabled={busy !== null}
          onClick={() => void handleRun()}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-rose-500 to-orange-500 px-5 py-2.5 text-xs font-semibold text-white shadow-md shadow-rose-500/25 hover:from-rose-400 hover:to-orange-400 active:scale-[0.98] transition-all disabled:opacity-50"
        >
          {busy === 'toxic-audit' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldAlert className="h-3.5 w-3.5" />}
          Run Toxic Backlink Audit
        </button>
      </section>

      {toxicRows.length > 0 && (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-indigo-200/80 dark:border-indigo-400/25 bg-gradient-to-br from-indigo-50 to-blue-50 dark:from-indigo-500/15 dark:to-blue-500/5 p-4 shadow-sm">
              <div className="text-xs font-medium text-indigo-700 dark:text-indigo-300">Audited Links</div>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-indigo-900 dark:text-white">{toxicRows.length}</div>
            </div>
            <div className="rounded-xl border border-rose-200/80 dark:border-rose-400/25 bg-gradient-to-br from-rose-50 to-orange-50 dark:from-rose-500/15 dark:to-orange-500/5 p-4 shadow-sm">
              <div className="text-xs font-medium text-rose-700 dark:text-rose-300">High Risk (&ge;{threshold}%)</div>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-rose-700 dark:text-rose-300">{highRiskCount}</div>
            </div>
            <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-400/25 bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-500/15 dark:to-teal-500/5 p-4 shadow-sm">
              <div className="text-xs font-medium text-emerald-700 dark:text-emerald-300">Live Reachable</div>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-300">{liveCount}</div>
            </div>
          </div>

          <section className="rounded-xl border border-rose-200/70 dark:border-rose-400/20 bg-white/90 dark:bg-[#11182C]/90 p-5 shadow-sm">
            <div className="overflow-x-auto custom-scroll max-h-[400px] rounded-xl border border-rose-200/60 dark:border-rose-400/15">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-gradient-to-r from-rose-50 to-orange-50 dark:from-rose-950/80 dark:to-orange-950/80 text-rose-800 dark:text-rose-200 border-b border-rose-200/70 dark:border-rose-400/20">
                  <tr>
                    <th className="px-3 py-2.5 font-semibold">Root Domain</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Spam</th>
                    <th className="px-3 py-2.5 font-semibold text-right">DA / PA</th>
                    <th className="px-3 py-2.5 font-semibold">Risk</th>
                    <th className="px-3 py-2.5 font-semibold">Live</th>
                    <th className="px-3 py-2.5 font-semibold">Flags</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-white/[0.05]">
                  {toxicRows.map((r, i) => (
                    <tr key={`${r.url}-${i}`} className="hover:bg-rose-50/40 dark:hover:bg-rose-500/[0.06]">
                      <td className="px-3 py-2 font-mono text-slate-900 dark:text-white whitespace-nowrap">{r.rootDomain}</td>
                      <td className={`px-3 py-2 text-right font-mono tabular-nums font-semibold ${r.spamScoreNum >= threshold ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                        {r.spamScore}
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">{r.da} / {r.pa}</td>
                      <td className="px-3 py-2 whitespace-nowrap text-slate-700 dark:text-slate-300">{r.riskStatus}</td>
                      <td className="px-3 py-2 whitespace-nowrap text-slate-600 dark:text-slate-400">{r.liveStatus}</td>
                      <td className="px-3 py-2 text-slate-600 dark:text-slate-400 max-w-xs truncate">{r.flags || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <SharedExportBar
              rows={toxicRows.map((r) => ({ ...r }))}
              filename="toxic-backlink-audit"
              title="Toxic Backlink Audit"
            />
          </section>

          {disavowText && (
            <section className="rounded-xl border border-amber-200/80 dark:border-amber-400/25 bg-white/90 dark:bg-[#11182C]/90 p-5 space-y-3 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-700 dark:text-amber-300">
                  <FileWarning className="h-4 w-4 text-amber-500" />
                  Google Search Console disavow.txt
                </div>
                <button
                  type="button"
                  onClick={() => exportPlainText(disavowText, 'disavow.txt')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-3.5 py-2 text-xs font-semibold text-white shadow-md shadow-amber-500/25 hover:from-amber-400 hover:to-orange-400 active:scale-[0.98] transition-all"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download disavow.txt
                </button>
              </div>
              <pre className="max-h-48 overflow-auto rounded-xl bg-slate-950 p-3 text-[11px] font-mono text-amber-100 custom-scroll border border-amber-400/20">
                {disavowText}
              </pre>
            </section>
          )}
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 6. Content Gap Analysis
// ---------------------------------------------------------------------------
interface ContentGapPageProps {
  gapRows: ContentGapRow[];
  headingsRows: Array<{ competitorUrl: string; heading: string }>;
  onRunContentGap: (yourUrl: string, compUrls: string[]) => Promise<void>;
  busy: string | null;
}

export function ContentGapPage({ gapRows, headingsRows, onRunContentGap, busy }: ContentGapPageProps) {
  const [yourUrl, setYourUrl] = useState('');
  const [compText, setCompText] = useState('');

  return (
    <div className="space-y-5">
      {/* Colored Hero Banner */}
      <div className="rounded-2xl border border-fuchsia-200/80 dark:border-fuchsia-400/25 bg-gradient-to-r from-fuchsia-50 via-pink-50/70 to-rose-50 dark:from-fuchsia-600/20 dark:via-pink-500/12 dark:to-rose-500/10 p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-fuchsia-500 to-pink-500 text-white shadow-md shadow-fuchsia-500/30">
            <Layers className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-white">Content &amp; Topic Gap Analysis</h1>
            <p className="text-xs text-slate-600 dark:text-fuchsia-100/80">
              Compare your page against top competitors to find missing topics, 2-word phrases, and competitor heading outlines.
            </p>
          </div>
        </div>
      </div>

      <section className="rounded-xl border border-fuchsia-200/70 dark:border-fuchsia-400/20 bg-white/90 dark:bg-[#11182C]/90 p-5 space-y-3 shadow-sm">
        <div>
          <label className="block text-xs font-semibold text-fuchsia-800 dark:text-fuchsia-300 mb-1">Your Article URL</label>
          <input
            type="url"
            value={yourUrl}
            onChange={(e) => setYourUrl(e.target.value)}
            placeholder="https://yoursite.com/guide"
            className="w-full rounded-xl border border-fuchsia-200 dark:border-fuchsia-400/25 bg-fuchsia-50/30 dark:bg-[#0B1020] px-3 py-2 text-xs font-mono text-slate-900 dark:text-white focus:border-fuchsia-500 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-fuchsia-800 dark:text-fuchsia-300 mb-1">Competitor URLs (one per line, up to 5)</label>
          <textarea
            rows={3}
            value={compText}
            onChange={(e) => setCompText(e.target.value)}
            placeholder={'https://competitor1.com/guide\nhttps://competitor2.com/guide'}
            className="w-full rounded-xl border border-fuchsia-200 dark:border-fuchsia-400/25 bg-fuchsia-50/30 dark:bg-[#0B1020] p-2.5 text-xs font-mono text-slate-900 dark:text-white focus:border-fuchsia-500 focus:outline-none"
          />
        </div>
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => void onRunContentGap(yourUrl, compText.split(/\r?\n/).map((s) => s.trim()).filter(Boolean))}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-fuchsia-500 to-pink-500 px-5 py-2.5 text-xs font-semibold text-white shadow-md shadow-fuchsia-500/25 hover:from-fuchsia-400 hover:to-pink-400 active:scale-[0.98] transition-all disabled:opacity-50"
        >
          {busy === 'content-gap' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          Find Content Gaps
        </button>
      </section>

      {gapRows.length > 0 && (
        <section className="rounded-xl border border-fuchsia-200/70 dark:border-fuchsia-400/20 bg-white/90 dark:bg-[#11182C]/90 p-5 shadow-sm">
          <div className="overflow-x-auto custom-scroll max-h-[380px] rounded-xl border border-fuchsia-200/60 dark:border-fuchsia-400/15">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-gradient-to-r from-fuchsia-50 to-pink-50 dark:from-fuchsia-950/80 dark:to-pink-950/80 text-fuchsia-800 dark:text-fuchsia-200 border-b border-fuchsia-200/70 dark:border-fuchsia-400/20">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">Missing Topic</th>
                  <th className="px-3 py-2.5 font-semibold">Type</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Mentions</th>
                  <th className="px-3 py-2.5 font-semibold">Coverage</th>
                  <th className="px-3 py-2.5 font-semibold">Priority</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-white/[0.05]">
                {gapRows.map((g, i) => (
                  <tr key={`${g.missingTopic}-${i}`} className="hover:bg-fuchsia-50/40 dark:hover:bg-fuchsia-500/[0.06]">
                    <td className="px-3 py-2 font-medium text-slate-900 dark:text-white">{g.missingTopic}</td>
                    <td className="px-3 py-2 text-slate-600 dark:text-slate-400">{g.type}</td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">{g.competitorMentions}</td>
                    <td className="px-3 py-2 font-mono tabular-nums text-slate-600 dark:text-slate-400">{g.competitorsCovering}</td>
                    <td className={`px-3 py-2 font-semibold whitespace-nowrap ${g.priority.startsWith('High') ? 'text-rose-600 dark:text-rose-400' : 'text-amber-600 dark:text-amber-400'}`}>
                      {g.priority}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <SharedExportBar
            rows={gapRows.map((g) => ({ ...g }))}
            filename="content-gap-topics"
            title="Content Gap Topics"
          />
        </section>
      )}

      {headingsRows.length > 0 && (
        <section className="rounded-xl border border-fuchsia-200/70 dark:border-fuchsia-400/20 bg-white/90 dark:bg-[#11182C]/90 p-5 shadow-sm">
          <h3 className="text-xs font-bold text-fuchsia-800 dark:text-fuchsia-200 mb-2">Competitor Heading Outlines ({headingsRows.length})</h3>
          <div className="max-h-56 overflow-y-auto custom-scroll space-y-1 text-xs">
            {headingsRows.slice(0, 60).map((h, i) => (
              <div key={i} className="flex gap-2 border-b border-slate-100 dark:border-white/[0.04] py-1">
                <span className="shrink-0 font-mono text-slate-400 max-w-[160px] truncate">{h.competitorUrl}</span>
                <span className="text-slate-800 dark:text-slate-200">{h.heading}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 7. SERP Tracker
// ---------------------------------------------------------------------------
interface SerpTrackerPageProps {
  history: SerpHistoryRow[];
  onTrackSerp: (keyword: string, targetDomain: string) => Promise<void>;
  busy: string | null;
}

export function SerpTrackerPage({ history, onTrackSerp, busy }: SerpTrackerPageProps) {
  const [keyword, setKeyword] = useState('');
  const [domain, setDomain] = useState('');

  return (
    <div className="space-y-5">
      {/* Colored Hero Banner */}
      <div className="rounded-2xl border border-emerald-200/80 dark:border-emerald-400/25 bg-gradient-to-r from-emerald-50 via-green-50/70 to-teal-50 dark:from-emerald-600/20 dark:via-green-500/12 dark:to-teal-500/10 p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-green-600 text-white shadow-md shadow-emerald-500/30">
            <TrendingUp className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-white">Live SERP Position Tracker</h1>
            <p className="text-xs text-slate-600 dark:text-emerald-100/80">
              Check live Top 30 organic ranking positions via DuckDuckGo HTML and track changes across checks.
            </p>
          </div>
        </div>
      </div>

      <section className="rounded-xl border border-emerald-200/70 dark:border-emerald-400/20 bg-white/90 dark:bg-[#11182C]/90 p-5 shadow-sm">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_auto] items-end">
          <div>
            <label className="block text-xs font-semibold text-emerald-800 dark:text-emerald-300 mb-1">Keyword</label>
            <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="seo smart crawler"
              className="w-full rounded-xl border border-emerald-200 dark:border-emerald-400/25 bg-emerald-50/30 dark:bg-[#0B1020] px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-emerald-800 dark:text-emerald-300 mb-1">Target Domain</label>
            <input
              type="text"
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              placeholder="example.com"
              className="w-full rounded-xl border border-emerald-200 dark:border-emerald-400/25 bg-emerald-50/30 dark:bg-[#0B1020] px-3 py-2 text-xs font-mono text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <button
            type="button"
            disabled={busy !== null || !keyword.trim() || !domain.trim()}
            onClick={() => void onTrackSerp(keyword, domain)}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-green-600 px-5 py-2.5 text-xs font-semibold text-white shadow-md shadow-emerald-500/25 hover:from-emerald-400 hover:to-green-500 active:scale-[0.98] transition-all disabled:opacity-50 whitespace-nowrap"
          >
            {busy === 'serp-track' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <TrendingUp className="h-3.5 w-3.5" />}
            Check Ranking
          </button>
        </div>
      </section>

      {history.length > 0 && (
        <section className="rounded-xl border border-emerald-200/70 dark:border-emerald-400/20 bg-white/90 dark:bg-[#11182C]/90 p-5 shadow-sm">
          <div className="overflow-x-auto custom-scroll rounded-xl border border-emerald-200/60 dark:border-emerald-400/15">
            <table className="w-full text-left text-xs">
              <thead className="bg-gradient-to-r from-emerald-50 to-green-50 dark:from-emerald-950/80 dark:to-green-950/80 text-emerald-800 dark:text-emerald-200 border-b border-emerald-200/70 dark:border-emerald-400/20">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">Timestamp</th>
                  <th className="px-3 py-2.5 font-semibold">Keyword</th>
                  <th className="px-3 py-2.5 font-semibold">Domain</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Rank</th>
                  <th className="px-3 py-2.5 font-semibold">Matched URL</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-white/[0.05]">
                {history.map((h, i) => (
                  <tr key={`${h.timestamp}-${i}`} className="hover:bg-emerald-50/40 dark:hover:bg-emerald-500/[0.06]">
                    <td className="px-3 py-2 font-mono text-slate-500 whitespace-nowrap">{h.timestamp}</td>
                    <td className="px-3 py-2 font-medium text-slate-900 dark:text-white">{h.keyword}</td>
                    <td className="px-3 py-2 font-mono text-slate-700 dark:text-slate-300">{h.targetDomain}</td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">{h.rankLabel}</td>
                    <td className="px-3 py-2 font-mono text-indigo-600 dark:text-indigo-300 max-w-xs truncate">{h.matchedUrl || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <SharedExportBar rows={history.map((h) => ({ ...h }))} filename="serp-history" title="SERP History" />
        </section>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 8. Keyword Difficulty
// ---------------------------------------------------------------------------
interface KeywordDifficultyPageProps {
  result: KeywordDifficultyResult | null;
  onCheckKd: (keyword: string) => Promise<void>;
  busy: string | null;
}

export function KeywordDifficultyPage({ result, onCheckKd, busy }: KeywordDifficultyPageProps) {
  const [keyword, setKeyword] = useState('');

  return (
    <div className="space-y-5">
      {/* Colored Hero Banner */}
      <div className="rounded-2xl border border-orange-200/80 dark:border-orange-400/25 bg-gradient-to-r from-orange-50 via-amber-50/70 to-yellow-50 dark:from-orange-600/20 dark:via-amber-500/12 dark:to-yellow-500/10 p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-amber-500 text-white shadow-md shadow-orange-500/30">
            <Gauge className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-white">Keyword Difficulty (KD 0–100)</h1>
            <p className="text-xs text-slate-600 dark:text-orange-100/80">
              Evaluate Top 10 SERP competition, exact-match title density, and high-authority domains.
            </p>
          </div>
        </div>
      </div>

      <section className="rounded-xl border border-orange-200/70 dark:border-orange-400/20 bg-white/90 dark:bg-[#11182C]/90 p-5 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label className="block text-xs font-semibold text-orange-800 dark:text-orange-300 mb-1">Keyword</label>
            <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="best seo tools for agencies"
              className="w-full rounded-xl border border-orange-200 dark:border-orange-400/25 bg-orange-50/30 dark:bg-[#0B1020] px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-orange-500 focus:outline-none"
            />
          </div>
          <button
            type="button"
            disabled={busy !== null || !keyword.trim()}
            onClick={() => void onCheckKd(keyword)}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 px-5 py-2.5 text-xs font-semibold text-white shadow-md shadow-orange-500/25 hover:from-orange-400 hover:to-amber-400 active:scale-[0.98] transition-all disabled:opacity-50 whitespace-nowrap"
          >
            {busy === 'keyword-difficulty' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Gauge className="h-3.5 w-3.5" />}
            Score Difficulty
          </button>
        </div>
      </section>

      {result && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className={`rounded-xl border p-4 shadow-sm ${
              result.kdScore >= 70
                ? 'border-rose-200/80 dark:border-rose-400/25 bg-gradient-to-br from-rose-50 to-orange-50 dark:from-rose-500/15 dark:to-orange-500/5'
                : result.kdScore >= 40
                  ? 'border-amber-200/80 dark:border-amber-400/25 bg-gradient-to-br from-amber-50 to-yellow-50 dark:from-amber-500/15 dark:to-yellow-500/5'
                  : 'border-emerald-200/80 dark:border-emerald-400/25 bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-500/15 dark:to-teal-500/5'
            }`}>
              <div className="text-xs font-medium text-slate-600 dark:text-slate-300">KD Score</div>
              <div className={`mt-1 text-2xl font-bold font-mono tabular-nums ${result.kdScore >= 70 ? 'text-rose-600 dark:text-rose-400' : result.kdScore >= 40 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                {result.kdScore}/100
              </div>
            </div>
            <div className="rounded-xl border border-orange-200/80 dark:border-orange-400/25 bg-gradient-to-br from-orange-50 to-amber-50 dark:from-orange-500/15 dark:to-amber-500/5 p-4 shadow-sm">
              <div className="text-xs font-medium text-orange-700 dark:text-orange-300">Verdict</div>
              <div className="mt-1 text-lg font-bold text-orange-900 dark:text-white">{result.verdict}</div>
            </div>
            <div className="rounded-xl border border-sky-200/80 dark:border-sky-400/25 bg-gradient-to-br from-sky-50 to-blue-50 dark:from-sky-500/15 dark:to-blue-500/5 p-4 shadow-sm">
              <div className="text-xs font-medium text-sky-700 dark:text-sky-300">Exact Title Matches</div>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-sky-900 dark:text-white">{result.exactMatches}</div>
            </div>
            <div className="rounded-xl border border-violet-200/80 dark:border-violet-400/25 bg-gradient-to-br from-violet-50 to-purple-50 dark:from-violet-500/15 dark:to-purple-500/5 p-4 shadow-sm">
              <div className="text-xs font-medium text-violet-700 dark:text-violet-300">High Authority Hits</div>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-violet-900 dark:text-white">{result.highAuthHits}</div>
            </div>
          </div>

          <section className="rounded-xl border border-orange-200/70 dark:border-orange-400/20 bg-white/90 dark:bg-[#11182C]/90 p-5 shadow-sm">
            <div className="overflow-x-auto custom-scroll rounded-xl border border-orange-200/60 dark:border-orange-400/15">
              <table className="w-full text-left text-xs">
                <thead className="bg-gradient-to-r from-orange-50 to-amber-50 dark:from-orange-950/80 dark:to-amber-950/80 text-orange-800 dark:text-orange-200 border-b border-orange-200/70 dark:border-orange-400/20">
                  <tr>
                    <th className="px-3 py-2.5 font-semibold text-right">#</th>
                    <th className="px-3 py-2.5 font-semibold">Root Domain</th>
                    <th className="px-3 py-2.5 font-semibold">Page Title</th>
                    <th className="px-3 py-2.5 font-semibold">Exact KW</th>
                    <th className="px-3 py-2.5 font-semibold">Authority</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-white/[0.05]">
                  {result.competitors.map((c) => (
                    <tr key={c.rank} className="hover:bg-orange-50/40 dark:hover:bg-orange-500/[0.06]">
                      <td className="px-3 py-2 text-right font-mono tabular-nums">{c.rank}</td>
                      <td className="px-3 py-2 font-mono text-orange-700 dark:text-orange-300">{c.rootDomain}</td>
                      <td className="px-3 py-2 text-slate-800 dark:text-slate-200 max-w-sm truncate">{c.pageTitle}</td>
                      <td className="px-3 py-2 text-slate-600 dark:text-slate-400">{c.exactKwInTitle}</td>
                      <td className="px-3 py-2 text-slate-600 dark:text-slate-400">{c.authorityDomain}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <SharedExportBar
              rows={result.competitors.map((c) => ({ ...c }))}
              filename={`kd-${result.keyword.replace(/\s+/g, '-')}`}
              title={`KD ${result.keyword}`}
            />
          </section>
        </>
      )}
    </div>
  );
}
