import 'dotenv/config';
import express from 'express';
import path from 'path';
import crypto from 'crypto';
import { DatabaseSync } from 'node:sqlite';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import {
  analyzeCategoriesBatch,
  analyzeCompetitorBacklinkGap,
  analyzeToxicBacklinksBatch,
  auditSingleSiteSeo,
  buildDisavowText,
  collectArticlesFromPages,
  DEFAULT_EXCLUDED_DOMAIN_SUFFIXES,
  detectTotalPages,
  ensureUrl,
  extractBacklinksBatch,
  extractOnpageKeywords,
  generateSeedKeywords,
  groupUrlsByRootDomain,
  runContentGap,
  runEmailBatch,
  scoreKeywordDifficulty,
  trackSerpPosition,
  verifyBacklinksBatch,
} from './server/seoEngine.ts';
import type {
  AiSettings,
  AssistantLanguage,
  BacklinkRecord,
  LlmProviderId,
  PaginationInfo,
  PlannedAction,
  ProviderInfo,
  WorkspaceContextSnapshot,
} from './src/shared/types.ts';

const PORT = Number(process.env.PORT || 3000);
const AI_DB_PATH = path.resolve(process.cwd(), 'ai_agent_history.sqlite3');
const CRAWLER_DB_PATH = path.resolve(process.cwd(), 'seo_smart_crawler_history.sqlite3');

// ---------------------------------------------------------------------------
// 1. Separate SQLite Databases (Zero-risk modular isolation)
// ---------------------------------------------------------------------------
const aiDb = new DatabaseSync(AI_DB_PATH);
aiDb.exec(`
  CREATE TABLE IF NOT EXISTS chat_threads (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS chat_messages (
    id TEXT PRIMARY KEY,
    thread_id TEXT DEFAULT 'default',
    role TEXT NOT NULL,
    content TEXT NOT NULL,
    meta_json TEXT,
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS ai_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`);

// Safe migration for existing databases without thread_id
try {
  const cols = aiDb.prepare('PRAGMA table_info(chat_messages)').all() as Array<{ name: string }>;
  if (!cols.some((c) => c.name === 'thread_id')) {
    aiDb.exec(`ALTER TABLE chat_messages ADD COLUMN thread_id TEXT DEFAULT 'default'`);
  }
  const hasDefaultThread = aiDb.prepare('SELECT id FROM chat_threads WHERE id = ?').get('default');
  if (!hasDefaultThread) {
    const now = new Date().toISOString();
    aiDb
      .prepare('INSERT INTO chat_threads(id, title, created_at, updated_at) VALUES(?, ?, ?, ?)')
      .run('default', 'General SEO Chat', now, now);
  }
} catch {
  // ignore migration error if already applied
}

const crawlerDb = new DatabaseSync(CRAWLER_DB_PATH);
crawlerDb.exec(`
  CREATE TABLE IF NOT EXISTS scan_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp TEXT NOT NULL,
    tool TEXT NOT NULL,
    target TEXT NOT NULL,
    primary_count INTEGER DEFAULT 0,
    secondary_count INTEGER DEFAULT 0,
    status TEXT DEFAULT 'Completed'
  );
  CREATE TABLE IF NOT EXISTS email_filter_selections (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    file_hash TEXT NOT NULL,
    website TEXT NOT NULL,
    email TEXT NOT NULL,
    action TEXT NOT NULL,
    event_time TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS campaigns (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS workspace_snapshots (
    campaign_id TEXT PRIMARY KEY,
    state_json TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS custom_widgets (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    payload_json TEXT,
    created_at TEXT NOT NULL
  );
`);

try {
  const hasDefaultCampaign = crawlerDb.prepare('SELECT id FROM campaigns WHERE id = ?').get('default');
  if (!hasDefaultCampaign) {
    const now = new Date().toISOString();
    crawlerDb
      .prepare('INSERT INTO campaigns(id, name, created_at, updated_at) VALUES(?, ?, ?, ?)')
      .run('default', 'Default Campaign', now, now);
  }
} catch {
  // ignore
}

function recordHistory(tool: string, target: string, primary: number, secondary: number, status = 'Completed') {
  try {
    const ts = new Date().toISOString().slice(0, 19).replace('T', ' ');
    crawlerDb
      .prepare(
        'INSERT INTO scan_history(timestamp, tool, target, primary_count, secondary_count, status) VALUES(?, ?, ?, ?, ?, ?)'
      )
      .run(ts, tool, String(target).slice(0, 300), Number(primary || 0), Number(secondary || 0), status);
  } catch {
    // Non-blocking history log
  }
}

const DEFAULT_SETTINGS: AiSettings = {
  voiceMode: 'full',
  language: 'roman-urdu',
  provider: 'gemini',
  model: 'gemini-helium',
  drawerMessageHeight: null,
  requireConfirmation: true,
  autoSpeakDone: true,
};

function readSettingsFromDb(): AiSettings {
  const rows = aiDb.prepare('SELECT key, value FROM ai_settings').all() as Array<{
    key: string;
    value: string;
  }>;
  const result: AiSettings = { ...DEFAULT_SETTINGS };
  for (const row of rows) {
    try {
      const parsed = JSON.parse(row.value);
      if (row.key in result) {
        (result as unknown as Record<string, unknown>)[row.key] = parsed;
      }
    } catch {
      // ignore invalid
    }
  }
  if (!['gemini', 'groq', 'openrouter'].includes(result.provider)) {
    result.provider = 'gemini';
    result.model = 'gemini-helium';
  }
  return result;
}

function saveSettingsToDb(patch: Partial<AiSettings>): AiSettings {
  const current = readSettingsFromDb();
  const next: AiSettings = { ...current, ...patch };
  const upsert = aiDb.prepare(
    'INSERT INTO ai_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  );
  const allowedKeys: Array<keyof AiSettings> = [
    'voiceMode',
    'language',
    'provider',
    'model',
    'drawerMessageHeight',
    'requireConfirmation',
    'autoSpeakDone',
  ];
  for (const key of allowedKeys) {
    if (key in patch && patch[key] !== undefined) {
      upsert.run(key, JSON.stringify(next[key]));
    }
  }
  return next;
}

// ---------------------------------------------------------------------------
// 2. Pluggable 3-Provider LLM Registry (Gemini, GroqCloud, OpenRouter)
// ---------------------------------------------------------------------------
const geminiClient = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

function getProvidersList(): ProviderInfo[] {
  const hasGemini = Boolean(process.env.GEMINI_API_KEY?.trim());
  const hasGroq = Boolean(process.env.GROQ_API_KEY?.trim());
  const hasOpenRouter = Boolean(process.env.OPENROUTER_API_KEY?.trim());

  return [
    {
      id: 'gemini',
      name: 'Google Gemini',
      description: 'Fast server-side AI with native structured tool control.',
      configured: hasGemini,
      envVar: 'GEMINI_API_KEY',
      requiresKey: true,
      defaultModel: 'gemini-helium',
      models: [
        { id: 'gemini-helium', label: 'Gemini Helium (Default)', tier: 'Default' },
        { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen', tier: 'Balanced' },
        { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash Lite', tier: 'Lite' },
      ],
    },
    {
      id: 'groq',
      name: 'GroqCloud',
      description: 'Ultra-fast inference for Llama, DeepSeek, and Qwen models.',
      configured: hasGroq,
      envVar: 'GROQ_API_KEY',
      requiresKey: true,
      defaultModel: 'llama-3.3-70b-versatile',
      models: [
        { id: 'llama-3.3-70b-versatile', label: 'Llama 3.3 70B Versatile', tier: 'Fast' },
        { id: 'llama-3.1-8b-instant', label: 'Llama 3.1 8B Instant', tier: 'Instant' },
        { id: 'meta-llama/llama-4-scout-17b-16e-instruct', label: 'Llama 4 Scout 17B', tier: 'Fast' },
        { id: 'deepseek-r1-distill-llama-70b', label: 'DeepSeek R1 Distill 70B', tier: 'Reasoning' },
        { id: 'qwen-qwq-32b', label: 'Qwen QwQ 32B', tier: 'Reasoning' },
      ],
    },
    {
      id: 'openrouter',
      name: 'OpenRouter',
      description: 'Free and open-weight models through one gateway.',
      configured: hasOpenRouter,
      envVar: 'OPENROUTER_API_KEY',
      requiresKey: true,
      defaultModel: 'meta-llama/llama-3.3-70b-instruct:free',
      models: [
        { id: 'meta-llama/llama-3.3-70b-instruct:free', label: 'Llama 3.3 70B Instruct', tier: 'Free' },
        { id: 'deepseek/deepseek-r1:free', label: 'DeepSeek R1', tier: 'Free' },
        { id: 'qwen/qwen-2.5-72b-instruct:free', label: 'Qwen 2.5 72B Instruct', tier: 'Free' },
        { id: 'google/gemma-3-27b-it:free', label: 'Gemma 3 27B IT', tier: 'Free' },
        { id: 'mistralai/mistral-small-3.1-24b-instruct:free', label: 'Mistral Small 3.1 24B', tier: 'Free' },
      ],
    },
  ];
}

// ---------------------------------------------------------------------------
// 3. AI Structured Action Schema & Prompts
// ---------------------------------------------------------------------------
const ACTION_SCHEMA = {
  type: 'object',
  properties: {
    reply: { type: 'string' },
    spokenReply: { type: 'string' },
    requiresConfirmation: { type: 'boolean' },
    confirmationPrompt: { type: 'string' },
    plannedAction: {
      type: 'object',
      properties: {
        type: {
          type: 'string',
          enum: [
            'none',
            'navigate',
            'detect_pages',
            'fetch_articles',
            'extract_backlinks',
            'verify_backlinks',
            'group_unique_domains',
            'keyword_research',
            'competitor_audit',
            'competitor_gap',
            'toxic_audit',
            'content_gap',
            'serp_track',
            'keyword_difficulty',
            'domain_filter',
            'extract_emails',
            'table_filter',
            'table_sort',
            'suggest_best',
            'reset_table',
            'export_notepad',
            'add_widget',
          ],
        },
        summary: { type: 'string' },
        params: {
          type: 'object',
          properties: {
            page: {
              type: 'string',
              enum: [
                'dashboard',
                'backlink-finder',
                'unique-domains',
                'domain-filtering',
                'keyword-research',
                'competitor-analysis',
                'toxic-audit',
                'content-gap',
                'serp-tracker',
                'keyword-difficulty',
                'email-extraction',
                'email-filters',
                'reports-center',
                'scan-history',
                'settings',
              ],
            },
            url: { type: 'string' },
            yourUrl: { type: 'string' },
            compUrls: { type: 'array', items: { type: 'string' } },
            targetDomain: { type: 'string' },
            threshold: { type: 'number' },
            pageFrom: { type: 'number' },
            pageTo: { type: 'number' },
            keyword: { type: 'string' },
            relFilter: { type: 'string', enum: ['all', 'DoFollow', 'NoFollow'] },
            dedupMode: { type: 'string', enum: ['all', 'unique-url', 'one-per-domain'] },
            hideVendors: { type: 'boolean' },
            onlyWithEmails: { type: 'boolean' },
            onlySameDomain: { type: 'boolean' },
            onlyGmail: { type: 'boolean' },
            onlyClean: { type: 'boolean' },
            search: { type: 'string' },
            sortBy: { type: 'string' },
            sortDir: { type: 'string', enum: ['asc', 'desc'] },
            filename: { type: 'string' },
            scope: {
              type: 'string',
              enum: ['active', 'backlinks', 'verified', 'toxic', 'emails', 'keywords', 'unique-domains'],
            },
            widgetTitle: { type: 'string' },
            widgetDescription: { type: 'string' },
          },
        },
      },
      required: ['type', 'summary'],
    },
  },
  required: ['reply', 'spokenReply', 'requiresConfirmation', 'plannedAction'],
};

const LANGUAGE_GUIDANCE: Record<AssistantLanguage, string> = {
  'roman-urdu':
    'Always reply in natural, friendly Roman Urdu (Urdu in Latin script). Understand Roman Urdu, Urdu (اردو), Hindi (हिंदी), and English seamlessly.',
  urdu: 'Always reply in natural Urdu script (اردو). Understand Roman Urdu, Urdu, Hindi, and English seamlessly.',
  hindi: 'Always reply in natural Hindi script (हिंदी). Understand Roman Urdu, Urdu, Hindi, and English seamlessly.',
  english: 'Always reply in concise professional English. Understand Roman Urdu, Urdu, Hindi, and English seamlessly.',
};

function buildSystemInstruction(
  language: AssistantLanguage,
  context: WorkspaceContextSnapshot,
  requireConfirmation: boolean
): string {
  return `You are the modular AI Agent inside "SEO Smart Crawler V23.1".
Language rule: ${LANGUAGE_GUIDANCE[language]}

You have LIVE access to the Overview Dashboard and all 14 SEO Smart Crawler pages:
dashboard, backlink-finder, unique-domains, domain-filtering, keyword-research, competitor-analysis, toxic-audit, content-gap, serp-tracker, keyword-difficulty, email-extraction, email-filters, reports-center, scan-history, settings.

Available live actions:
- "navigate": Switch page (params.page)
- "detect_pages": Detect total pagination pages for a category URL (params.url)
- "fetch_articles": Collect articles from detected pagination range (params.pageFrom, params.pageTo)
- "extract_backlinks": Extract external backlinks from selected articles
- "verify_backlinks": Run live HTTP verification on extracted backlinks
- "group_unique_domains": Group session backlinks into unique root domains
- "keyword_research": Run seed keyword research (params.keyword) or on-page URL extraction (params.url)
- "competitor_audit": Side-by-side on-page SEO audit (params.yourUrl, params.compUrls)
- "competitor_gap": Backlink/anchor gap analysis using session backlinks (params.targetDomain, params.compUrls)
- "toxic_audit": Run DA/PA & spam toxicity audit on session backlinks (optional params.targetDomain, params.threshold)
- "content_gap": Topic & heading gap comparison (params.yourUrl, params.compUrls)
- "serp_track": Check live Top 30 SERP position (params.keyword, params.targetDomain)
- "keyword_difficulty": Score Keyword Difficulty KD 0-100 (params.keyword)
- "domain_filter": Navigate to Domain Filtering page and prepare filter workflow
- "extract_emails": Run deep email extraction on session backlink domains (or params.url)
- "table_filter": Live filter current page table WITHOUT reload (relFilter, dedupMode, hideVendors, onlyWithEmails, onlySameDomain, onlyGmail, onlyClean, search)
- "table_sort": Live sort current table (sortBy, sortDir: "asc"|"desc")
- "suggest_best": Filter & rank best clean DoFollow/high-priority opportunities on the active page
- "reset_table": Reset all table filters
- "export_notepad": Create a downloadable .txt Notepad file card inside chat (scope, filename)
- "add_widget": Modular UI expansion — add a persistent quick-filter button to the toolbar without changing core code (widgetTitle, widgetDescription, relFilter, hideVendors, onlyWithEmails, onlySameDomain)
- "none": General Q&A or SEO advice

Current live workspace state:
- Active page: ${context.activePage}
- Counts: ${JSON.stringify(context.counts)}
- Active filters: ${JSON.stringify(context.tableState)}
- Last pagination detected: ${context.lastDetectedPagination ? JSON.stringify(context.lastDetectedPagination) : 'None'}
- Top domains in view: ${JSON.stringify(context.topDomains.slice(0, 6))}
- Modular custom widgets added: ${context.customWidgetsCount}

Mandatory confirmation rule:
- requireConfirmation is currently ${requireConfirmation ? 'ENABLED' : 'DISABLED'}.
- When ENABLED and the user requests ANY action (type != "none"), set requiresConfirmation: true, include a clear confirmationPrompt (e.g. "Aap yeh chahte hain: ...? (Haan / Nahi)"), and set plannedAction.
- Return raw valid JSON only matching the schema.`;
}

interface ParsedAiResponse {
  reply: string;
  spokenReply: string;
  requiresConfirmation: boolean;
  confirmationPrompt?: string;
  plannedAction: PlannedAction;
}

function safeParseAiJson(raw: string): ParsedAiResponse {
  const cleaned = raw
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    const p = JSON.parse(cleaned) as Partial<ParsedAiResponse>;
    return {
      reply: String(p.reply || 'Samajh gaya.'),
      spokenReply: String(p.spokenReply || p.reply || 'Done.'),
      requiresConfirmation: Boolean(p.requiresConfirmation),
      confirmationPrompt: p.confirmationPrompt ? String(p.confirmationPrompt) : undefined,
      plannedAction:
        p.plannedAction && p.plannedAction.type
          ? { type: p.plannedAction.type, summary: String(p.plannedAction.summary || ''), params: p.plannedAction.params || {} }
          : { type: 'none', summary: '' },
    };
  } catch {
    return {
      reply: raw.trim() || 'Response parse nahi ho saka.',
      spokenReply: raw.trim().slice(0, 180) || 'Done.',
      requiresConfirmation: false,
      plannedAction: { type: 'none', summary: '' },
    };
  }
}

async function callGemini(model: string, sys: string, historyText: string, msg: string) {
  if (!process.env.GEMINI_API_KEY?.trim()) {
    throw new Error('GEMINI_API_KEY Settings -> Secrets mein configure nahi hai.');
  }
  const interaction = await geminiClient.interactions.create({
    model: model || 'gemini-helium',
    system_instruction: sys,
    input: `${historyText ? `Recent conversation:\n${historyText}\n\n` : ''}User message: ${msg}`,
    response_format: { type: 'text', mime_type: 'application/json', schema: ACTION_SCHEMA },
    store: false,
  });
  const text = interaction.output_text?.trim() || '';
  if (!text) throw new Error('Gemini returned empty response.');
  return safeParseAiJson(text);
}

async function callOpenAiCompatible(params: {
  url: string;
  apiKey: string;
  model: string;
  sys: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  msg: string;
  extraHeaders?: Record<string, string>;
}) {
  const resp = await fetch(params.url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${params.apiKey}`,
      ...(params.extraHeaders || {}),
    },
    body: JSON.stringify({
      model: params.model,
      temperature: 0.3,
      messages: [
        { role: 'system', content: `${params.sys}\nRespond ONLY with raw JSON matching: ${JSON.stringify(ACTION_SCHEMA)}` },
        ...params.history.slice(-8).map((m) => ({ role: m.role, content: m.content })),
        { role: 'user', content: params.msg },
      ],
    }),
  });
  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    throw new Error(`Provider HTTP ${resp.status}: ${errText.slice(0, 200)}`);
  }
  const data = (await resp.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const content = data.choices?.[0]?.message?.content || '';
  if (!content) throw new Error('Model returned empty response.');
  return safeParseAiJson(content);
}

// ---------------------------------------------------------------------------
// 4. Express App & Routes
// ---------------------------------------------------------------------------
const app = express();
app.use(express.json({ limit: '5mb' }));

// Health & Default Domain Exclusions
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, version: '23.1', excludedDefaults: DEFAULT_EXCLUDED_DOMAIN_SUFFIXES });
});

// --- SEO Smart Crawler V23.1 Endpoints ---
app.post('/api/seo/detect-pages', async (req, res) => {
  const url = String(req.body?.url || '');
  const delaySec = Number(req.body?.delaySec ?? 0.3);
  const out = await detectTotalPages(url, Math.min(Math.max(delaySec, 0.1), 2));
  if (out.error) {
    res.status(422).json({ error: out.error });
    return;
  }
  res.json({ info: out.info });
});

app.post('/api/seo/fetch-articles', async (req, res) => {
  const info = req.body?.info as PaginationInfo | undefined;
  const pageFrom = Math.max(1, Number(req.body?.pageFrom || 1));
  const pageTo = Math.max(pageFrom, Math.min(pageFrom + 49, Number(req.body?.pageTo || pageFrom)));
  const delaySec = Math.min(Math.max(Number(req.body?.delaySec ?? 0.3), 0.1), 2);
  if (!info || !info.firstUrl) {
    res.status(400).json({ error: 'Detect pagination first.' });
    return;
  }
  const out = await collectArticlesFromPages(info, pageFrom, pageTo, delaySec);
  res.json(out);
});

app.post('/api/seo/extract-backlinks', async (req, res) => {
  const urls = Array.isArray(req.body?.urls) ? req.body.urls.map(String).slice(0, 120) : [];
  const delaySec = Math.min(Math.max(Number(req.body?.delaySec ?? 0.25), 0.1), 2);
  const workers = Math.min(Math.max(Number(req.body?.workers ?? 5), 1), 12);
  if (!urls.length) {
    res.status(400).json({ error: 'Select at least one article URL.' });
    return;
  }
  const out = await extractBacklinksBatch(urls, delaySec, workers);
  recordHistory('Backlink Finder', `${urls.length} articles`, urls.length, out.links.length);
  res.json(out);
});

app.post('/api/seo/verify-backlinks', async (req, res) => {
  const rows = Array.isArray(req.body?.rows) ? (req.body.rows as BacklinkRecord[]).slice(0, 200) : [];
  const workers = Math.min(Math.max(Number(req.body?.workers ?? 6), 1), 16);
  if (!rows.length) {
    res.status(400).json({ error: 'No backlinks to verify.' });
    return;
  }
  const verified = await verifyBacklinksBatch(rows, workers);
  const liveCount = verified.filter((r) => r.backlinkStatus === 'Live').length;
  recordHistory('Live Verification', `${rows.length} links`, liveCount, rows.length);
  res.json({ rows: verified });
});

app.post('/api/seo/unique-domains', (req, res) => {
  const items = Array.isArray(req.body?.items) ? req.body.items : [];
  if (!items.length) {
    res.status(400).json({ error: 'No URLs supplied.' });
    return;
  }
  const out = groupUrlsByRootDomain(items);
  recordHistory('Unique Domain Finder', `${out.summary.totalUrls} URLs`, out.summary.uniqueDomains, out.summary.totalUrls);
  res.json(out);
});

app.post('/api/seo/keyword-research', async (req, res) => {
  const mode = req.body?.mode === 'onpage' ? 'onpage' : 'seed';
  if (mode === 'seed') {
    const seed = String(req.body?.seed || '').trim();
    const maxIdeas = Math.min(Math.max(Number(req.body?.maxIdeas || 35), 5), 80);
    if (!seed) {
      res.status(400).json({ error: 'Enter a seed keyword.' });
      return;
    }
    const rows = await generateSeedKeywords(seed, maxIdeas);
    recordHistory('Keyword Research', seed, rows.length, rows.length);
    res.json({ rows });
    return;
  }
  const url = String(req.body?.url || '').trim();
  const topN = Math.min(Math.max(Number(req.body?.topN || 25), 5), 60);
  const out = await extractOnpageKeywords(url, topN);
  if (out.error) {
    res.status(422).json({ error: out.error });
    return;
  }
  recordHistory('Keyword Research', url, out.rows.length, out.meta?.wordCount || 0);
  res.json(out);
});

app.post('/api/seo/competitor-audit', async (req, res) => {
  const yourUrl = String(req.body?.yourUrl || '').trim();
  const compUrls = Array.isArray(req.body?.compUrls)
    ? req.body.compUrls.map(String).filter((u: string) => u.trim()).slice(0, 5)
    : [];
  const targets: Array<{ role: string; url: string }> = [];
  if (yourUrl) targets.push({ role: 'Your Site', url: yourUrl });
  compUrls.forEach((u: string) => targets.push({ role: 'Competitor', url: u }));
  if (!targets.length) {
    res.status(400).json({ error: 'Enter at least one website URL.' });
    return;
  }
  const rows = await Promise.all(targets.map((t) => auditSingleSiteSeo(t.url, t.role)));
  recordHistory('Competitor Analysis', `${rows.length} sites audited`, rows.length, 0);
  res.json({ rows });
});

app.post('/api/seo/competitor-gap', (req, res) => {
  const yourDomain = String(req.body?.yourDomain || '').trim();
  const compDomains = Array.isArray(req.body?.compDomains)
    ? req.body.compDomains.map(String).filter((d: string) => d.trim())
    : [];
  const backlinks = Array.isArray(req.body?.backlinks) ? (req.body.backlinks as BacklinkRecord[]) : [];
  if (!yourDomain || !compDomains.length || !backlinks.length) {
    res.status(400).json({ error: 'Need your domain, competitor domains, and backlink dataset.' });
    return;
  }
  const out = analyzeCompetitorBacklinkGap(yourDomain, compDomains, backlinks);
  recordHistory('Competitor Gap', `${yourDomain} vs ${compDomains.length}`, out.summary.gapDomains, out.summary.sharedDomains);
  res.json(out);
});

app.post('/api/seo/toxic-audit', async (req, res) => {
  const entries = Array.isArray(req.body?.entries) ? req.body.entries.slice(0, 150) : [];
  const targetDomain = String(req.body?.targetDomain || '').trim();
  const threshold = Math.min(Math.max(Number(req.body?.threshold || 60), 25), 90);
  if (!entries.length) {
    res.status(400).json({ error: 'Provide backlink URLs to audit.' });
    return;
  }
  const rows = await analyzeToxicBacklinksBatch(entries, targetDomain);
  const disavowText = buildDisavowText(rows, threshold);
  const flagged = rows.filter((r) => r.spamScoreNum >= threshold).length;
  recordHistory('Toxic Backlink Audit', `${rows.length} URLs`, rows.length, flagged);
  res.json({ rows, disavowText });
});

app.post('/api/seo/content-gap', async (req, res) => {
  const yourUrl = ensureUrl(String(req.body?.yourUrl || ''));
  const compUrls = Array.isArray(req.body?.compUrls)
    ? req.body.compUrls.map((u: string) => ensureUrl(String(u))).filter(Boolean).slice(0, 5)
    : [];
  if (!yourUrl || !compUrls.length) {
    res.status(400).json({ error: 'Enter your URL and at least one competitor URL.' });
    return;
  }
  const out = await runContentGap(yourUrl, compUrls as string[]);
  if ('error' in out) {
    res.status(422).json({ error: out.error });
    return;
  }
  recordHistory('Content Gap Analysis', yourUrl, out.gapRows.length, out.headingsRows.length);
  res.json(out);
});

app.post('/api/seo/serp-track', async (req, res) => {
  const keyword = String(req.body?.keyword || '').trim();
  const targetDomain = String(req.body?.targetDomain || '').trim();
  if (!keyword || !targetDomain) {
    res.status(400).json({ error: 'Enter both keyword and target domain.' });
    return;
  }
  const out = await trackSerpPosition(keyword, targetDomain);
  if (out.error || !out.entry) {
    res.status(422).json({ error: out.error || 'SERP lookup failed.' });
    return;
  }
  recordHistory('SERP Tracker', `${keyword} (${targetDomain})`, out.entry.position, 30);
  res.json({ entry: out.entry });
});

app.post('/api/seo/keyword-difficulty', async (req, res) => {
  const keyword = String(req.body?.keyword || '').trim();
  if (!keyword) {
    res.status(400).json({ error: 'Enter a keyword.' });
    return;
  }
  const out = await scoreKeywordDifficulty(keyword);
  if (out.error || !out.result) {
    res.status(422).json({ error: out.error || 'KD lookup failed.' });
    return;
  }
  recordHistory('Keyword Difficulty', keyword, out.result.kdScore, out.result.highAuthHits);
  res.json({ result: out.result });
});

app.post('/api/seo/extract-emails', async (req, res) => {
  const urls = Array.isArray(req.body?.urls)
    ? Array.from(new Set(req.body.urls.map(String).filter((u: string) => u.trim()))).slice(0, 60)
    : [];
  const maxPages = Math.min(Math.max(Number(req.body?.maxPages || 6), 1), 20);
  const deepScan = req.body?.deepScan !== false;
  const delaySec = Math.min(Math.max(Number(req.body?.delaySec ?? 0.5), 0.1), 3);
  const workers = Math.min(Math.max(Number(req.body?.workers ?? 2), 1), 6);
  if (!urls.length) {
    res.status(400).json({ error: 'Provide at least one website URL.' });
    return;
  }
  const rows = await runEmailBatch(urls as string[], { maxPages, deepScan, delaySec, workers });
  const totalEmails = rows.reduce((sum, r) => sum + r.emailCount, 0);
  recordHistory('Email Extraction', `${rows.length} websites`, totalEmails, rows.length);
  res.json({ rows });
});

app.post('/api/seo/email-filter-analyze', async (req, res) => {
  const urls = Array.isArray(req.body?.urls)
    ? req.body.urls.map(String).filter(Boolean).slice(0, 30)
    : [];
  if (!urls.length) {
    res.status(400).json({ error: 'No URLs provided.' });
    return;
  }
  const categories = await analyzeCategoriesBatch(urls);
  res.json({ categories });
});

app.get('/api/seo/email-filter-selections/:fileHash', (req, res) => {
  const fileHash = String(req.params.fileHash);
  const rows = crawlerDb
    .prepare('SELECT website, email, action, event_time FROM email_filter_selections WHERE file_hash = ? ORDER BY id ASC')
    .all(fileHash) as Array<{ website: string; email: string; action: string; event_time: string }>;
  res.json({ events: rows });
});

app.post('/api/seo/email-filter-selections', (req, res) => {
  const { fileHash, website, email, action } = req.body || {};
  if (!fileHash || !website || !email || !action) {
    res.status(400).json({ error: 'Missing selection payload.' });
    return;
  }
  const ts = new Date().toISOString().slice(0, 19).replace('T', ' ');
  crawlerDb
    .prepare('INSERT INTO email_filter_selections(file_hash, website, email, action, event_time) VALUES(?, ?, ?, ?, ?)')
    .run(String(fileHash), String(website), String(email), String(action), ts);
  res.json({ ok: true });
});

app.get('/api/seo/history', (_req, res) => {
  const rows = crawlerDb
    .prepare('SELECT id, timestamp, tool, target, primary_count, secondary_count, status FROM scan_history ORDER BY id DESC LIMIT 500')
    .all() as Array<{
    id: number;
    timestamp: string;
    tool: string;
    target: string;
    primary_count: number;
    secondary_count: number;
    status: string;
  }>;
  res.json({
    items: rows.map((r) => ({
      id: r.id,
      timestamp: r.timestamp,
      tool: r.tool,
      target: r.target,
      primaryMetric: r.primary_count,
      secondaryMetric: r.secondary_count,
      status: r.status,
    })),
  });
});

app.delete('/api/seo/history', (_req, res) => {
  crawlerDb.prepare('DELETE FROM scan_history').run();
  res.json({ ok: true });
});

// --- Campaigns & Persisted Workspace Snapshots ---
app.get('/api/seo/campaigns', (_req, res) => {
  const rows = crawlerDb
    .prepare('SELECT id, name, created_at, updated_at FROM campaigns ORDER BY updated_at DESC')
    .all() as Array<{ id: string; name: string; created_at: string; updated_at: string }>;
  res.json({
    campaigns: rows.map((r) => ({
      id: r.id,
      name: r.name,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    })),
  });
});

app.post('/api/seo/campaigns', (req, res) => {
  const name = String(req.body?.name || '').trim().slice(0, 80);
  if (!name) {
    res.status(400).json({ error: 'Campaign name is required.' });
    return;
  }
  const id = `cmp-${crypto.randomUUID().slice(0, 8)}`;
  const now = new Date().toISOString();
  crawlerDb
    .prepare('INSERT INTO campaigns(id, name, created_at, updated_at) VALUES(?, ?, ?, ?)')
    .run(id, name, now, now);
  res.json({ campaign: { id, name, createdAt: now, updatedAt: now } });
});

app.patch('/api/seo/campaigns/:id', (req, res) => {
  const id = String(req.params.id);
  const name = String(req.body?.name || '').trim().slice(0, 80);
  if (!name) {
    res.status(400).json({ error: 'Campaign name is required.' });
    return;
  }
  const now = new Date().toISOString();
  crawlerDb.prepare('UPDATE campaigns SET name = ?, updated_at = ? WHERE id = ?').run(name, now, id);
  res.json({ ok: true });
});

app.delete('/api/seo/campaigns/:id', (req, res) => {
  const id = String(req.params.id);
  if (id === 'default') {
    res.status(400).json({ error: 'Default campaign cannot be deleted.' });
    return;
  }
  crawlerDb.prepare('DELETE FROM workspace_snapshots WHERE campaign_id = ?').run(id);
  crawlerDb.prepare('DELETE FROM campaigns WHERE id = ?').run(id);
  res.json({ ok: true });
});

app.get('/api/seo/workspace/:campaignId', (req, res) => {
  const campaignId = String(req.params.campaignId);
  const row = crawlerDb
    .prepare('SELECT state_json, updated_at FROM workspace_snapshots WHERE campaign_id = ?')
    .get(campaignId) as { state_json: string; updated_at: string } | undefined;
  if (!row) {
    res.json({ data: null });
    return;
  }
  try {
    res.json({ data: JSON.parse(row.state_json), updatedAt: row.updated_at });
  } catch {
    res.json({ data: null });
  }
});

app.put('/api/seo/workspace/:campaignId', (req, res) => {
  const campaignId = String(req.params.campaignId);
  const data = req.body?.data;
  if (!data || typeof data !== 'object') {
    res.status(400).json({ error: 'Invalid snapshot payload.' });
    return;
  }
  const now = new Date().toISOString();
  crawlerDb
    .prepare(
      `INSERT INTO workspace_snapshots(campaign_id, state_json, updated_at)
       VALUES(?, ?, ?)
       ON CONFLICT(campaign_id) DO UPDATE SET state_json = excluded.state_json, updated_at = excluded.updated_at`
    )
    .run(campaignId, JSON.stringify(data), now);
  crawlerDb.prepare('UPDATE campaigns SET updated_at = ? WHERE id = ?').run(now, campaignId);
  res.json({ ok: true, updatedAt: now });
});

// --- Persistent Custom AI Widgets ---
app.get('/api/seo/widgets', (_req, res) => {
  const rows = crawlerDb
    .prepare('SELECT id, title, description, payload_json, created_at FROM custom_widgets ORDER BY created_at ASC')
    .all() as Array<{ id: string; title: string; description: string; payload_json: string | null; created_at: string }>;
  res.json({
    widgets: rows.map((r) => {
      let payload = {};
      if (r.payload_json) {
        try {
          payload = JSON.parse(r.payload_json);
        } catch {
          payload = {};
        }
      }
      return { id: r.id, title: r.title, description: r.description, payload, createdAt: r.created_at };
    }),
  });
});

app.post('/api/seo/widgets', (req, res) => {
  const id = String(req.body?.id || `w-${Date.now()}`);
  const title = String(req.body?.title || 'Custom Filter').slice(0, 60);
  const description = String(req.body?.description || '').slice(0, 200);
  const payload = req.body?.payload || {};
  const createdAt = String(req.body?.createdAt || new Date().toISOString());
  crawlerDb
    .prepare(
      `INSERT INTO custom_widgets(id, title, description, payload_json, created_at)
       VALUES(?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET title = excluded.title, description = excluded.description, payload_json = excluded.payload_json`
    )
    .run(id, title, description, JSON.stringify(payload), createdAt);
  res.json({ widget: { id, title, description, payload, createdAt } });
});

app.delete('/api/seo/widgets/:id', (req, res) => {
  crawlerDb.prepare('DELETE FROM custom_widgets WHERE id = ?').run(String(req.params.id));
  res.json({ ok: true });
});

// --- Modular AI Drawer Endpoints (ai_agent_history.sqlite3) ---
app.get('/api/ai/providers', (_req, res) => {
  res.json({ providers: getProvidersList() });
});

app.get('/api/ai/threads', (_req, res) => {
  const rows = aiDb
    .prepare(
      `SELECT t.id, t.title, t.created_at, t.updated_at,
              (SELECT COUNT(*) FROM chat_messages m WHERE COALESCE(m.thread_id, 'default') = t.id) AS msg_count
       FROM chat_threads t
       ORDER BY t.updated_at DESC`
    )
    .all() as Array<{ id: string; title: string; created_at: string; updated_at: string; msg_count: number }>;
  res.json({
    threads: rows.map((r) => ({
      id: r.id,
      title: r.title,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      messageCount: Number(r.msg_count || 0),
    })),
  });
});

app.post('/api/ai/threads', (req, res) => {
  const id = `thr-${crypto.randomUUID().slice(0, 8)}`;
  const title = String(req.body?.title || 'New Chat').trim().slice(0, 80) || 'New Chat';
  const now = new Date().toISOString();
  aiDb
    .prepare('INSERT INTO chat_threads(id, title, created_at, updated_at) VALUES(?, ?, ?, ?)')
    .run(id, title, now, now);
  res.json({ thread: { id, title, createdAt: now, updatedAt: now, messageCount: 0 } });
});

app.patch('/api/ai/threads/:id', (req, res) => {
  const id = String(req.params.id);
  const title = String(req.body?.title || '').trim().slice(0, 80);
  if (!title) {
    res.status(400).json({ error: 'Thread title is required.' });
    return;
  }
  aiDb.prepare('UPDATE chat_threads SET title = ?, updated_at = ? WHERE id = ?').run(title, new Date().toISOString(), id);
  res.json({ ok: true });
});

app.delete('/api/ai/threads/:id', (req, res) => {
  const id = String(req.params.id);
  aiDb.prepare(`DELETE FROM chat_messages WHERE COALESCE(thread_id, 'default') = ?`).run(id);
  if (id !== 'default') {
    aiDb.prepare('DELETE FROM chat_threads WHERE id = ?').run(id);
  }
  res.json({ ok: true });
});

app.get('/api/ai/history', (req, res) => {
  const threadId = String(req.query?.threadId || 'default');
  const q = String(req.query?.q || '').trim().toLowerCase();
  const rows = q
    ? (aiDb
        .prepare(
          `SELECT id, role, content, meta_json, created_at FROM chat_messages
           WHERE COALESCE(thread_id, 'default') = ? AND LOWER(content) LIKE ?
           ORDER BY created_at ASC LIMIT 300`
        )
        .all(threadId, `%${q}%`) as Array<{ id: string; role: string; content: string; meta_json: string | null; created_at: string }>)
    : (aiDb
        .prepare(
          `SELECT id, role, content, meta_json, created_at FROM chat_messages
           WHERE COALESCE(thread_id, 'default') = ?
           ORDER BY created_at ASC LIMIT 300`
        )
        .all(threadId) as Array<{ id: string; role: string; content: string; meta_json: string | null; created_at: string }>);
  const messages = rows.map((row) => {
    let meta: Record<string, unknown> = {};
    if (row.meta_json) {
      try {
        meta = JSON.parse(row.meta_json) as Record<string, unknown>;
      } catch {
        meta = {};
      }
    }
    return { id: row.id, role: row.role, content: row.content, createdAt: row.created_at, ...meta };
  });
  res.json({ messages, settings: readSettingsFromDb() });
});

app.post('/api/ai/history/message', (req, res) => {
  const body = req.body as {
    id?: string;
    threadId?: string;
    role?: string;
    content?: string;
    createdAt?: string;
    meta?: Record<string, unknown>;
  };
  const role = body.role === 'user' || body.role === 'assistant' || body.role === 'system' ? body.role : null;
  if (!role || typeof body.content !== 'string') {
    res.status(400).json({ error: 'Invalid message payload.' });
    return;
  }
  const threadId = body.threadId || 'default';
  const id = body.id || crypto.randomUUID();
  const createdAt = body.createdAt || new Date().toISOString();
  const existingThread = aiDb.prepare('SELECT title FROM chat_threads WHERE id = ?').get(threadId) as
    | { title: string }
    | undefined;
  if (!existingThread) {
    aiDb
      .prepare('INSERT INTO chat_threads(id, title, created_at, updated_at) VALUES(?, ?, ?, ?)')
      .run(threadId, role === 'user' ? body.content.slice(0, 42) : 'New Chat', createdAt, createdAt);
  } else {
    if (existingThread.title === 'New Chat' && role === 'user' && body.content.trim()) {
      aiDb
        .prepare('UPDATE chat_threads SET title = ?, updated_at = ? WHERE id = ?')
        .run(body.content.trim().slice(0, 42), createdAt, threadId);
    } else {
      aiDb.prepare('UPDATE chat_threads SET updated_at = ? WHERE id = ?').run(createdAt, threadId);
    }
  }

  aiDb
    .prepare(
      `INSERT INTO chat_messages (id, thread_id, role, content, meta_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET content = excluded.content, meta_json = excluded.meta_json`
    )
    .run(id, threadId, role, body.content, body.meta ? JSON.stringify(body.meta) : null, createdAt);
  res.json({ ok: true, id });
});

app.patch('/api/ai/history/message/:id', (req, res) => {
  const id = String(req.params.id);
  const existing = aiDb.prepare('SELECT meta_json FROM chat_messages WHERE id = ?').get(id) as { meta_json: string | null } | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Message not found' });
    return;
  }
  let cur: Record<string, unknown> = {};
  try {
    if (existing.meta_json) cur = JSON.parse(existing.meta_json) as Record<string, unknown>;
  } catch {
    cur = {};
  }
  aiDb.prepare('UPDATE chat_messages SET meta_json = ? WHERE id = ?').run(
    JSON.stringify({ ...cur, ...(req.body?.meta || {}) }),
    id
  );
  res.json({ ok: true });
});

app.post('/api/ai/history/settings', (req, res) => {
  res.json({ ok: true, settings: saveSettingsToDb((req.body || {}) as Partial<AiSettings>) });
});

app.delete('/api/ai/history', (req, res) => {
  const threadId = req.query?.threadId ? String(req.query.threadId) : null;
  if (threadId) {
    aiDb.prepare(`DELETE FROM chat_messages WHERE COALESCE(thread_id, 'default') = ?`).run(threadId);
  } else {
    aiDb.prepare('DELETE FROM chat_messages').run();
  }
  res.json({ ok: true });
});

app.post('/api/ai/chat', async (req, res) => {
  try {
    const body = req.body as {
      message?: string;
      history?: Array<{ role: 'user' | 'assistant'; content: string }>;
      context?: WorkspaceContextSnapshot;
      settings?: Partial<AiSettings>;
    };
    const msg = typeof body.message === 'string' ? body.message.trim() : '';
    if (!msg) {
      res.status(400).json({ error: 'Message cannot be empty.' });
      return;
    }
    const stored = readSettingsFromDb();
    const provider: LlmProviderId = (['gemini', 'groq', 'openrouter'].includes(body.settings?.provider || '')
      ? body.settings?.provider
      : stored.provider) as LlmProviderId;
    const model = body.settings?.model || stored.model || 'gemini-helium';
    const language: AssistantLanguage = body.settings?.language || stored.language || 'roman-urdu';
    const requireConfirmation =
      typeof body.settings?.requireConfirmation === 'boolean'
        ? body.settings.requireConfirmation
        : stored.requireConfirmation;

    const context: WorkspaceContextSnapshot = body.context || {
      activePage: 'backlink-finder',
      tableState: {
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
      },
      counts: {
        articles: 0, backlinks: 0, dofollow: 0, nofollow: 0, verifiedLive: 0, brokenLinks: 0,
        uniqueDomains: 0, toxicHighRisk: 0, emailsSites: 0, totalEmails: 0, vendorSites: 0,
        keywords: 0, competitors: 0, contentGaps: 0,
      },
      lastDetectedPagination: null,
      topDomains: [],
      customWidgetsCount: 0,
    };

    const sys = buildSystemInstruction(language, context, requireConfirmation);
    const history = Array.isArray(body.history) ? body.history.slice(-8) : [];
    const historyText = history.map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`).join('\n');

    let result: ParsedAiResponse;
    if (provider === 'gemini') {
      result = await callGemini(model, sys, historyText, msg);
    } else if (provider === 'groq') {
      const apiKey = process.env.GROQ_API_KEY?.trim();
      if (!apiKey) {
        res.status(503).json({ error: 'GROQ_API_KEY Settings -> Secrets mein configure nahi hai.' });
        return;
      }
      result = await callOpenAiCompatible({
        url: 'https://api.groq.com/openai/v1/chat/completions',
        apiKey,
        model: model || 'llama-3.3-70b-versatile',
        sys,
        history,
        msg,
      });
    } else {
      const apiKey = process.env.OPENROUTER_API_KEY?.trim();
      if (!apiKey) {
        res.status(503).json({ error: 'OPENROUTER_API_KEY Settings -> Secrets mein configure nahi hai.' });
        return;
      }
      result = await callOpenAiCompatible({
        url: 'https://openrouter.ai/api/v1/chat/completions',
        apiKey,
        model: model || 'meta-llama/llama-3.3-70b-instruct:free',
        sys,
        history,
        msg,
        extraHeaders: { 'HTTP-Referer': process.env.APP_URL || 'http://localhost:3000', 'X-Title': 'SEO Smart Crawler V23.1' },
      });
    }

    res.json({ ...result, provider, model });
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'AI request failed.' });
  }
});

async function start() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({ server: { middlewareMode: true }, appType: 'spa' });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => res.sendFile(path.join(distDir, 'index.html')));
  }
  app.listen(PORT, '0.0.0.0', () => console.log(`SEO Smart Crawler V23.1 running at http://localhost:${PORT}`));
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
