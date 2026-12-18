import {
  ArrowRight,
  FileSearch,
  Filter,
  Gauge,
  Globe2,
  Link2,
  Mail,
  Search,
  ShieldAlert,
  Sparkles,
  Table2,
  TrendingUp,
  Users,
} from 'lucide-react';
import type { Campaign, WorkspacePage } from '../../shared/types';

interface DashboardPageProps {
  activeCampaign: Campaign | null;
  persistEnabled: boolean;
  stats: {
    articles: number;
    backlinks: number;
    dofollow: number;
    verifiedLive: number;
    uniqueDomains: number;
    toxicHighRisk: number;
    keywords: number;
    competitors: number;
    contentGaps: number;
    serpChecks: number;
    emailSites: number;
    totalEmails: number;
    selectedFilterRows: number;
    historyCount: number;
  };
  onNavigate: (page: WorkspacePage) => void;
  onOpenAi: () => void;
}

export function DashboardPage({
  activeCampaign,
  persistEnabled,
  stats,
  onNavigate,
  onOpenAi,
}: DashboardPageProps) {
  const toolCards: Array<{
    page: WorkspacePage;
    title: string;
    desc: string;
    metric: string;
    icon: React.ComponentType<{ className?: string }>;
    gradient: string;
    border: string;
    accentText: string;
    bgTint: string;
  }> = [
    {
      page: 'backlink-finder',
      title: 'Backlink Finder',
      desc: 'Category pagination detect karein, articles chunein, aur DoFollow/NoFollow links nikalein.',
      metric: `${stats.backlinks} links (${stats.dofollow} DF)`,
      icon: Link2,
      gradient: 'from-blue-500 to-cyan-500',
      border: 'hover:border-blue-400/70 dark:hover:border-blue-400/50',
      accentText: 'text-blue-600 dark:text-cyan-300',
      bgTint: 'from-blue-50/70 to-cyan-50/40 dark:from-blue-500/10 dark:to-cyan-500/5',
    },
    {
      page: 'unique-domains',
      title: 'Unique Domains',
      desc: 'Multi-level TLD (.co.uk, .com.pk) root domain grouping aur duplicate removal.',
      metric: `${stats.uniqueDomains} domains`,
      icon: Globe2,
      gradient: 'from-cyan-500 to-teal-500',
      border: 'hover:border-cyan-400/70 dark:hover:border-cyan-400/50',
      accentText: 'text-cyan-700 dark:text-cyan-300',
      bgTint: 'from-cyan-50/70 to-teal-50/40 dark:from-cyan-500/10 dark:to-teal-500/5',
    },
    {
      page: 'domain-filtering',
      title: 'Domain Filtering',
      desc: 'CSV/Excel/TXT upload karein aur allowlist/blocklist se useful domains alag karein.',
      metric: 'Allow / Block filter',
      icon: Filter,
      gradient: 'from-teal-500 to-emerald-500',
      border: 'hover:border-teal-400/70 dark:hover:border-teal-400/50',
      accentText: 'text-teal-700 dark:text-teal-300',
      bgTint: 'from-teal-50/70 to-emerald-50/40 dark:from-teal-500/10 dark:to-emerald-500/5',
    },
    {
      page: 'email-extraction',
      title: 'Deep Email Extraction',
      desc: 'Contact/About pages crawl, obfuscated email decode, aur vendor signal detection.',
      metric: `${stats.totalEmails} emails (${stats.emailSites} sites)`,
      icon: Mail,
      gradient: 'from-sky-500 to-indigo-500',
      border: 'hover:border-sky-400/70 dark:hover:border-sky-400/50',
      accentText: 'text-sky-700 dark:text-sky-300',
      bgTint: 'from-sky-50/70 to-indigo-50/40 dark:from-sky-500/10 dark:to-indigo-500/5',
    },
    {
      page: 'email-filters',
      title: 'Email Filter Spreadsheet',
      desc: 'Priority email cells ko click kar ke green select karein (SQLite saved).',
      metric: `${stats.selectedFilterRows} rows`,
      icon: Table2,
      gradient: 'from-emerald-500 to-cyan-500',
      border: 'hover:border-emerald-400/70 dark:hover:border-emerald-400/50',
      accentText: 'text-emerald-700 dark:text-emerald-300',
      bgTint: 'from-emerald-50/70 to-cyan-50/40 dark:from-emerald-500/10 dark:to-cyan-500/5',
    },
    {
      page: 'keyword-research',
      title: 'Keyword Research',
      desc: 'Seed autocomplete ideas ya kisi URL ke on-page keywords aur intent score.',
      metric: `${stats.keywords} keywords`,
      icon: Search,
      gradient: 'from-amber-500 to-yellow-500',
      border: 'hover:border-amber-400/70 dark:hover:border-amber-400/50',
      accentText: 'text-amber-700 dark:text-amber-300',
      bgTint: 'from-amber-50/70 to-yellow-50/40 dark:from-amber-500/10 dark:to-yellow-500/5',
    },
    {
      page: 'competitor-analysis',
      title: 'Competitor Analysis',
      desc: 'On-page SEO health comparison aur competitor backlink/anchor gaps.',
      metric: `${stats.competitors} audited`,
      icon: Users,
      gradient: 'from-violet-500 to-purple-600',
      border: 'hover:border-violet-400/70 dark:hover:border-violet-400/50',
      accentText: 'text-violet-700 dark:text-violet-300',
      bgTint: 'from-violet-50/70 to-purple-50/40 dark:from-violet-500/10 dark:to-purple-500/5',
    },
    {
      page: 'content-gap',
      title: 'Content Gap',
      desc: 'Competitors ke missing topics, 2-word phrases, aur heading outlines.',
      metric: `${stats.contentGaps} gaps`,
      icon: FileSearch,
      gradient: 'from-fuchsia-500 to-pink-500',
      border: 'hover:border-fuchsia-400/70 dark:hover:border-fuchsia-400/50',
      accentText: 'text-fuchsia-700 dark:text-pink-300',
      bgTint: 'from-fuchsia-50/70 to-pink-50/40 dark:from-fuchsia-500/10 dark:to-pink-500/5',
    },
    {
      page: 'serp-tracker',
      title: 'SERP Tracker',
      desc: 'Top 30 organic ranking live check karein aur history log karein.',
      metric: `${stats.serpChecks} checks`,
      icon: TrendingUp,
      gradient: 'from-emerald-500 to-green-500',
      border: 'hover:border-emerald-400/70 dark:hover:border-emerald-400/50',
      accentText: 'text-emerald-700 dark:text-emerald-300',
      bgTint: 'from-emerald-50/70 to-green-50/40 dark:from-emerald-500/10 dark:to-green-500/5',
    },
    {
      page: 'keyword-difficulty',
      title: 'Keyword Difficulty',
      desc: 'KD 0–100 score, exact-match title density, aur top 10 SERP competition.',
      metric: 'Live SERP KD',
      icon: Gauge,
      gradient: 'from-orange-500 to-amber-500',
      border: 'hover:border-orange-400/70 dark:hover:border-orange-400/50',
      accentText: 'text-orange-700 dark:text-orange-300',
      bgTint: 'from-orange-50/70 to-amber-50/40 dark:from-orange-500/10 dark:to-amber-500/5',
    },
    {
      page: 'toxic-audit',
      title: 'Toxic Audit & Disavow',
      desc: 'Spam Score, DA/PA estimate, aur Google Search Console disavow.txt banayein.',
      metric: `${stats.toxicHighRisk} high risk`,
      icon: ShieldAlert,
      gradient: 'from-rose-500 to-orange-500',
      border: 'hover:border-rose-400/70 dark:hover:border-rose-400/50',
      accentText: 'text-rose-600 dark:text-rose-300',
      bgTint: 'from-rose-50/70 to-orange-50/40 dark:from-rose-500/10 dark:to-orange-500/5',
    },
  ];

  const promptChips = [
    { text: '"Sirf DoFollow dikhao"', color: 'border-blue-400/35 bg-blue-50 text-blue-700 dark:bg-blue-500/12 dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-500/20' },
    { text: '"Competitor audit chalao"', color: 'border-violet-400/35 bg-violet-50 text-violet-700 dark:bg-violet-500/12 dark:text-violet-200 hover:bg-violet-100 dark:hover:bg-violet-500/20' },
    { text: '"SERP rank check karo"', color: 'border-emerald-400/35 bg-emerald-50 text-emerald-700 dark:bg-emerald-500/12 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-500/20' },
    { text: '"Keyword difficulty batao"', color: 'border-orange-400/35 bg-orange-50 text-orange-700 dark:bg-orange-500/12 dark:text-orange-200 hover:bg-orange-100 dark:hover:bg-orange-500/20' },
    { text: '"Content gap analyze karo"', color: 'border-pink-400/35 bg-pink-50 text-pink-700 dark:bg-pink-500/12 dark:text-pink-200 hover:bg-pink-100 dark:hover:bg-pink-500/20' },
    { text: '"Result ki notepad file do"', color: 'border-indigo-400/35 bg-indigo-50 text-indigo-700 dark:bg-indigo-500/12 dark:text-indigo-200 hover:bg-indigo-100 dark:hover:bg-indigo-500/20' },
  ];

  return (
    <div className="space-y-6">
      {/* Vibrant Gradient Hero Banner */}
      <div className="rounded-2xl border border-indigo-300/60 dark:border-indigo-400/25 bg-gradient-to-r from-indigo-600/12 via-violet-500/10 to-cyan-500/12 dark:from-indigo-600/22 dark:via-violet-600/15 dark:to-cyan-600/15 p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold bg-gradient-to-r from-indigo-600 via-violet-600 to-cyan-600 dark:from-indigo-300 dark:via-purple-300 dark:to-cyan-300 bg-clip-text text-transparent">
              Workspace Summary
            </h1>
            <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">
              Active campaign:{' '}
              <span className="font-semibold text-indigo-700 dark:text-indigo-200">
                {persistEnabled ? activeCampaign?.name || 'Default Campaign' : 'Temporary (In-Memory)'}
              </span>{' '}
              — har tool alag aur color-coded hai, seedha neeche se launch karein.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAi}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500 px-5 py-2.5 text-xs font-semibold text-white shadow-lg shadow-violet-500/30 hover:from-indigo-400 hover:via-violet-400 hover:to-fuchsia-400 active:scale-[0.98] transition-all whitespace-nowrap self-start sm:self-auto"
          >
            <Sparkles className="h-4 w-4" />
            Open Chat with AI
          </button>
        </div>
      </div>

      {/* Colorful KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-blue-200 dark:border-blue-400/25 bg-gradient-to-br from-blue-50 to-cyan-50/60 dark:from-blue-500/15 dark:to-cyan-500/5 p-4 shadow-sm">
          <div className="text-xs font-medium text-blue-700 dark:text-blue-200">Extracted Backlinks</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-blue-900 dark:text-white">
            {stats.backlinks}
          </div>
          <div className="mt-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-300 font-mono tabular-nums">
            {stats.dofollow} DoFollow · {stats.verifiedLive} Live
          </div>
        </div>
        <div className="rounded-xl border border-cyan-200 dark:border-cyan-400/25 bg-gradient-to-br from-cyan-50 to-teal-50/60 dark:from-cyan-500/15 dark:to-teal-500/5 p-4 shadow-sm">
          <div className="text-xs font-medium text-cyan-700 dark:text-cyan-200">Unique Domains</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-cyan-900 dark:text-white">
            {stats.uniqueDomains}
          </div>
          <div className="mt-1 text-[11px] text-cyan-700/80 dark:text-cyan-300/80 font-mono tabular-nums">
            {stats.articles} articles scanned
          </div>
        </div>
        <div className="rounded-xl border border-violet-200 dark:border-violet-400/25 bg-gradient-to-br from-violet-50 to-fuchsia-50/60 dark:from-violet-500/15 dark:to-fuchsia-500/5 p-4 shadow-sm">
          <div className="text-xs font-medium text-violet-700 dark:text-violet-200">Emails Found</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-violet-900 dark:text-white">
            {stats.totalEmails}
          </div>
          <div className="mt-1 text-[11px] text-violet-700/80 dark:text-violet-300/80 font-mono tabular-nums">
            across {stats.emailSites} websites
          </div>
        </div>
        <div className="rounded-xl border border-rose-200 dark:border-rose-400/25 bg-gradient-to-br from-rose-50 to-orange-50/60 dark:from-rose-500/15 dark:to-orange-500/5 p-4 shadow-sm">
          <div className="text-xs font-medium text-rose-700 dark:text-rose-200">Toxic / Audit Alerts</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-rose-900 dark:text-white">
            {stats.toxicHighRisk}
          </div>
          <div className="mt-1 text-[11px] text-rose-700/80 dark:text-orange-300/80 font-mono tabular-nums">
            {stats.historyCount} total scans logged
          </div>
        </div>
      </div>

      {/* Color-Coded Tool Summary Cards */}
      <div>
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-300">
          All SEO Tools
        </h2>
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
          {toolCards.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.page}
                type="button"
                onClick={() => onNavigate(card.page)}
                className={`group flex flex-col items-start justify-between rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-gradient-to-br ${card.bgTint} p-4 text-left shadow-sm ${card.border} hover:shadow-md hover:-translate-y-0.5 transition-all`}
              >
                <div className="w-full space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className={`flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br ${card.gradient} text-white shadow-sm`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <span className={`font-mono text-[11px] font-semibold tabular-nums ${card.accentText}`}>
                      {card.metric}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    {card.title}
                  </div>
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300/85">
                    {card.desc}
                  </p>
                </div>
                <div className={`mt-3 inline-flex items-center gap-1 text-xs font-semibold ${card.accentText} group-hover:translate-x-1 transition-transform`}>
                  Open tool <ArrowRight className="h-3.5 w-3.5" />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Colorful Roman Urdu Quick Guide */}
      <section className="rounded-xl border border-indigo-200 dark:border-indigo-400/20 bg-gradient-to-r from-white via-indigo-50/40 to-fuchsia-50/40 dark:from-[#11182C] dark:via-indigo-500/8 dark:to-fuchsia-500/8 p-5 space-y-3 shadow-sm">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-fuchsia-500 text-white">
            <Sparkles className="h-3.5 w-3.5" />
          </div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            AI Assistant se Seedha Kaam Karwayein
          </h2>
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          Chat with AI drawer mein likh ya bol kar yeh commands try karein:
        </p>
        <div className="flex flex-wrap gap-2 pt-0.5 text-xs font-medium">
          {promptChips.map((chip) => (
            <button
              key={chip.text}
              type="button"
              onClick={onOpenAi}
              className={`rounded-lg border px-3 py-1.5 transition-all active:scale-[0.98] ${chip.color}`}
            >
              {chip.text}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
