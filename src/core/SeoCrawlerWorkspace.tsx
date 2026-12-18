import { useState } from 'react';
import {
  Database,
  FileDown,
  FileSearch,
  Filter,
  Gauge,
  Globe2,
  History,
  LayoutDashboard,
  Link2,
  Mail,
  Menu,
  MessageSquareText,
  Moon,
  Plus,
  Search,
  Settings,
  ShieldAlert,
  Sparkles,
  Sun,
  Table2,
  Trash2,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { ProgressBanner } from './ProgressBanner';
import { DashboardPage } from './pages/DashboardPage';
import { BacklinkFinderPage } from './pages/BacklinkFinderPage';
import { DomainFilteringPage, UniqueDomainFinderPage } from './pages/DomainToolsPages';
import {
  CompetitorAnalysisPage,
  ContentGapPage,
  KeywordDifficultyPage,
  KeywordResearchPage,
  SerpTrackerPage,
  ToxicAuditPage,
} from './pages/ResearchAndAuditPages';
import { EmailExtractionPage, EmailFiltersPage } from './pages/EmailToolsPages';
import { ReportsCenterPage, ScanHistoryPage, SettingsPage } from './pages/MetaPages';
import type {
  ArticleRow,
  BacklinkRecord,
  Campaign,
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
  ProgressState,
  ScanHistoryItem,
  SerpHistoryRow,
  ToxicAuditRow,
  UniqueDomainRow,
  WorkspacePage,
} from '../shared/types';

interface NavItem {
  id: WorkspacePage;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  iconColor: string;
  activeBg: string;
}

const NAV_GROUPS: Array<{ title: string; items: NavItem[] }> = [
  {
    title: 'Overview',
    items: [
      {
        id: 'dashboard',
        label: 'Dashboard',
        icon: LayoutDashboard,
        iconColor: 'text-indigo-500 dark:text-indigo-400',
        activeBg: 'bg-gradient-to-r from-indigo-500/18 to-violet-500/12 border-indigo-400/35 text-indigo-800 dark:text-indigo-100',
      },
    ],
  },
  {
    title: 'Backlinks & Domains',
    items: [
      {
        id: 'backlink-finder',
        label: 'Backlink Finder',
        icon: Link2,
        iconColor: 'text-blue-500 dark:text-cyan-400',
        activeBg: 'bg-gradient-to-r from-blue-500/18 to-cyan-500/12 border-blue-400/35 text-blue-800 dark:text-cyan-100',
      },
      {
        id: 'unique-domains',
        label: 'Unique Domains',
        icon: Globe2,
        iconColor: 'text-cyan-500 dark:text-teal-400',
        activeBg: 'bg-gradient-to-r from-cyan-500/18 to-teal-500/12 border-cyan-400/35 text-cyan-800 dark:text-teal-100',
      },
      {
        id: 'domain-filtering',
        label: 'Domain Filtering',
        icon: Filter,
        iconColor: 'text-teal-500 dark:text-emerald-400',
        activeBg: 'bg-gradient-to-r from-teal-500/18 to-emerald-500/12 border-teal-400/35 text-teal-800 dark:text-emerald-100',
      },
    ],
  },
  {
    title: 'Outreach & Emails',
    items: [
      {
        id: 'email-extraction',
        label: 'Email Extraction',
        icon: Mail,
        iconColor: 'text-sky-500 dark:text-sky-400',
        activeBg: 'bg-gradient-to-r from-sky-500/18 to-indigo-500/12 border-sky-400/35 text-sky-800 dark:text-sky-100',
      },
      {
        id: 'email-filters',
        label: 'Email Filters',
        icon: Table2,
        iconColor: 'text-emerald-500 dark:text-teal-400',
        activeBg: 'bg-gradient-to-r from-emerald-500/18 to-cyan-500/12 border-emerald-400/35 text-emerald-800 dark:text-cyan-100',
      },
    ],
  },
  {
    title: 'Research & Tracking',
    items: [
      {
        id: 'keyword-research',
        label: 'Keyword Research',
        icon: Search,
        iconColor: 'text-amber-500 dark:text-amber-400',
        activeBg: 'bg-gradient-to-r from-amber-500/18 to-yellow-500/12 border-amber-400/35 text-amber-800 dark:text-amber-100',
      },
      {
        id: 'competitor-analysis',
        label: 'Competitor Analysis',
        icon: Users,
        iconColor: 'text-violet-500 dark:text-purple-400',
        activeBg: 'bg-gradient-to-r from-violet-500/18 to-purple-500/12 border-violet-400/35 text-violet-800 dark:text-purple-100',
      },
      {
        id: 'content-gap',
        label: 'Content Gap',
        icon: FileSearch,
        iconColor: 'text-fuchsia-500 dark:text-pink-400',
        activeBg: 'bg-gradient-to-r from-fuchsia-500/18 to-pink-500/12 border-fuchsia-400/35 text-fuchsia-800 dark:text-pink-100',
      },
      {
        id: 'serp-tracker',
        label: 'SERP Tracker',
        icon: TrendingUp,
        iconColor: 'text-emerald-500 dark:text-emerald-400',
        activeBg: 'bg-gradient-to-r from-emerald-500/18 to-green-500/12 border-emerald-400/35 text-emerald-800 dark:text-emerald-100',
      },
      {
        id: 'keyword-difficulty',
        label: 'Keyword Difficulty',
        icon: Gauge,
        iconColor: 'text-orange-500 dark:text-orange-400',
        activeBg: 'bg-gradient-to-r from-orange-500/18 to-amber-500/12 border-orange-400/35 text-orange-800 dark:text-orange-100',
      },
    ],
  },
  {
    title: 'Workspace',
    items: [
      {
        id: 'reports-center',
        label: 'Reports Center',
        icon: FileDown,
        iconColor: 'text-indigo-500 dark:text-blue-400',
        activeBg: 'bg-gradient-to-r from-indigo-500/18 to-blue-500/12 border-indigo-400/35 text-indigo-800 dark:text-blue-100',
      },
      {
        id: 'scan-history',
        label: 'Scan History',
        icon: History,
        iconColor: 'text-sky-500 dark:text-sky-400',
        activeBg: 'bg-gradient-to-r from-sky-500/18 to-cyan-500/12 border-sky-400/35 text-sky-800 dark:text-sky-100',
      },
      {
        id: 'settings',
        label: 'Settings',
        icon: Settings,
        iconColor: 'text-purple-500 dark:text-purple-400',
        activeBg: 'bg-gradient-to-r from-purple-500/18 to-indigo-500/12 border-purple-400/35 text-purple-800 dark:text-purple-100',
      },
    ],
  },
  {
    title: 'Link Safety',
    items: [
      {
        id: 'toxic-audit',
        label: 'Toxic Audit',
        icon: ShieldAlert,
        iconColor: 'text-rose-500 dark:text-rose-400',
        activeBg: 'bg-gradient-to-r from-rose-500/18 to-orange-500/12 border-rose-400/35 text-rose-800 dark:text-rose-100',
      },
    ],
  },
];

export interface SeoCrawlerWorkspaceProps {
  activePage: WorkspacePage;
  onNavigate: (page: WorkspacePage) => void;
  isDrawerOpen: boolean;
  onToggleDrawer: () => void;
  themeMode: 'dark' | 'light';
  onChangeTheme: (mode: 'dark' | 'light') => void;
  requestDelay: number;
  onChangeDelay: (sec: number) => void;
  defaultExcluded: string[];
  busy: string | null;
  progress: ProgressState | null;
  onStopTask: () => void;
  onNotify: (msg: string, tone?: 'info' | 'success' | 'error') => void;

  // Named campaigns + persistence toggle
  campaigns: Campaign[];
  activeCampaignId: string;
  persistEnabled: boolean;
  onTogglePersist: (enabled: boolean) => void;
  onSelectCampaign: (id: string) => void;
  onCreateCampaign: (name: string) => Promise<void>;
  onDeleteCampaign: (id: string) => Promise<void>;

  // Shared live filters + persistent AI modular widgets
  tableState: LiveTableControlState;
  onUpdateTableState: (patch: Partial<LiveTableControlState>) => void;
  customWidgets: ModularWidget[];
  onApplyWidget: (widget: ModularWidget) => void;
  onRemoveWidget: (id: string) => void;

  // Page 1: Backlink Finder
  paginationInfo: PaginationInfo | null;
  articles: ArticleRow[];
  setArticles: (rows: ArticleRow[]) => void;
  backlinks: BacklinkRecord[];
  verifiedBacklinks: BacklinkRecord[] | null;
  fetchErrors: string[];
  extractErrors: Array<{ url: string; error: string }>;
  onDetectPages: (url: string) => Promise<void>;
  onFetchArticles: (fromPage: number, toPage: number) => Promise<void>;
  onExtractBacklinks: (selectedUrls: string[], workers: number) => Promise<void>;
  onVerifyBacklinks: (workers: number) => Promise<void>;
  onDeleteBacklinks: (urlsToRemove: string[]) => void;

  // Page 2: Unique Domains
  uniqueDomains: UniqueDomainRow[];
  groupedUrls: GroupedUrlRow[];
  uniqueSummary: { totalUrls: number; uniqueDomains: number; duplicateDomainUrls: number } | null;
  onGroupDomains: (items: Array<Record<string, string>>) => Promise<void>;

  // Page 4: Keyword Research
  keywords: KeywordRow[];
  onRunKeywordSeed: (seed: string, maxIdeas: number) => Promise<void>;
  onRunKeywordOnpage: (url: string, topN: number) => Promise<void>;

  // Page 5: Competitor Analysis
  compAudit: CompetitorAuditRow[];
  compGap: CompetitorGapRow[];
  compAnchors: CompetitorAnchorRow[];
  onRunCompAudit: (yourUrl: string, compUrls: string[]) => Promise<void>;
  onRunCompGap: (yourDomain: string, compDomains: string[]) => Promise<void>;

  // Page 6: Toxic Audit
  toxicRows: ToxicAuditRow[];
  disavowText: string;
  onRunToxicAudit: (
    entries: Array<{ url: string; anchor?: string; linkType?: string; title?: string }>,
    targetDomain: string,
    threshold: number
  ) => Promise<void>;

  // Page 7: Content Gap
  contentGapRows: ContentGapRow[];
  contentGapHeadings: Array<{ competitorUrl: string; heading: string }>;
  onRunContentGap: (yourUrl: string, compUrls: string[]) => Promise<void>;

  // Page 8: SERP Tracker
  serpHistory: SerpHistoryRow[];
  onTrackSerp: (keyword: string, targetDomain: string) => Promise<void>;

  // Page 9: Keyword Difficulty
  kdResult: KeywordDifficultyResult | null;
  onCheckKd: (keyword: string) => Promise<void>;

  // Page 10 & 11: Email Tools
  emailRows: EmailExtractionRow[];
  onExtractEmails: (
    urls: string[],
    opts: { maxPages: number; deepScan: boolean; workers: number }
  ) => Promise<void>;
  onDeleteEmailRows: (websitesToRemove: string[]) => void;
  emailFilterRows: EmailFilterSpreadsheetRow[];
  setEmailFilterRows: (rows: EmailFilterSpreadsheetRow[]) => void;

  // Page 13: History
  historyItems: ScanHistoryItem[];
  onClearHistory: () => Promise<void>;
}

export function SeoCrawlerWorkspace(props: SeoCrawlerWorkspaceProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [creatingCampaign, setCreatingCampaign] = useState(false);
  const [newCampaignName, setNewCampaignName] = useState('');

  const activeNavLabel =
    NAV_GROUPS.flatMap((g) => g.items).find((i) => i.id === props.activePage)?.label ||
    'Dashboard';

  const activeCampaign =
    props.campaigns.find((c) => c.id === props.activeCampaignId) || null;

  const handleSelectPage = (page: WorkspacePage) => {
    props.onNavigate(page);
    setMobileMenuOpen(false);
  };

  const submitNewCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = newCampaignName.trim();
    if (!name) return;
    await props.onCreateCampaign(name);
    setNewCampaignName('');
    setCreatingCampaign(false);
  };

  const dashboardStats = {
    articles: props.articles.length,
    backlinks: props.backlinks.length,
    dofollow: props.backlinks.filter((b) => b.type === 'DoFollow').length,
    verifiedLive: (props.verifiedBacklinks || []).filter((b) => b.backlinkStatus === 'Live').length,
    uniqueDomains: props.uniqueDomains.length,
    toxicHighRisk: props.toxicRows.filter((t) => t.spamScoreNum >= 60).length,
    keywords: props.keywords.length,
    competitors: props.compAudit.length,
    contentGaps: props.contentGapRows.length,
    serpChecks: props.serpHistory.length,
    emailSites: props.emailRows.length,
    totalEmails: props.emailRows.reduce((s, r) => s + r.emailCount, 0),
    selectedFilterRows: props.emailFilterRows.length,
    historyCount: props.historyItems.length,
  };

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col bg-white/95 dark:bg-[#0D1326]/95 backdrop-blur border-r border-indigo-200/70 dark:border-indigo-400/15">
      {/* Brand Header */}
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-indigo-200/60 dark:border-white/[0.08] bg-gradient-to-r from-indigo-50/80 to-cyan-50/50 dark:from-indigo-600/15 dark:to-cyan-500/10 px-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-cyan-500 text-white shadow-md shadow-indigo-500/30">
            <Link2 className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-bold bg-gradient-to-r from-indigo-700 to-cyan-600 dark:from-indigo-200 dark:to-cyan-300 bg-clip-text text-transparent">
              SEO Smart Crawler
            </div>
            <div className="text-[10px] font-mono font-semibold text-indigo-500 dark:text-cyan-400">
              V23.1 Pro Suite
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="rounded-md p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white lg:hidden"
          aria-label="Close navigation menu"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Campaign / Workspace Persistence Switcher */}
      <div className="border-b border-indigo-100 dark:border-white/[0.07] bg-indigo-50/40 dark:bg-indigo-500/[0.06] px-3 py-2.5 space-y-2">
        <div className="flex items-center justify-between gap-1.5">
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-300">
            <Database className="h-3 w-3" />
            Campaign
          </span>
          <label className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700 dark:text-emerald-300 cursor-pointer">
            <input
              type="checkbox"
              checked={props.persistEnabled}
              onChange={(e) => props.onTogglePersist(e.target.checked)}
              className="accent-emerald-500 h-3 w-3"
            />
            Auto-save
          </label>
        </div>

        <div className="flex items-center gap-1">
          <select
            aria-label="Select campaign workspace"
            value={props.activeCampaignId}
            disabled={!props.persistEnabled}
            onChange={(e) => props.onSelectCampaign(e.target.value)}
            className="min-w-0 flex-1 rounded-md border border-indigo-200 dark:border-indigo-400/25 bg-white dark:bg-[#0B1020] px-2 py-1 text-[11px] font-medium text-slate-800 dark:text-slate-100 disabled:opacity-50"
          >
            {props.campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setCreatingCampaign((v) => !v)}
            title="New campaign"
            aria-label="New campaign"
            className="rounded-md bg-gradient-to-br from-indigo-500 to-violet-500 p-1.5 text-white shadow-sm hover:from-indigo-400 hover:to-violet-400"
          >
            <Plus className="h-3 w-3" />
          </button>
          {props.activeCampaignId !== 'default' && props.persistEnabled && (
            <button
              type="button"
              onClick={() => void props.onDeleteCampaign(props.activeCampaignId)}
              title="Delete campaign"
              aria-label="Delete campaign"
              className="rounded-md border border-rose-300/60 dark:border-rose-400/30 bg-rose-50 dark:bg-rose-500/12 p-1.5 text-rose-600 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-500/25"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          )}
        </div>

        {creatingCampaign && (
          <form onSubmit={(e) => void submitNewCampaign(e)} className="flex items-center gap-1">
            <input
              type="text"
              value={newCampaignName}
              onChange={(e) => setNewCampaignName(e.target.value)}
              placeholder="Client / site name..."
              autoFocus
              className="min-w-0 flex-1 rounded-md border border-indigo-400 bg-white dark:bg-[#0B1020] px-2 py-1 text-[11px] text-slate-900 dark:text-white focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-md bg-gradient-to-r from-emerald-500 to-teal-500 px-2.5 py-1 text-[11px] font-semibold text-white"
            >
              Add
            </button>
          </form>
        )}
      </div>

      {/* Vibrant Modular Sidebar Button: Chat with AI */}
      <div className="px-3 pt-3 pb-2">
        <button
          type="button"
          onClick={() => {
            props.onToggleDrawer();
            setMobileMenuOpen(false);
          }}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500 px-3 py-2.5 text-xs font-semibold text-white shadow-md shadow-violet-500/25 hover:from-indigo-400 hover:via-violet-400 hover:to-fuchsia-400 active:scale-[0.98] transition-all"
        >
          <MessageSquareText className="h-4 w-4 shrink-0" />
          <span className="truncate">Chat with AI</span>
        </button>
      </div>

      {/* Color-Coded Navigation Groups */}
      <nav className="flex-1 overflow-y-auto custom-scroll px-3 pb-4 space-y-4">
        {NAV_GROUPS.map((group) => (
          <div key={group.title}>
            <div className="px-2.5 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-indigo-300/60">
              {group.title}
            </div>
            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = props.activePage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectPage(item.id)}
                    className={`flex w-full items-center gap-2.5 rounded-lg border px-2.5 py-2 text-xs font-medium transition-all whitespace-nowrap ${
                      active
                        ? `${item.activeBg} shadow-sm font-semibold`
                        : 'border-transparent text-slate-600 dark:text-slate-300/85 hover:bg-indigo-50/70 dark:hover:bg-white/[0.05] hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Icon className={`h-3.5 w-3.5 shrink-0 ${item.iconColor}`} />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
    </div>
  );

  return (
    <div className="app-canvas flex h-screen overflow-hidden text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[252px] shrink-0 h-full">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-30 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/55 backdrop-blur-[2px]"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[268px] max-w-[84vw] h-full">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Global Top Header */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-indigo-200/70 dark:border-indigo-400/15 bg-white/85 dark:bg-[#0D1326]/85 backdrop-blur px-4 lg:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-1.5 text-slate-600 dark:text-slate-300 hover:bg-indigo-50 dark:hover:bg-white/[0.08] lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="truncate text-sm font-bold text-slate-900 dark:text-white">
              {activeNavLabel}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                props.onChangeTheme(props.themeMode === 'dark' ? 'light' : 'dark')
              }
              aria-label="Toggle color theme"
              className="rounded-lg border border-amber-300/60 dark:border-amber-400/30 bg-amber-50 dark:bg-amber-500/12 p-2 text-amber-600 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-500/20 transition-colors"
            >
              {props.themeMode === 'dark' ? (
                <Sun className="h-3.5 w-3.5" />
              ) : (
                <Moon className="h-3.5 w-3.5" />
              )}
            </button>
            <button
              type="button"
              onClick={props.onToggleDrawer}
              aria-label="Toggle Chat with AI drawer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500 px-3.5 py-2 text-xs font-semibold text-white shadow-md shadow-violet-500/25 hover:from-indigo-400 hover:via-violet-400 hover:to-fuchsia-400 active:scale-[0.98] transition-all whitespace-nowrap"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Chat with AI</span>
            </button>
          </div>
        </header>

        {/* Scrollable Workspace Content */}
        <main
          className={`flex-1 overflow-y-auto custom-scroll p-4 lg:p-6 transition-[padding] duration-200 ${
            props.isDrawerOpen ? 'md:pr-[436px]' : ''
          }`}
        >
          <div className="mx-auto max-w-6xl space-y-5">
            {/* Live Progress Bar with Stop Control */}
            {props.progress && (
              <ProgressBanner progress={props.progress} onStop={props.onStopTask} />
            )}

            {/* Dynamically Added Persistent Modular AI Quick-Filter Strip */}
            {props.customWidgets.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-indigo-200 dark:border-indigo-400/20 bg-indigo-50/70 dark:bg-indigo-500/8 px-3.5 py-2.5">
                <span className="text-[11px] font-medium text-indigo-700 dark:text-indigo-300 mr-1">
                  AI Quick Filters:
                </span>
                {props.customWidgets.map((w) => (
                  <div
                    key={w.id}
                    className="inline-flex items-center rounded-lg border border-indigo-300 dark:border-indigo-400/30 bg-white dark:bg-[#111827] overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => props.onApplyWidget(w)}
                      title={w.description}
                      className="px-2.5 py-1 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-indigo-50 dark:hover:bg-indigo-500/15 transition-colors"
                    >
                      {w.title}
                    </button>
                    <button
                      type="button"
                      onClick={() => props.onRemoveWidget(w.id)}
                      aria-label={`Remove ${w.title}`}
                      className="px-1.5 py-1 text-slate-400 hover:text-rose-500 border-l border-slate-200 dark:border-white/[0.08]"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Render Active Page */}
            {props.activePage === 'dashboard' && (
              <DashboardPage
                activeCampaign={activeCampaign}
                persistEnabled={props.persistEnabled}
                stats={dashboardStats}
                onNavigate={props.onNavigate}
                onOpenAi={() => {
                  if (!props.isDrawerOpen) props.onToggleDrawer();
                }}
              />
            )}

            {props.activePage === 'backlink-finder' && (
              <BacklinkFinderPage
                paginationInfo={props.paginationInfo}
                articles={props.articles}
                setArticles={props.setArticles}
                backlinks={props.backlinks}
                verifiedBacklinks={props.verifiedBacklinks}
                tableState={props.tableState}
                onUpdateTableState={props.onUpdateTableState}
                onDetectPages={props.onDetectPages}
                onFetchArticles={props.onFetchArticles}
                onExtractBacklinks={props.onExtractBacklinks}
                onVerifyBacklinks={props.onVerifyBacklinks}
                onDeleteBacklinks={props.onDeleteBacklinks}
                onNavigate={props.onNavigate}
                busy={props.busy}
                fetchErrors={props.fetchErrors}
                extractErrors={props.extractErrors}
              />
            )}

            {props.activePage === 'unique-domains' && (
              <UniqueDomainFinderPage
                backlinks={props.backlinks}
                uniqueDomains={props.uniqueDomains}
                groupedUrls={props.groupedUrls}
                summary={props.uniqueSummary}
                onGroupDomains={props.onGroupDomains}
                busy={props.busy}
                onNotify={props.onNotify}
              />
            )}

            {props.activePage === 'domain-filtering' && (
              <DomainFilteringPage
                defaultExcluded={props.defaultExcluded}
                onNotify={props.onNotify}
              />
            )}

            {props.activePage === 'keyword-research' && (
              <KeywordResearchPage
                keywords={props.keywords}
                onRunSeed={props.onRunKeywordSeed}
                onRunOnpage={props.onRunKeywordOnpage}
                busy={props.busy}
              />
            )}

            {props.activePage === 'competitor-analysis' && (
              <CompetitorAnalysisPage
                backlinks={props.backlinks}
                auditRows={props.compAudit}
                gapRows={props.compGap}
                anchorRows={props.compAnchors}
                onRunAudit={props.onRunCompAudit}
                onRunGap={props.onRunCompGap}
                busy={props.busy}
              />
            )}

            {props.activePage === 'toxic-audit' && (
              <ToxicAuditPage
                backlinks={props.backlinks}
                toxicRows={props.toxicRows}
                disavowText={props.disavowText}
                onRunToxicAudit={props.onRunToxicAudit}
                busy={props.busy}
                onNotify={props.onNotify}
              />
            )}

            {props.activePage === 'content-gap' && (
              <ContentGapPage
                gapRows={props.contentGapRows}
                headingsRows={props.contentGapHeadings}
                onRunContentGap={props.onRunContentGap}
                busy={props.busy}
              />
            )}

            {props.activePage === 'serp-tracker' && (
              <SerpTrackerPage
                history={props.serpHistory}
                onTrackSerp={props.onTrackSerp}
                busy={props.busy}
              />
            )}

            {props.activePage === 'keyword-difficulty' && (
              <KeywordDifficultyPage
                result={props.kdResult}
                onCheckKd={props.onCheckKd}
                busy={props.busy}
              />
            )}

            {props.activePage === 'email-extraction' && (
              <EmailExtractionPage
                backlinks={props.backlinks}
                uniqueDomains={props.uniqueDomains}
                emailRows={props.emailRows}
                tableState={props.tableState}
                onUpdateTableState={props.onUpdateTableState}
                onExtractEmails={props.onExtractEmails}
                onDeleteEmailRows={props.onDeleteEmailRows}
                busy={props.busy}
                onNotify={props.onNotify}
              />
            )}

            {props.activePage === 'email-filters' && (
              <EmailFiltersPage
                emailRows={props.emailRows}
                spreadsheetRows={props.emailFilterRows}
                setSpreadsheetRows={props.setEmailFilterRows}
                onNotify={props.onNotify}
              />
            )}

            {props.activePage === 'reports-center' && (
              <ReportsCenterPage
                backlinks={props.backlinks}
                verifiedBacklinks={props.verifiedBacklinks}
                uniqueDomains={props.uniqueDomains}
                keywords={props.keywords}
                compAudit={props.compAudit}
                toxicRows={props.toxicRows}
                contentGapRows={props.contentGapRows}
                serpHistory={props.serpHistory}
                emailRows={props.emailRows}
              />
            )}

            {props.activePage === 'scan-history' && (
              <ScanHistoryPage
                historyItems={props.historyItems}
                onClearHistory={props.onClearHistory}
              />
            )}

            {props.activePage === 'settings' && (
              <SettingsPage
                themeMode={props.themeMode}
                onChangeTheme={props.onChangeTheme}
                requestDelay={props.requestDelay}
                onChangeDelay={props.onChangeDelay}
              />
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
