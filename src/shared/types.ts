export type WorkspacePage =
  | 'dashboard'
  | 'backlink-finder'
  | 'unique-domains'
  | 'domain-filtering'
  | 'keyword-research'
  | 'competitor-analysis'
  | 'toxic-audit'
  | 'content-gap'
  | 'serp-tracker'
  | 'keyword-difficulty'
  | 'email-extraction'
  | 'email-filters'
  | 'reports-center'
  | 'scan-history'
  | 'settings';

export type VoiceMode = 'full' | 'listen' | 'text';
export type AssistantLanguage = 'roman-urdu' | 'urdu' | 'hindi' | 'english';
export type LlmProviderId = 'gemini' | 'groq' | 'openrouter';

export interface ProviderModelOption {
  id: string;
  label: string;
  tier: string;
}

export interface ProviderInfo {
  id: LlmProviderId;
  name: string;
  description: string;
  configured: boolean;
  envVar: string;
  requiresKey: boolean;
  defaultModel: string;
  models: ProviderModelOption[];
}

export interface PaginationInfo {
  firstUrl: string;
  pattern: { kind: 'path' | 'query'; token: string } | null;
  total: number;
  mode: 'pattern' | 'chain' | 'single';
  chain: string[] | null;
  exact: boolean;
  loadMore: boolean;
}

export interface ArticleRow {
  select: boolean;
  page: number;
  title: string;
  articleUrl: string;
}

export interface BacklinkRecord {
  backlinkUrl: string;
  anchorText: string;
  sourceArticleUrl: string;
  type: 'DoFollow' | 'NoFollow';
  targetDomain: string;
  rootDomain: string;
  articleTitle: string;
  context: string;
  // Optional verification fields
  backlinkStatus?: string;
  httpStatusCode?: number | string;
  finalUrl?: string;
  lastChecked?: string;
  responseTimeMs?: number | string;
  verificationNote?: string;
}

export interface UniqueDomainRow {
  rootDomain: string;
  representativeUrl: string;
  matchedUrlsCount: number;
  distinctPageUrls: number;
  subdomains: string;
  allMatchedUrls: string;
  status: string;
}

export interface GroupedUrlRow {
  rootDomain: string;
  groupOrder: number;
  backlinkUrl: string;
  host: string;
  groupingStatus: string;
  anchorText: string;
  sourceArticleUrl: string;
  type: string;
}

export interface DomainFilterRow {
  [key: string]: string;
}

export interface KeywordRow {
  keyword: string;
  type: string;
  words?: number;
  count?: number;
  densityPct?: number;
  inTitle?: string;
  inH1?: string;
  intent: string;
  triggerQuery?: string;
  opportunityScore: number;
  sourceUrl?: string;
}

export interface CompetitorAuditRow {
  siteRole: string;
  url: string;
  rootDomain: string;
  httpStatus: string;
  loadTimeMs: number;
  title: string;
  titleLength: number;
  metaDescription: string;
  h1Count: number;
  h2Count: number;
  wordCount: number;
  internalLinks: number;
  externalLinks: number;
  schemaJsonLd: string;
  canonicalTag: string;
  robotsTxt: string;
  sitemapXml: string;
  topKeywords: string;
  seoHealthScore: number;
  error: string;
}

export interface CompetitorGapRow {
  referringDomain: string;
  competitorsLinkedCount: number;
  competitorsLinked: string;
  totalLinksFound: number;
  dofollowLinks: number;
  sampleAnchors: string;
  outreachTargetUrls: string;
  gapStatus: string;
}

export interface CompetitorAnchorRow {
  domain: string;
  role: string;
  totalBacklinks: number;
  uniqueReferringDomains: number;
  dofollowPct: string;
  topAnchors: string;
}

export interface ToxicAuditRow {
  url: string;
  title: string;
  anchorText: string;
  spamScore: string;
  spamScoreNum: number;
  da: number;
  pa: number;
  linkType: string;
  rootDomain: string;
  liveStatus: string;
  riskStatus: string;
  flags: string;
}

export interface ContentGapRow {
  missingTopic: string;
  type: string;
  competitorMentions: number;
  competitorsCovering: string;
  yourMentions: number;
  priority: string;
}

export interface SerpHistoryRow {
  timestamp: string;
  keyword: string;
  targetDomain: string;
  position: number;
  rankLabel: string;
  matchedUrl: string;
  serpTitle: string;
}

export interface KeywordDifficultyResult {
  keyword: string;
  kdScore: number;
  verdict: string;
  exactMatches: number;
  highAuthHits: number;
  competitors: Array<{
    rank: number;
    rootDomain: string;
    serpUrl: string;
    pageTitle: string;
    exactKwInTitle: string;
    authorityDomain: string;
  }>;
}

export interface EmailExtractionRow {
  website: string;
  rootDomain: string;
  siteStatus: 'Live' | 'Dead';
  siteType: string;
  quality: string;
  status: string;
  bestEmail: string;
  bestEmailGroup: string;
  bestEmailType: string;
  bestEmailFoundOn: string;
  bestEmailMethod: string;
  bestEmailConfidence: string;
  infoEmails: string;
  adminEmails: string;
  salesEmails: string;
  namesEmails: string;
  marketingEmails: string;
  otherRoleEmails: string;
  supportEmails: string;
  sameDomainEmailsAll: string;
  gmailFreeEmails: string;
  otherDomainEmails: string;
  emailCount: number;
  sameDomainCount: number;
  freeMailCount: number;
  otherDomainCount: number;
  hiddenObfuscatedCount: number;
  pagesScanned: number;
  pagesCovered: string;
  pageLog: string;
  vendorSignals: string;
  siteTitle: string;
  phones: string;
  socialProfiles: string;
  errors: string;
  scannedAt: string;
}

export interface EmailFilterSpreadsheetRow {
  rowId: number;
  website: string;
  websiteType: string;
  publishing: string;
  evidence: string;
  highPriority: string[];
  lowPriority: string[];
}

export interface ScanHistoryItem {
  id?: number;
  timestamp: string;
  tool: string;
  target: string;
  primaryMetric: number;
  secondaryMetric: number;
  status: string;
}

export interface ModularWidget {
  id: string;
  title: string;
  description: string;
  payload?: {
    relFilter?: 'all' | 'DoFollow' | 'NoFollow';
    hideVendors?: boolean;
    onlyWithEmails?: boolean;
    onlySameDomain?: boolean;
    search?: string;
    minScore?: number;
  };
  createdAt: string;
}

export interface LiveTableControlState {
  search: string;
  relFilter: 'all' | 'DoFollow' | 'NoFollow';
  dedupMode: 'all' | 'unique-url' | 'one-per-domain';
  hideVendors: boolean;
  onlyWithEmails: boolean;
  onlySameDomain: boolean;
  onlyGmail: boolean;
  onlyClean: boolean;
  sortBy: string;
  sortDir: 'asc' | 'desc';
}

export type PlannedActionType =
  | 'none'
  | 'navigate'
  | 'detect_pages'
  | 'fetch_articles'
  | 'extract_backlinks'
  | 'verify_backlinks'
  | 'group_unique_domains'
  | 'keyword_research'
  | 'competitor_audit'
  | 'competitor_gap'
  | 'toxic_audit'
  | 'content_gap'
  | 'serp_track'
  | 'keyword_difficulty'
  | 'domain_filter'
  | 'extract_emails'
  | 'table_filter'
  | 'table_sort'
  | 'suggest_best'
  | 'reset_table'
  | 'export_notepad'
  | 'add_widget';

export interface PlannedAction {
  type: PlannedActionType;
  summary: string;
  params?: {
    page?: WorkspacePage;
    url?: string;
    yourUrl?: string;
    compUrls?: string[];
    targetDomain?: string;
    threshold?: number;
    pageFrom?: number;
    pageTo?: number;
    keyword?: string;
    relFilter?: 'all' | 'DoFollow' | 'NoFollow';
    dedupMode?: 'all' | 'unique-url' | 'one-per-domain';
    hideVendors?: boolean;
    onlyWithEmails?: boolean;
    onlySameDomain?: boolean;
    onlyGmail?: boolean;
    onlyClean?: boolean;
    search?: string;
    sortBy?: string;
    sortDir?: 'asc' | 'desc';
    filename?: string;
    scope?: 'active' | 'backlinks' | 'verified' | 'toxic' | 'emails' | 'keywords' | 'unique-domains';
    widgetTitle?: string;
    widgetDescription?: string;
  };
}

export interface NotepadExportArtifact {
  id: string;
  filename: string;
  sizeBytes: number;
  lineCount: number;
  content: string;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  createdAt: string;
  pendingAction?: PlannedAction | null;
  actionStatus?: 'pending' | 'confirmed' | 'cancelled' | 'completed';
  notepadFile?: NotepadExportArtifact | null;
  provider?: string;
  model?: string;
  isError?: boolean;
}

export interface AiSettings {
  voiceMode: VoiceMode;
  language: AssistantLanguage;
  provider: LlmProviderId;
  model: string;
  drawerMessageHeight: number | null;
  requireConfirmation: boolean;
  autoSpeakDone: boolean;
}

export interface WorkspaceContextSnapshot {
  activePage: WorkspacePage;
  tableState: LiveTableControlState;
  counts: {
    articles: number;
    backlinks: number;
    dofollow: number;
    nofollow: number;
    verifiedLive: number;
    brokenLinks: number;
    uniqueDomains: number;
    toxicHighRisk: number;
    emailsSites: number;
    totalEmails: number;
    vendorSites: number;
    keywords: number;
    competitors: number;
    contentGaps: number;
  };
  lastDetectedPagination: {
    url: string;
    total: number;
    mode: string;
  } | null;
  topDomains: Array<{
    domain: string;
    info: string;
  }>;
  customWidgetsCount: number;
}

export interface Campaign {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatThread {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messageCount?: number;
}

export interface ProgressState {
  task: string;
  label: string;
  done: number;
  total: number;
}

export interface WorkspaceSnapshotData {
  paginationInfo: PaginationInfo | null;
  articles: ArticleRow[];
  backlinks: BacklinkRecord[];
  verifiedBacklinks: BacklinkRecord[] | null;
  uniqueDomains: UniqueDomainRow[];
  groupedUrls: GroupedUrlRow[];
  uniqueSummary: { totalUrls: number; uniqueDomains: number; duplicateDomainUrls: number } | null;
  keywords: KeywordRow[];
  compAudit: CompetitorAuditRow[];
  compGap: CompetitorGapRow[];
  compAnchors: CompetitorAnchorRow[];
  toxicRows: ToxicAuditRow[];
  disavowText: string;
  contentGapRows: ContentGapRow[];
  contentGapHeadings: Array<{ competitorUrl: string; heading: string }>;
  serpHistory: SerpHistoryRow[];
  kdResult: KeywordDifficultyResult | null;
  emailRows: EmailExtractionRow[];
  emailFilterRows: EmailFilterSpreadsheetRow[];
}

