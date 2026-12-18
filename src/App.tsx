import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SeoCrawlerWorkspace } from './core/SeoCrawlerWorkspace';
import { buildNotepadArtifact } from './core/exportUtils';
import { AiErrorBoundary } from './ai-module/AiErrorBoundary';
import { ChatWithAiDrawer } from './ai-module/ChatWithAiDrawer';
import type {
  ArticleRow,
  BacklinkRecord,
  Campaign,
  ChatMessage,
  CompetitorAnchorRow,
  CompetitorAuditRow,
  CompetitorGapRow,
  ContentGapRow,
  EmailExtractionRow,
  EmailFilterSpreadsheetRow,
  GroupedUrlRow,
  KeywordDifficultyResult,
  KeywordRow,
  LiveTableControlState,
  ModularWidget,
  PaginationInfo,
  PlannedAction,
  ProgressState,
  ScanHistoryItem,
  SerpHistoryRow,
  ToxicAuditRow,
  UniqueDomainRow,
  WorkspaceContextSnapshot,
  WorkspacePage,
  WorkspaceSnapshotData,
} from './shared/types';

const INITIAL_TABLE_STATE: LiveTableControlState = {
  search: '',
  relFilter: 'all',
  dedupMode: 'all',
  hideVendors: false,
  onlyWithEmails: false,
  onlySameDomain: false,
  onlyGmail: false,
  onlyClean: false,
  sortBy: '',
  sortDir: 'desc',
};

const FALLBACK_EXCLUDED_DOMAINS = [
  'facebook.com',
  'instagram.com',
  'twitter.com',
  'x.com',
  'linkedin.com',
  'youtube.com',
  'pinterest.com',
  'tiktok.com',
  'reddit.com',
  'wikipedia.org',
  'google.com',
  'amazon.com',
  'apple.com',
  'microsoft.com',
];

function chunkArray<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

export default function App() {
  const [activePage, setActivePage] = useState<WorkspacePage>('dashboard');
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [themeMode, setThemeMode] = useState<'dark' | 'light'>('dark');
  const [requestDelay, setRequestDelay] = useState(0.3);
  const [defaultExcluded, setDefaultExcluded] = useState<string[]>(FALLBACK_EXCLUDED_DOMAINS);
  const [busy, setBusy] = useState<string | null>(null);
  const [progress, setProgress] = useState<ProgressState | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const [toast, setToast] = useState<{ msg: string; tone: 'info' | 'success' | 'error' } | null>(
    null
  );

  // Campaign & Persistence Controls (supports SQLite persistence + Temporary In-Memory mode)
  const [campaigns, setCampaigns] = useState<Campaign[]>([
    { id: 'default', name: 'Default Campaign', createdAt: '', updatedAt: '' },
  ]);
  const [activeCampaignId, setActiveCampaignId] = useState('default');
  const [persistEnabled, setPersistEnabled] = useState(true);
  const [snapshotHydrated, setSnapshotHydrated] = useState(false);

  const [tableState, setTableState] = useState<LiveTableControlState>(INITIAL_TABLE_STATE);
  const [customWidgets, setCustomWidgets] = useState<ModularWidget[]>([]);

  // V23.1 Tool States
  const [paginationInfo, setPaginationInfo] = useState<PaginationInfo | null>(null);
  const [articles, setArticles] = useState<ArticleRow[]>([]);
  const [backlinks, setBacklinks] = useState<BacklinkRecord[]>([]);
  const [verifiedBacklinks, setVerifiedBacklinks] = useState<BacklinkRecord[] | null>(null);
  const [fetchErrors, setFetchErrors] = useState<string[]>([]);
  const [extractErrors, setExtractErrors] = useState<Array<{ url: string; error: string }>>([]);

  const [uniqueDomains, setUniqueDomains] = useState<UniqueDomainRow[]>([]);
  const [groupedUrls, setGroupedUrls] = useState<GroupedUrlRow[]>([]);
  const [uniqueSummary, setUniqueSummary] = useState<{
    totalUrls: number;
    uniqueDomains: number;
    duplicateDomainUrls: number;
  } | null>(null);

  const [keywords, setKeywords] = useState<KeywordRow[]>([]);
  const [compAudit, setCompAudit] = useState<CompetitorAuditRow[]>([]);
  const [compGap, setCompGap] = useState<CompetitorGapRow[]>([]);
  const [compAnchors, setCompAnchors] = useState<CompetitorAnchorRow[]>([]);
  const [toxicRows, setToxicRows] = useState<ToxicAuditRow[]>([]);
  const [disavowText, setDisavowText] = useState('');
  const [contentGapRows, setContentGapRows] = useState<ContentGapRow[]>([]);
  const [contentGapHeadings, setContentGapHeadings] = useState<
    Array<{ competitorUrl: string; heading: string }>
  >([]);
  const [serpHistory, setSerpHistory] = useState<SerpHistoryRow[]>([]);
  const [kdResult, setKdResult] = useState<KeywordDifficultyResult | null>(null);
  const [emailRows, setEmailRows] = useState<EmailExtractionRow[]>([]);
  const [emailFilterRows, setEmailFilterRows] = useState<EmailFilterSpreadsheetRow[]>([]);
  const [historyItems, setHistoryItems] = useState<ScanHistoryItem[]>([]);

  const notify = useCallback((msg: string, tone: 'info' | 'success' | 'error' = 'info') => {
    setToast({ msg, tone });
    window.setTimeout(() => {
      setToast((cur) => (cur?.msg === msg ? null : cur));
    }, 3600);
  }, []);

  const handleStopTask = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
      notify('Stopping scan — completed results preserved.', 'info');
    }
  }, [notify]);

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', themeMode === 'dark');
  }, [themeMode]);

  const applySnapshotData = useCallback((data: WorkspaceSnapshotData | null) => {
    setPaginationInfo(data?.paginationInfo ?? null);
    setArticles(data?.articles ?? []);
    setBacklinks(data?.backlinks ?? []);
    setVerifiedBacklinks(data?.verifiedBacklinks ?? null);
    setUniqueDomains(data?.uniqueDomains ?? []);
    setGroupedUrls(data?.groupedUrls ?? []);
    setUniqueSummary(data?.uniqueSummary ?? null);
    setKeywords(data?.keywords ?? []);
    setCompAudit(data?.compAudit ?? []);
    setCompGap(data?.compGap ?? []);
    setCompAnchors(data?.compAnchors ?? []);
    setToxicRows(data?.toxicRows ?? []);
    setDisavowText(data?.disavowText ?? '');
    setContentGapRows(data?.contentGapRows ?? []);
    setContentGapHeadings(data?.contentGapHeadings ?? []);
    setSerpHistory(data?.serpHistory ?? []);
    setKdResult(data?.kdResult ?? null);
    setEmailRows(data?.emailRows ?? []);
    setEmailFilterRows(data?.emailFilterRows ?? []);
  }, []);

  const loadHistory = useCallback(async () => {
    try {
      const res = await fetch('/api/seo/history');
      if (res.ok) {
        const data = (await res.json()) as { items?: ScanHistoryItem[] };
        setHistoryItems(data.items || []);
      }
    } catch {
      // ignore
    }
  }, []);

  const loadCampaignWorkspace = useCallback(
    async (campaignId: string) => {
      setSnapshotHydrated(false);
      try {
        const res = await fetch(`/api/seo/workspace/${encodeURIComponent(campaignId)}`);
        if (res.ok) {
          const json = (await res.json()) as { data?: WorkspaceSnapshotData | null };
          applySnapshotData(json.data || null);
        }
      } catch {
        // ignore
      } finally {
        setSnapshotHydrated(true);
      }
    },
    [applySnapshotData]
  );

  // Initial load: health defaults, scan history, campaigns, widgets, default workspace
  useEffect(() => {
    void loadHistory();
    fetch('/api/health')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { excludedDefaults?: string[] } | null) => {
        if (data?.excludedDefaults?.length) setDefaultExcluded(data.excludedDefaults);
      })
      .catch(() => {});

    fetch('/api/seo/campaigns')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { campaigns?: Campaign[] } | null) => {
        if (data?.campaigns?.length) setCampaigns(data.campaigns);
      })
      .catch(() => {});

    fetch('/api/seo/widgets')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { widgets?: ModularWidget[] } | null) => {
        if (data?.widgets) setCustomWidgets(data.widgets);
      })
      .catch(() => {});

    void loadCampaignWorkspace('default');
  }, [loadHistory, loadCampaignWorkspace]);

  // Debounced auto-save to SQLite when persistence mode is ON
  useEffect(() => {
    if (!persistEnabled || !snapshotHydrated) return;
    const timer = window.setTimeout(() => {
      const payload: WorkspaceSnapshotData = {
        paginationInfo,
        articles,
        backlinks,
        verifiedBacklinks,
        uniqueDomains,
        groupedUrls,
        uniqueSummary,
        keywords,
        compAudit,
        compGap,
        compAnchors,
        toxicRows,
        disavowText,
        contentGapRows,
        contentGapHeadings,
        serpHistory,
        kdResult,
        emailRows,
        emailFilterRows,
      };
      void fetch(`/api/seo/workspace/${encodeURIComponent(activeCampaignId)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: payload }),
      }).catch(() => {});
    }, 900);
    return () => window.clearTimeout(timer);
  }, [
    persistEnabled,
    snapshotHydrated,
    activeCampaignId,
    paginationInfo,
    articles,
    backlinks,
    verifiedBacklinks,
    uniqueDomains,
    groupedUrls,
    uniqueSummary,
    keywords,
    compAudit,
    compGap,
    compAnchors,
    toxicRows,
    disavowText,
    contentGapRows,
    contentGapHeadings,
    serpHistory,
    kdResult,
    emailRows,
    emailFilterRows,
  ]);

  const handleSelectCampaign = useCallback(
    (id: string) => {
      setActiveCampaignId(id);
      if (persistEnabled) {
        void loadCampaignWorkspace(id);
      }
    },
    [persistEnabled, loadCampaignWorkspace]
  );

  const handleCreateCampaign = useCallback(
    async (name: string) => {
      try {
        const res = await fetch('/api/seo/campaigns', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name }),
        });
        if (!res.ok) throw new Error('Could not create campaign.');
        const data = (await res.json()) as { campaign: Campaign };
        setCampaigns((prev) => [data.campaign, ...prev]);
        setActiveCampaignId(data.campaign.id);
        applySnapshotData(null);
        setPersistEnabled(true);
        notify(`Created campaign "${data.campaign.name}".`, 'success');
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to create campaign.', 'error');
      }
    },
    [applySnapshotData, notify]
  );

  const handleDeleteCampaign = useCallback(
    async (id: string) => {
      try {
        await fetch(`/api/seo/campaigns/${encodeURIComponent(id)}`, { method: 'DELETE' });
        setCampaigns((prev) => prev.filter((c) => c.id !== id));
        setActiveCampaignId('default');
        void loadCampaignWorkspace('default');
        notify('Campaign deleted.', 'info');
      } catch {
        notify('Could not delete campaign.', 'error');
      }
    },
    [loadCampaignWorkspace, notify]
  );

  const updateTableState = useCallback((patch: Partial<LiveTableControlState>) => {
    setTableState((prev) => ({ ...prev, ...patch }));
  }, []);

  // -------------------------------------------------------------------------
  // Chunked Core API Handlers (with live ProgressBanner + Stop support)
  // -------------------------------------------------------------------------
  const handleDetectPages = useCallback(
    async (url: string) => {
      setBusy('detect-pages');
      try {
        const res = await fetch('/api/seo/detect-pages', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url, delaySec: requestDelay }),
        });
        const data = (await res.json()) as { info?: PaginationInfo; error?: string };
        if (!res.ok || !data.info) throw new Error(data.error || 'Pagination detection failed.');
        setPaginationInfo(data.info);
        notify(`Detected ${data.info.total} pages (${data.info.mode} mode).`, 'success');
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Detect failed.', 'error');
        throw err;
      } finally {
        setBusy(null);
      }
    },
    [requestDelay, notify]
  );

  const handleFetchArticles = useCallback(
    async (fromPage: number, toPage: number) => {
      if (!paginationInfo) {
        notify('Detect pagination pages first.', 'error');
        return;
      }
      const cappedTo = Math.min(toPage, fromPage + 49);
      const totalPages = Math.max(1, cappedTo - fromPage + 1);
      const chunkSize = 5;
      const controller = new AbortController();
      abortRef.current = controller;
      setBusy('fetch-articles');
      setFetchErrors([]);
      setProgress({ task: 'fetch-articles', label: 'Fetching articles from category pages...', done: 0, total: totalPages });

      const collected: ArticleRow[] = [];
      const errors: string[] = [];
      const seen = new Set<string>();
      try {
        let done = 0;
        for (let p = fromPage; p <= cappedTo; p += chunkSize) {
          if (controller.signal.aborted) break;
          const endP = Math.min(cappedTo, p + chunkSize - 1);
          const res = await fetch('/api/seo/fetch-articles', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({ info: paginationInfo, pageFrom: p, pageTo: endP, delaySec: requestDelay }),
          });
          const data = (await res.json()) as { rows?: ArticleRow[]; errors?: string[]; error?: string };
          if (!res.ok) throw new Error(data.error || 'Failed to fetch articles.');
          for (const row of data.rows || []) {
            if (!seen.has(row.articleUrl)) {
              seen.add(row.articleUrl);
              collected.push(row);
            }
          }
          if (data.errors?.length) errors.push(...data.errors);
          setArticles([...collected]);
          setFetchErrors([...errors]);
          done += endP - p + 1;
          setProgress({
            task: 'fetch-articles',
            label: `Fetched pages ${fromPage}–${endP} (${collected.length} articles)`,
            done,
            total: totalPages,
          });
        }
        notify(`Collected ${collected.length} articles.`, 'success');
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          notify(err instanceof Error ? err.message : 'Fetch articles failed.', 'error');
        }
      } finally {
        abortRef.current = null;
        setProgress(null);
        setBusy(null);
      }
    },
    [paginationInfo, requestDelay, notify]
  );

  const handleExtractBacklinks = useCallback(
    async (selectedUrls: string[], workers = 5) => {
      if (!selectedUrls.length) {
        notify('Select at least one article first.', 'error');
        return;
      }
      const list = selectedUrls.slice(0, 120);
      const chunks = chunkArray(list, 8);
      const controller = new AbortController();
      abortRef.current = controller;
      setBusy('extract-backlinks');
      setVerifiedBacklinks(null);
      setExtractErrors([]);
      setProgress({
        task: 'extract-backlinks',
        label: 'Extracting external backlinks...',
        done: 0,
        total: list.length,
      });

      const allLinks: BacklinkRecord[] = [];
      const allErrs: Array<{ url: string; error: string }> = [];
      try {
        let done = 0;
        for (const batch of chunks) {
          if (controller.signal.aborted) break;
          const res = await fetch('/api/seo/extract-backlinks', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({ urls: batch, delaySec: requestDelay, workers }),
          });
          const data = (await res.json()) as {
            links?: BacklinkRecord[];
            errors?: Array<{ url: string; error: string }>;
            error?: string;
          };
          if (!res.ok) throw new Error(data.error || 'Backlink extraction failed.');
          allLinks.push(...(data.links || []));
          if (data.errors?.length) allErrs.push(...data.errors);
          setBacklinks([...allLinks]);
          setExtractErrors([...allErrs]);
          done += batch.length;
          setProgress({
            task: 'extract-backlinks',
            label: `Extracted ${allLinks.length} backlinks so far...`,
            done,
            total: list.length,
          });
        }
        void loadHistory();
        notify(`Extracted ${allLinks.length} external backlinks.`, 'success');
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          notify(err instanceof Error ? err.message : 'Extraction failed.', 'error');
        }
      } finally {
        abortRef.current = null;
        setProgress(null);
        setBusy(null);
      }
    },
    [requestDelay, loadHistory, notify]
  );

  const handleVerifyBacklinks = useCallback(
    async (workers = 6) => {
      if (!backlinks.length) {
        notify('Extract backlinks before verifying.', 'error');
        return;
      }
      const list = backlinks.slice(0, 200);
      const chunks = chunkArray(list, 15);
      const controller = new AbortController();
      abortRef.current = controller;
      setBusy('verify-backlinks');
      setProgress({
        task: 'verify-backlinks',
        label: 'Verifying live HTTP status...',
        done: 0,
        total: list.length,
      });

      const verified: BacklinkRecord[] = [];
      try {
        let done = 0;
        for (const batch of chunks) {
          if (controller.signal.aborted) break;
          const res = await fetch('/api/seo/verify-backlinks', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({ rows: batch, workers }),
          });
          const data = (await res.json()) as { rows?: BacklinkRecord[]; error?: string };
          if (!res.ok) throw new Error(data.error || 'Verification failed.');
          verified.push(...(data.rows || []));
          setVerifiedBacklinks([...verified]);
          done += batch.length;
          setProgress({
            task: 'verify-backlinks',
            label: `Verified ${done}/${list.length} backlinks...`,
            done,
            total: list.length,
          });
        }
        void loadHistory();
        const liveCount = verified.filter((r) => r.backlinkStatus === 'Live').length;
        notify(`Verified ${liveCount}/${verified.length} links live.`, 'success');
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          notify(err instanceof Error ? err.message : 'Verification failed.', 'error');
        }
      } finally {
        abortRef.current = null;
        setProgress(null);
        setBusy(null);
      }
    },
    [backlinks, loadHistory, notify]
  );

  const handleGroupDomains = useCallback(
    async (items: Array<Record<string, string>>) => {
      setBusy('unique-domains');
      try {
        const res = await fetch('/api/seo/unique-domains', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ items }),
        });
        const data = (await res.json()) as {
          uniqueRows?: UniqueDomainRow[];
          allGroupedRows?: GroupedUrlRow[];
          summary?: { totalUrls: number; uniqueDomains: number; duplicateDomainUrls: number };
          error?: string;
        };
        if (!res.ok) throw new Error(data.error || 'Grouping failed.');
        setUniqueDomains(data.uniqueRows || []);
        setGroupedUrls(data.allGroupedRows || []);
        setUniqueSummary(data.summary || null);
        void loadHistory();
        notify(`Found ${data.summary?.uniqueDomains || 0} unique root domains.`, 'success');
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Grouping failed.', 'error');
      } finally {
        setBusy(null);
      }
    },
    [loadHistory, notify]
  );

  const handleRunKeywordSeed = useCallback(
    async (seed: string, maxIdeas = 35) => {
      setBusy('keyword-research');
      try {
        const res = await fetch('/api/seo/keyword-research', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode: 'seed', seed, maxIdeas }),
        });
        const data = (await res.json()) as { rows?: KeywordRow[]; error?: string };
        if (!res.ok) throw new Error(data.error || 'Keyword research failed.');
        setKeywords(data.rows || []);
        void loadHistory();
        notify(`Found ${(data.rows || []).length} keyword ideas.`, 'success');
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Keyword research failed.', 'error');
      } finally {
        setBusy(null);
      }
    },
    [loadHistory, notify]
  );

  const handleRunKeywordOnpage = useCallback(
    async (url: string, topN = 25) => {
      setBusy('keyword-research');
      try {
        const res = await fetch('/api/seo/keyword-research', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode: 'onpage', url, topN }),
        });
        const data = (await res.json()) as { rows?: KeywordRow[]; error?: string };
        if (!res.ok) throw new Error(data.error || 'On-page extraction failed.');
        setKeywords(data.rows || []);
        void loadHistory();
        notify(`Extracted ${(data.rows || []).length} on-page keywords.`, 'success');
      } catch (err) {
        notify(err instanceof Error ? err.message : 'On-page extraction failed.', 'error');
      } finally {
        setBusy(null);
      }
    },
    [loadHistory, notify]
  );

  const handleRunCompAudit = useCallback(
    async (yourUrl: string, compUrls: string[]) => {
      setBusy('competitor-audit');
      try {
        const res = await fetch('/api/seo/competitor-audit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ yourUrl, compUrls }),
        });
        const data = (await res.json()) as { rows?: CompetitorAuditRow[]; error?: string };
        if (!res.ok) throw new Error(data.error || 'Audit failed.');
        setCompAudit(data.rows || []);
        void loadHistory();
        notify(`Audited ${(data.rows || []).length} websites.`, 'success');
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Audit failed.', 'error');
      } finally {
        setBusy(null);
      }
    },
    [loadHistory, notify]
  );

  const handleRunCompGap = useCallback(
    async (yourDomain: string, compDomains: string[]) => {
      setBusy('competitor-gap');
      try {
        const res = await fetch('/api/seo/competitor-gap', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ yourDomain, compDomains, backlinks }),
        });
        const data = (await res.json()) as {
          gapRows?: CompetitorGapRow[];
          anchorRows?: CompetitorAnchorRow[];
          error?: string;
        };
        if (!res.ok) throw new Error(data.error || 'Gap analysis failed.');
        setCompGap(data.gapRows || []);
        setCompAnchors(data.anchorRows || []);
        void loadHistory();
        notify(`Found ${(data.gapRows || []).length} gap domains.`, 'success');
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Gap analysis failed.', 'error');
      } finally {
        setBusy(null);
      }
    },
    [backlinks, loadHistory, notify]
  );

  const handleRunToxicAudit = useCallback(
    async (
      entries: Array<{ url: string; anchor?: string; linkType?: string; title?: string }>,
      targetDomain: string,
      threshold: number
    ) => {
      const list = entries.slice(0, 150);
      const chunks = chunkArray(list, 15);
      const controller = new AbortController();
      abortRef.current = controller;
      setBusy('toxic-audit');
      setProgress({
        task: 'toxic-audit',
        label: 'Auditing URLs for spam toxicity & DA/PA...',
        done: 0,
        total: list.length,
      });

      const allRows: ToxicAuditRow[] = [];
      let lastDisavow = '';
      try {
        let done = 0;
        for (const batch of chunks) {
          if (controller.signal.aborted) break;
          const res = await fetch('/api/seo/toxic-audit', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({ entries: batch, targetDomain, threshold }),
          });
          const data = (await res.json()) as {
            rows?: ToxicAuditRow[];
            disavowText?: string;
            error?: string;
          };
          if (!res.ok) throw new Error(data.error || 'Toxic audit failed.');
          allRows.push(...(data.rows || []));
          if (data.disavowText) lastDisavow = data.disavowText;
          setToxicRows([...allRows]);
          const disavowDomains = Array.from(
            new Set(allRows.filter((r) => r.spamScoreNum >= threshold).map((r) => `domain:${r.rootDomain}`))
          );
          setDisavowText(
            disavowDomains.length
              ? `# Generated disavow list (spam >= ${threshold}%)\n${disavowDomains.join('\n')}`
              : lastDisavow
          );
          done += batch.length;
          setProgress({
            task: 'toxic-audit',
            label: `Audited ${done}/${list.length} URLs...`,
            done,
            total: list.length,
          });
        }
        void loadHistory();
        notify(`Audited ${allRows.length} URLs for spam toxicity.`, 'success');
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          notify(err instanceof Error ? err.message : 'Toxic audit failed.', 'error');
        }
      } finally {
        abortRef.current = null;
        setProgress(null);
        setBusy(null);
      }
    },
    [loadHistory, notify]
  );

  const handleRunContentGap = useCallback(
    async (yourUrl: string, compUrls: string[]) => {
      setBusy('content-gap');
      try {
        const res = await fetch('/api/seo/content-gap', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ yourUrl, compUrls }),
        });
        const data = (await res.json()) as {
          gapRows?: ContentGapRow[];
          headingsRows?: Array<{ competitorUrl: string; heading: string }>;
          error?: string;
        };
        if (!res.ok) throw new Error(data.error || 'Content gap failed.');
        setContentGapRows(data.gapRows || []);
        setContentGapHeadings(data.headingsRows || []);
        void loadHistory();
        notify(`Found ${(data.gapRows || []).length} missing topics.`, 'success');
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Content gap failed.', 'error');
      } finally {
        setBusy(null);
      }
    },
    [loadHistory, notify]
  );

  const handleTrackSerp = useCallback(
    async (keyword: string, targetDomain: string) => {
      setBusy('serp-track');
      try {
        const res = await fetch('/api/seo/serp-track', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ keyword, targetDomain }),
        });
        const data = (await res.json()) as { entry?: SerpHistoryRow; error?: string };
        if (!res.ok || !data.entry) throw new Error(data.error || 'SERP check failed.');
        setSerpHistory((prev) => [data.entry!, ...prev]);
        void loadHistory();
        notify(`Rank for "${keyword}": ${data.entry.rankLabel}`, 'success');
      } catch (err) {
        notify(err instanceof Error ? err.message : 'SERP check failed.', 'error');
      } finally {
        setBusy(null);
      }
    },
    [loadHistory, notify]
  );

  const handleCheckKd = useCallback(
    async (keyword: string) => {
      setBusy('keyword-difficulty');
      try {
        const res = await fetch('/api/seo/keyword-difficulty', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ keyword }),
        });
        const data = (await res.json()) as { result?: KeywordDifficultyResult; error?: string };
        if (!res.ok || !data.result) throw new Error(data.error || 'KD lookup failed.');
        setKdResult(data.result);
        void loadHistory();
        notify(`KD score for "${keyword}": ${data.result.kdScore}/100`, 'success');
      } catch (err) {
        notify(err instanceof Error ? err.message : 'KD lookup failed.', 'error');
      } finally {
        setBusy(null);
      }
    },
    [loadHistory, notify]
  );

  const handleExtractEmails = useCallback(
    async (
      urls: string[],
      opts: { maxPages: number; deepScan: boolean; workers: number }
    ) => {
      const list = Array.from(new Set(urls.filter(Boolean))).slice(0, 60);
      const chunks = chunkArray(list, 4);
      const controller = new AbortController();
      abortRef.current = controller;
      setBusy('extract-emails');
      setProgress({
        task: 'extract-emails',
        label: 'Crawling contact & editorial pages for emails...',
        done: 0,
        total: list.length,
      });

      const collected: EmailExtractionRow[] = [];
      try {
        let done = 0;
        for (const batch of chunks) {
          if (controller.signal.aborted) break;
          const res = await fetch('/api/seo/extract-emails', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({ urls: batch, ...opts, delaySec: requestDelay }),
          });
          const data = (await res.json()) as { rows?: EmailExtractionRow[]; error?: string };
          if (!res.ok) throw new Error(data.error || 'Email extraction failed.');
          collected.push(...(data.rows || []));
          setEmailRows([...collected]);
          done += batch.length;
          setProgress({
            task: 'extract-emails',
            label: `Scanned ${done}/${list.length} sites (${collected.reduce((s, r) => s + r.emailCount, 0)} emails)`,
            done,
            total: list.length,
          });
        }
        void loadHistory();
        const total = collected.reduce((s, r) => s + r.emailCount, 0);
        notify(`Found ${total} emails across ${collected.length} sites.`, 'success');
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          notify(err instanceof Error ? err.message : 'Email extraction failed.', 'error');
        }
      } finally {
        abortRef.current = null;
        setProgress(null);
        setBusy(null);
      }
    },
    [requestDelay, loadHistory, notify]
  );

  const handleClearHistory = useCallback(async () => {
    try {
      await fetch('/api/seo/history', { method: 'DELETE' });
      setHistoryItems([]);
      notify('SQLite scan history cleared.', 'info');
    } catch {
      notify('Failed to clear history.', 'error');
    }
  }, [notify]);

  const handleDeleteBacklinks = useCallback(
    (urlsToRemove: string[]) => {
      const drop = new Set(urlsToRemove);
      setBacklinks((prev) => prev.filter((b) => !drop.has(b.backlinkUrl)));
      setVerifiedBacklinks((prev) => (prev ? prev.filter((b) => !drop.has(b.backlinkUrl)) : null));
      notify(`Removed ${urlsToRemove.length} backlink row(s).`, 'info');
    },
    [notify]
  );

  const handleDeleteEmailRows = useCallback(
    (websitesToRemove: string[]) => {
      const drop = new Set(websitesToRemove);
      setEmailRows((prev) => prev.filter((r) => !drop.has(r.website)));
      notify(`Removed ${websitesToRemove.length} website row(s).`, 'info');
    },
    [notify]
  );

  // -------------------------------------------------------------------------
  // Live AI Workspace Context Snapshot
  // -------------------------------------------------------------------------
  const contextSnapshot: WorkspaceContextSnapshot = useMemo(() => {
    const dofollow = backlinks.filter((b) => b.type === 'DoFollow').length;
    const nofollow = backlinks.length - dofollow;
    const verifiedLive = (verifiedBacklinks || []).filter((b) => b.backlinkStatus === 'Live').length;
    const brokenLinks = (verifiedBacklinks || []).filter(
      (b) => b.backlinkStatus && b.backlinkStatus !== 'Live'
    ).length;
    const totalEmails = emailRows.reduce((s, r) => s + r.emailCount, 0);
    const vendorSites = emailRows.filter((r) =>
      /vendor|reseller|agency/i.test(r.vendorSignals || r.siteType)
    ).length;
    const topDomains =
      activePage === 'email-extraction'
        ? emailRows.slice(0, 6).map((r) => ({ domain: r.rootDomain, info: r.bestEmail || 'no email' }))
        : uniqueDomains.length
        ? uniqueDomains.slice(0, 6).map((u) => ({ domain: u.rootDomain, info: `${u.matchedUrlsCount} urls` }))
        : backlinks.slice(0, 6).map((b) => ({ domain: b.rootDomain, info: b.type }));

    return {
      activePage,
      tableState,
      counts: {
        articles: articles.length,
        backlinks: backlinks.length,
        dofollow,
        nofollow,
        verifiedLive,
        brokenLinks,
        uniqueDomains: uniqueDomains.length,
        toxicHighRisk: toxicRows.filter((t) => t.spamScoreNum >= 60).length,
        emailsSites: emailRows.length,
        totalEmails,
        vendorSites,
        keywords: keywords.length,
        competitors: compAudit.length,
        contentGaps: contentGapRows.length,
      },
      lastDetectedPagination: paginationInfo
        ? { url: paginationInfo.firstUrl, total: paginationInfo.total, mode: paginationInfo.mode }
        : null,
      topDomains,
      customWidgetsCount: customWidgets.length,
    };
  }, [
    activePage,
    tableState,
    articles.length,
    backlinks,
    verifiedBacklinks,
    uniqueDomains,
    toxicRows,
    emailRows,
    keywords.length,
    compAudit.length,
    contentGapRows.length,
    paginationInfo,
    customWidgets.length,
  ]);

  // -------------------------------------------------------------------------
  // Live AI Action Executor (ALL 21 Actions Wired)
  // -------------------------------------------------------------------------
  const handleExecuteAiAction = useCallback(
    async (
      action: PlannedAction
    ): Promise<{
      summary: string;
      spokenSummary?: string;
      notepadFile?: ChatMessage['notepadFile'];
    }> => {
      const p = action.params || {};
      switch (action.type) {
        case 'navigate': {
          if (p.page) setActivePage(p.page);
          return { summary: `Page switch kar diya: ${p.page || activePage}.` };
        }
        case 'detect_pages': {
          if (!p.url) return { summary: 'URL nahi mila. Baraye meharbani category URL dein.' };
          setActivePage('backlink-finder');
          await handleDetectPages(p.url);
          return { summary: `${p.url} ke pagination pages detect kar liye gaye.` };
        }
        case 'fetch_articles': {
          setActivePage('backlink-finder');
          await handleFetchArticles(p.pageFrom || 1, p.pageTo || 3);
          return { summary: `Pages ${p.pageFrom || 1}–${p.pageTo || 3} ke articles fetch kar diye.` };
        }
        case 'extract_backlinks': {
          setActivePage('backlink-finder');
          const urls = articles.filter((a) => a.select).map((a) => a.articleUrl);
          if (!urls.length) return { summary: 'Pehle articles fetch aur select karein.' };
          await handleExtractBacklinks(urls, 5);
          return { summary: `${urls.length} selected articles se backlinks extraction mukammal.` };
        }
        case 'verify_backlinks': {
          setActivePage('backlink-finder');
          if (!backlinks.length) return { summary: 'Pehle backlinks extract karein.' };
          await handleVerifyBacklinks(6);
          return { summary: 'Live backlink verification mukammal ho gayi.' };
        }
        case 'group_unique_domains': {
          setActivePage('unique-domains');
          if (!backlinks.length) return { summary: 'Session mein koi backlinks nahi mile.' };
          await handleGroupDomains(
            backlinks.map((b) => ({
              url: b.backlinkUrl,
              anchorText: b.anchorText,
              sourceArticleUrl: b.sourceArticleUrl,
              type: b.type,
            }))
          );
          return { summary: 'Session backlinks ko unique root domains mein group kar diya.' };
        }
        case 'domain_filter': {
          setActivePage('domain-filtering');
          return {
            summary:
              'Domain Filtering page khol diya. CSV/Excel/TXT upload kar ke allowlist aur blocklist apply karein.',
          };
        }
        case 'keyword_research': {
          setActivePage('keyword-research');
          if (p.keyword) {
            await handleRunKeywordSeed(p.keyword, 35);
            return { summary: `"${p.keyword}" ke liye keyword research complete.` };
          }
          if (p.url) {
            await handleRunKeywordOnpage(p.url, 25);
            return { summary: `${p.url} se on-page keywords nikal liye.` };
          }
          return { summary: 'Seed keyword ya URL batayein.' };
        }
        case 'competitor_audit': {
          setActivePage('competitor-analysis');
          const yourUrl = p.yourUrl || p.url || '';
          const compUrls = p.compUrls || [];
          if (!yourUrl && !compUrls.length) {
            return { summary: 'Apni URL aur competitor URLs batayein audit ke liye.' };
          }
          await handleRunCompAudit(yourUrl, compUrls);
          return { summary: 'Competitor on-page SEO audit mukammal ho gaya.' };
        }
        case 'competitor_gap': {
          setActivePage('competitor-analysis');
          const target = p.targetDomain || p.yourUrl || '';
          const comps = p.compUrls || [];
          if (!target || !comps.length || !backlinks.length) {
            return {
              summary: 'Gap analysis ke liye apna domain, competitor domains, aur session backlinks chahiye.',
            };
          }
          await handleRunCompGap(target, comps);
          return { summary: 'Competitor backlink & anchor gap analysis complete.' };
        }
        case 'toxic_audit': {
          setActivePage('toxic-audit');
          if (!backlinks.length) return { summary: 'Toxic audit ke liye pehle backlinks extract karein.' };
          await handleRunToxicAudit(
            backlinks.map((b) => ({
              url: b.backlinkUrl,
              anchor: b.anchorText,
              linkType: b.type,
              title: b.articleTitle,
            })),
            p.targetDomain || '',
            p.threshold || 60
          );
          return { summary: 'Toxic backlink audit aur disavow.txt ready hai.' };
        }
        case 'content_gap': {
          setActivePage('content-gap');
          const yourUrl = p.yourUrl || p.url || '';
          const compUrls = p.compUrls || [];
          if (!yourUrl || !compUrls.length) {
            return { summary: 'Content gap ke liye apna URL aur competitor URLs dein.' };
          }
          await handleRunContentGap(yourUrl, compUrls);
          return { summary: 'Content gap topics aur heading outlines tayar hain.' };
        }
        case 'serp_track': {
          setActivePage('serp-tracker');
          if (!p.keyword || !p.targetDomain) {
            return { summary: 'SERP check ke liye keyword aur target domain dono dein.' };
          }
          await handleTrackSerp(p.keyword, p.targetDomain);
          return { summary: `"${p.keyword}" ke liye ${p.targetDomain} ki live ranking check ho gayi.` };
        }
        case 'keyword_difficulty': {
          setActivePage('keyword-difficulty');
          if (!p.keyword) return { summary: 'Keyword difficulty check ke liye keyword batayein.' };
          await handleCheckKd(p.keyword);
          return { summary: `"${p.keyword}" ka Keyword Difficulty score tayar hai.` };
        }
        case 'extract_emails': {
          setActivePage('email-extraction');
          const urls = p.url
            ? [p.url]
            : Array.from(new Set(backlinks.map((b) => b.rootDomain).filter(Boolean)))
                .slice(0, 20)
                .map((d) => `https://${d}`);
          if (!urls.length) return { summary: 'Email extraction ke liye URL ya session backlinks chahiye.' };
          await handleExtractEmails(urls, { maxPages: 6, deepScan: true, workers: 2 });
          return { summary: `${urls.length} websites par deep email extraction complete.` };
        }
        case 'table_filter': {
          updateTableState({
            ...(p.relFilter !== undefined ? { relFilter: p.relFilter } : {}),
            ...(p.dedupMode !== undefined ? { dedupMode: p.dedupMode } : {}),
            ...(p.hideVendors !== undefined ? { hideVendors: p.hideVendors } : {}),
            ...(p.onlyWithEmails !== undefined ? { onlyWithEmails: p.onlyWithEmails } : {}),
            ...(p.onlySameDomain !== undefined ? { onlySameDomain: p.onlySameDomain } : {}),
            ...(p.onlyGmail !== undefined ? { onlyGmail: p.onlyGmail } : {}),
            ...(p.onlyClean !== undefined ? { onlyClean: p.onlyClean } : {}),
            ...(p.search !== undefined ? { search: p.search } : {}),
          });
          return { summary: 'Live table filters bina reload ke apply kar diye gaye.' };
        }
        case 'table_sort': {
          updateTableState({
            ...(p.sortBy ? { sortBy: p.sortBy } : {}),
            ...(p.sortDir ? { sortDir: p.sortDir } : {}),
          });
          return { summary: `Table ko ${p.sortBy || 'default'} (${p.sortDir || 'desc'}) ke hisab se sort kar diya.` };
        }
        case 'suggest_best': {
          updateTableState({
            relFilter: 'DoFollow',
            hideVendors: true,
            onlyClean: true,
          });
          const bestLinks = backlinks.filter((b) => b.type === 'DoFollow').slice(0, 5);
          const list = bestLinks.length
            ? bestLinks.map((b, i) => `${i + 1}. ${b.rootDomain} (${b.anchorText || 'link'})`).join('\n')
            : 'Abhi filters apply kar diye (DoFollow + Clean + Vendors hidden).';
          return {
            summary: `Best clean DoFollow filter apply ho gaya.\n${list}`,
            spokenSummary: 'Best clean DoFollow sites filter kar di hain.',
          };
        }
        case 'reset_table': {
          setTableState(INITIAL_TABLE_STATE);
          return { summary: 'Saare table filters reset kar diye gaye.' };
        }
        case 'export_notepad': {
          const scope = p.scope || 'active';
          let rows: Array<Record<string, unknown>> = [];
          let title = 'SEO Smart Crawler Export';
          if (scope === 'emails' || (scope === 'active' && activePage === 'email-extraction')) {
            rows = emailRows.map((e) => ({
              Website: e.website,
              BestEmail: e.bestEmail,
              SameDomain: e.sameDomainEmailsAll,
              Gmail: e.gmailFreeEmails,
            }));
            title = 'Extracted Emails';
          } else if (scope === 'toxic' || (scope === 'active' && activePage === 'toxic-audit')) {
            rows = toxicRows.map((t) => ({ ...t }));
            title = 'Toxic Backlink Audit';
          } else if (scope === 'keywords' || (scope === 'active' && activePage === 'keyword-research')) {
            rows = keywords.map((k) => ({ ...k }));
            title = 'Keyword Research';
          } else if (scope === 'unique-domains' || (scope === 'active' && activePage === 'unique-domains')) {
            rows = uniqueDomains.map((u) => ({ ...u }));
            title = 'Unique Domains';
          } else if (scope === 'verified' && verifiedBacklinks) {
            rows = verifiedBacklinks.map((b) => ({ ...b }));
            title = 'Verified Backlinks';
          } else {
            rows = backlinks.map((b) => ({ ...b }));
            title = 'Backlinks Report';
          }
          const artifact = buildNotepadArtifact(rows, title, p.filename);
          return {
            summary: `${artifact.filename} ready hai (${rows.length} rows). Neeche card se download kar lein.`,
            spokenSummary: 'Aapki notepad file tayar hai, download button par click karein.',
            notepadFile: artifact,
          };
        }
        case 'add_widget': {
          const widget: ModularWidget = {
            id: `w-${Date.now()}`,
            title: p.widgetTitle || 'Custom Filter',
            description: p.widgetDescription || 'AI-added modular quick filter',
            payload: {
              relFilter: p.relFilter,
              hideVendors: p.hideVendors,
              onlyWithEmails: p.onlyWithEmails,
              onlySameDomain: p.onlySameDomain,
              search: p.search,
            },
            createdAt: new Date().toISOString(),
          };
          setCustomWidgets((prev) => [...prev, widget]);
          void fetch('/api/seo/widgets', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(widget),
          }).catch(() => {});
          return { summary: `Naya quick-filter button "${widget.title}" SQLite mein save kar ke toolbar mein add kar diya.` };
        }
        default:
          return { summary: 'Done.' };
      }
    },
    [
      activePage,
      articles,
      backlinks,
      verifiedBacklinks,
      uniqueDomains,
      toxicRows,
      emailRows,
      keywords,
      handleDetectPages,
      handleFetchArticles,
      handleExtractBacklinks,
      handleVerifyBacklinks,
      handleGroupDomains,
      handleRunKeywordSeed,
      handleRunKeywordOnpage,
      handleRunCompAudit,
      handleRunCompGap,
      handleRunToxicAudit,
      handleRunContentGap,
      handleTrackSerp,
      handleCheckKd,
      handleExtractEmails,
      updateTableState,
    ]
  );

  const handleApplyWidget = (w: ModularWidget) => {
    if (!w.payload) return;
    updateTableState({
      ...(w.payload.relFilter !== undefined ? { relFilter: w.payload.relFilter } : {}),
      ...(w.payload.hideVendors !== undefined ? { hideVendors: w.payload.hideVendors } : {}),
      ...(w.payload.onlyWithEmails !== undefined ? { onlyWithEmails: w.payload.onlyWithEmails } : {}),
      ...(w.payload.onlySameDomain !== undefined ? { onlySameDomain: w.payload.onlySameDomain } : {}),
      ...(w.payload.search !== undefined ? { search: w.payload.search } : {}),
    });
    notify(`Applied filter: ${w.title}`, 'info');
  };

  const handleRemoveWidget = (id: string) => {
    setCustomWidgets((prev) => prev.filter((w) => w.id !== id));
    void fetch(`/api/seo/widgets/${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {});
  };

  return (
    <div className="min-h-screen">
      <SeoCrawlerWorkspace
        activePage={activePage}
        onNavigate={setActivePage}
        isDrawerOpen={isDrawerOpen}
        onToggleDrawer={() => setIsDrawerOpen((v) => !v)}
        themeMode={themeMode}
        onChangeTheme={setThemeMode}
        requestDelay={requestDelay}
        onChangeDelay={setRequestDelay}
        defaultExcluded={defaultExcluded}
        busy={busy}
        progress={progress}
        onStopTask={handleStopTask}
        onNotify={notify}
        campaigns={campaigns}
        activeCampaignId={activeCampaignId}
        persistEnabled={persistEnabled}
        onTogglePersist={setPersistEnabled}
        onSelectCampaign={handleSelectCampaign}
        onCreateCampaign={handleCreateCampaign}
        onDeleteCampaign={handleDeleteCampaign}
        tableState={tableState}
        onUpdateTableState={updateTableState}
        customWidgets={customWidgets}
        onApplyWidget={handleApplyWidget}
        onRemoveWidget={handleRemoveWidget}
        paginationInfo={paginationInfo}
        articles={articles}
        setArticles={setArticles}
        backlinks={backlinks}
        verifiedBacklinks={verifiedBacklinks}
        fetchErrors={fetchErrors}
        extractErrors={extractErrors}
        onDetectPages={handleDetectPages}
        onFetchArticles={handleFetchArticles}
        onExtractBacklinks={handleExtractBacklinks}
        onVerifyBacklinks={handleVerifyBacklinks}
        onDeleteBacklinks={handleDeleteBacklinks}
        uniqueDomains={uniqueDomains}
        groupedUrls={groupedUrls}
        uniqueSummary={uniqueSummary}
        onGroupDomains={handleGroupDomains}
        keywords={keywords}
        onRunKeywordSeed={handleRunKeywordSeed}
        onRunKeywordOnpage={handleRunKeywordOnpage}
        compAudit={compAudit}
        compGap={compGap}
        compAnchors={compAnchors}
        onRunCompAudit={handleRunCompAudit}
        onRunCompGap={handleRunCompGap}
        toxicRows={toxicRows}
        disavowText={disavowText}
        onRunToxicAudit={handleRunToxicAudit}
        contentGapRows={contentGapRows}
        contentGapHeadings={contentGapHeadings}
        onRunContentGap={handleRunContentGap}
        serpHistory={serpHistory}
        onTrackSerp={handleTrackSerp}
        kdResult={kdResult}
        onCheckKd={handleCheckKd}
        emailRows={emailRows}
        onExtractEmails={handleExtractEmails}
        onDeleteEmailRows={handleDeleteEmailRows}
        emailFilterRows={emailFilterRows}
        setEmailFilterRows={setEmailFilterRows}
        historyItems={historyItems}
        onClearHistory={handleClearHistory}
      />

      {/* Isolated Zero-Risk Modular AI Drawer */}
      <AiErrorBoundary>
        <ChatWithAiDrawer
          isOpen={isDrawerOpen}
          onClose={() => setIsDrawerOpen(false)}
          contextSnapshot={contextSnapshot}
          onExecuteAction={handleExecuteAiAction}
          onNotify={notify}
        />
      </AiErrorBoundary>

      {/* Lightweight Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-4 left-4 z-50 rounded-lg border px-3.5 py-2 text-xs font-medium shadow-lg transition-all ${
            toast.tone === 'error'
              ? 'border-rose-500/40 bg-rose-950/95 text-rose-100'
              : toast.tone === 'success'
              ? 'border-emerald-500/40 bg-emerald-950/95 text-emerald-100'
              : 'border-white/[0.15] bg-[#151C2B] text-slate-100'
          }`}
        >
          {toast.msg}
        </div>
      )}
    </div>
  );
}
