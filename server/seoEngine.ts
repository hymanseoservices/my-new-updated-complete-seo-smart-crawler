import * as cheerio from 'cheerio';
import type { Element } from 'domhandler';
import dns from 'dns/promises';
import net from 'net';
import type {
  BacklinkRecord,
  CompetitorAnchorRow,
  CompetitorAuditRow,
  CompetitorGapRow,
  ContentGapRow,
  EmailExtractionRow,
  GroupedUrlRow,
  KeywordDifficultyResult,
  KeywordRow,
  PaginationInfo,
  SerpHistoryRow,
  ToxicAuditRow,
  UniqueDomainRow,
} from '../src/shared/types.ts';

// =====================================================================
// CONSTANTS (ported directly from SEO Smart Crawler V23.1)
// =====================================================================
const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

export const SOCIAL_DOMAINS = new Set([
  'instagram.com', 'facebook.com', 'twitter.com', 'x.com', 'linkedin.com',
  'youtube.com', 'youtu.be', 'pinterest.com', 'tiktok.com', 'reddit.com',
  't.me', 'telegram.me', 'whatsapp.com', 'threads.net', 'tumblr.com',
]);

const SKIP_SEGMENTS = new Set([
  'contact', 'contact-us', 'about', 'about-us', 'privacy', 'privacy-policy',
  'terms', 'login', 'register', 'cart', 'checkout', 'tag', 'tags', 'author',
  'authors', 'wp-admin', 'wp-login', 'wp-content', 'wp-json', 'feed', 'search',
  'account', 'my-account', 'cookie-policy', 'category', 'categories', 'topic',
  'topics', 'page', 'pages', 'product-category', 'product-tag', 'comments',
]);

const ASSET_EXTENSIONS = [
  '.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg', '.pdf', '.zip', '.mp4',
  '.mp3', '.doc', '.docx', '.xls', '.xlsx', '.css', '.js', '.woff', '.woff2',
];

const TRACKING_PARAMS = new Set([
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content',
  'gclid', 'fbclid', 'mc_cid', 'mc_eid',
]);

const MULTI_LEVEL_TLDS = new Set([
  'co.uk', 'org.uk', 'ac.uk', 'gov.uk', 'co.in', 'net.in', 'org.in', 'gov.in',
  'com.pk', 'net.pk', 'org.pk', 'edu.pk', 'gov.pk', 'com.au', 'net.au',
  'org.au', 'co.nz', 'com.br', 'com.cn', 'co.jp', 'co.kr', 'com.sg', 'com.my',
  'com.tr', 'com.sa', 'co.za', 'com.mx', 'com.ar', 'com.ng', 'com.bd', 'com.ph',
  'com.vn', 'com.eg', 'com.ua',
]);

const CHALLENGE_MARKERS = [
  'just a moment', 'checking your browser before accessing', 'verify you are human',
  'cf-browser-verification', 'attention required! | cloudflare',
  'enable javascript and cookies to continue', 'ddos-guard', 'sucuri website firewall',
];

const SHARE_URL_PATTERNS = [
  'sharer.php', '/share', 'intent/tweet', 'sharearticle', 'api.whatsapp.com/send',
  't.me/share', 'pinterest.com/pin/create',
];

const SHARE_TEXT_MARKERS = [
  'share this', 'share post', 'share article', 'share on', 'tweet', 'pin it', 'like & share',
];

const FREE_MAIL_DOMAINS = new Set([
  'gmail.com', 'googlemail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'live.com',
  'icloud.com', 'aol.com', 'proton.me', 'protonmail.com', 'yandex.com', 'mail.com', 'gmx.com',
  'zoho.com', 'msn.com', 'rediffmail.com', 'ymail.com',
]);

const STOP_WORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'for', 'from', 'has', 'have',
  'he', 'her', 'his', 'if', 'in', 'into', 'is', 'it', 'its', 'of', 'on', 'or',
  'our', 'out', 'so', 'that', 'the', 'their', 'them', 'then', 'there', 'these',
  'they', 'this', 'to', 'up', 'was', 'we', 'were', 'what', 'when', 'where',
  'which', 'who', 'will', 'with', 'you', 'your', 'can', 'all', 'more', 'most',
  'other', 'some', 'such', 'than', 'too', 'very', 'just', 'also', 'about',
]);

const VENDOR_GUEST_POST_PHRASES = [
  'write for us', 'write-for-us', 'guest post', 'guest-post', 'guest posting',
  'submit a guest post', 'submit guest post', 'submit an article', 'submit article',
  'sponsored post', 'sponsored article', 'paid post', 'link insertion',
  'buy backlinks', 'contributor guidelines', 'become a contributor',
  'accepting guest posts', 'advertise with us', 'editorial guidelines',
];

const MULTI_NICHE_CLUSTERS: Record<string, string[]> = {
  crypto: ['crypto', 'cryptocurrency', 'bitcoin', 'blockchain', 'forex', 'trading'],
  tech_coding: ['coding', 'programming', 'software', 'cloud computing', 'cybersecurity', 'ai', 'technology'],
  fashion_beauty: ['fashion', 'beauty', 'skincare', 'makeup', 'style', 'lifestyle'],
  health_fitness: ['health', 'fitness', 'wellness', 'medical', 'nutrition', 'cbd'],
  casino_gaming: ['casino', 'gambling', 'betting', 'poker', 'slots', 'gaming', 'esports'],
  finance_biz: ['finance', 'business', 'real estate', 'marketing', 'seo', 'insurance'],
};

const TOXIC_SPAM_KEYWORDS = [
  'casino', 'viagra', 'cialis', 'poker', 'gambling', 'betting', 'payday',
  'loan', 'crypto-pump', 'porn', 'xxx', 'escort', 'hack', 'warez', 'crack',
  'replica', 'cheap-watches', 'buy-followers', 'adult', 'slots', 'roulette',
  'torrent', 'mp3-download', 'free-download', 'search-news', 'search-images',
];

const TOXIC_SUSPICIOUS_TLDS = [
  '.xyz', '.top', '.click', '.loan', '.work', '.gq', '.ml', '.tk', '.cf',
  '.buzz', '.pw', '.icu', '.info', '.cyou', '.monster', '.rest',
];

const AUTHORITY_DOMAINS = new Set([
  'wikipedia.org', 'forbes.com', 'amazon.com', 'youtube.com', 'reddit.com',
  'medium.com', 'nytimes.com', 'hubspot.com', 'ahrefs.com', 'semrush.com',
  'moz.com', 'searchengineland.com', 'searchenginejournal.com', 'backlinko.com',
  'linkedin.com', 'quora.com', 'github.com', 'microsoft.com', 'apple.com',
]);

export const DEFAULT_EXCLUDED_DOMAIN_SUFFIXES = [
  'play.google.com', 'apps.apple.com', 'itunes.apple.com',
  'wikipedia.org', 'wikimedia.org',
  'facebook.com', 'instagram.com', 'linkedin.com', 'youtube.com',
  'tiktok.com', 'x.com', 'twitter.com', 'reddit.com', 'pinterest.com',
  'news.google.com', 'news.yahoo.com', 'news.microsoft.com',
];

const EMAIL_FIND_RE =
  /[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+/gi;

const EMAIL_FORMAT_RE =
  /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;

const SPAM_QUERY_RE =
  /\/(?:info|news|images|search|web|find|query)\/search\?q=|[?&](?:q|query|s|search|keyword)=.*(?:download|free|apk|pdf|form|news|images)/i;

// =====================================================================
// SSRF GUARD & URL UTILITIES
// =====================================================================
function isPrivateOrBlockedIp(ip: string): boolean {
  const version = net.isIP(ip);
  if (version === 4) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a >= 224) return true;
    return false;
  }
  if (version === 6) {
    const lower = ip.toLowerCase();
    if (lower === '::1' || lower === '::') return true;
    if (lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('fe80')) return true;
    if (lower.startsWith('::ffff:')) {
      return isPrivateOrBlockedIp(lower.replace('::ffff:', ''));
    }
    return false;
  }
  return true;
}

export async function validatePublicUrl(rawUrl: string): Promise<URL> {
  let candidate = String(rawUrl || '').trim();
  if (!candidate) throw new Error('URL is empty');
  if (!/^https?:\/\//i.test(candidate)) candidate = `https://${candidate}`;
  const parsed = new URL(candidate);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http and https URLs are allowed.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('URLs containing credentials are not allowed.');
  }
  const hostname = parsed.hostname.toLowerCase().replace(/\.$/, '');
  if (
    hostname === 'localhost' ||
    hostname === 'localhost.localdomain' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal')
  ) {
    throw new Error('Local or internal hostnames are not allowed.');
  }
  if (net.isIP(hostname)) {
    if (isPrivateOrBlockedIp(hostname)) {
      throw new Error('Private IP addresses are not allowed.');
    }
    return parsed;
  }
  const resolved = await dns.lookup(hostname, { all: true });
  if (!resolved.length) throw new Error('Hostname could not be resolved.');
  for (const entry of resolved) {
    if (isPrivateOrBlockedIp(entry.address)) {
      throw new Error('Domain resolves to a restricted network address.');
    }
  }
  return parsed;
}

export function cleanText(value: unknown): string {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

export function normalizeUrl(raw: string | undefined | null): string | null {
  if (!raw) return null;
  try {
    const noFrag = String(raw).trim().split('#')[0];
    if (!noFrag) return null;
    const parsed = new URL(noFrag);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (!parsed.host) return null;
    const path = (parsed.pathname || '/').replace(/\/{2,}/g, '/').replace(/\/+$/, '') || '/';
    const keepParams = new URLSearchParams();
    parsed.searchParams.forEach((v, k) => {
      if (!TRACKING_PARAMS.has(k.toLowerCase())) keepParams.append(k, v);
    });
    const qs = keepParams.toString();
    return `${parsed.protocol}//${parsed.host.toLowerCase()}${path}${qs ? `?${qs}` : ''}`;
  } catch {
    return null;
  }
}

export function ensureUrl(raw: string | undefined | null): string | null {
  const s = String(raw || '').trim();
  if (!s) return null;
  return normalizeUrl(/^https?:\/\//i.test(s) ? s : `https://${s}`);
}

export function getHost(url: string | undefined | null): string {
  if (!url) return '';
  const target = /^https?:\/\//i.test(url) ? url : `https://${url}`;
  try {
    return new URL(target).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return '';
  }
}

export function getRootDomain(urlOrHost: string | undefined | null): string {
  const host = getHost(urlOrHost);
  if (!host) return '';
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)) return host;
  const parts = host.split('.').filter(Boolean);
  if (parts.length <= 2) return host;
  const lastTwo = parts.slice(-2).join('.');
  if (MULTI_LEVEL_TLDS.has(lastTwo) && parts.length >= 3) {
    return parts.slice(-3).join('.');
  }
  return lastTwo;
}

export function sameDomain(url: string, baseUrl: string): boolean {
  const h = getHost(url);
  const b = getHost(baseUrl);
  return Boolean(h && b && (h === b || h.endsWith(`.${b}`)));
}

export function isAsset(url: string): boolean {
  try {
    const p = new URL(url).pathname.toLowerCase();
    return ASSET_EXTENSIONS.some((ext) => p.endsWith(ext));
  } catch {
    return false;
  }
}

function resolveUrl(base: string, href: string): string | null {
  try {
    return normalizeUrl(new URL(href, base).toString());
  } catch {
    return null;
  }
}

function looksLikeChallenge(html: string): boolean {
  const sample = (html || '').slice(0, 12000).toLowerCase();
  return CHALLENGE_MARKERS.some((m) => sample.includes(m));
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

export async function fetchHtml(
  rawUrl: string,
  opts: { delayMs?: number; timeoutMs?: number; maxBytes?: number } = {}
): Promise<{ html: string; finalUrl: string; status: number } | { error: string; status?: number }> {
  const { delayMs = 0, timeoutMs = 12000, maxBytes = 1_500_000 } = opts;
  if (delayMs > 0) await sleep(delayMs);

  let safeUrl: URL;
  try {
    safeUrl = await validatePublicUrl(rawUrl);
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Invalid URL' };
  }

  let currentUrl = safeUrl.toString();
  for (let redirects = 0; redirects < 5; redirects += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const resp = await fetch(currentUrl, {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': USER_AGENT,
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
        },
      });
      clearTimeout(timer);

      if ([301, 302, 303, 307, 308].includes(resp.status)) {
        const loc = resp.headers.get('location');
        if (!loc) return { error: `HTTP ${resp.status}`, status: resp.status };
        const nextUrl = new URL(loc, currentUrl).toString();
        await validatePublicUrl(nextUrl);
        currentUrl = nextUrl;
        continue;
      }

      if (resp.status >= 400) {
        return { error: `HTTP ${resp.status}`, status: resp.status };
      }

      const ct = (resp.headers.get('content-type') || '').toLowerCase();
      if (ct && !['html', 'xml', 'text', 'json'].some((t) => ct.includes(t))) {
        return { error: 'Unsupported content type', status: resp.status };
      }

      const raw = await resp.text();
      const html = raw.slice(0, maxBytes);
      if (ct.includes('html') && looksLikeChallenge(html)) {
        return { error: 'Bot/Cloudflare challenge page detected', status: resp.status };
      }
      return { html, finalUrl: currentUrl, status: resp.status };
    } catch (err) {
      clearTimeout(timer);
      return { error: err instanceof Error ? err.message.slice(0, 180) : 'Request failed' };
    }
  }
  return { error: 'Too many redirects' };
}

async function runPool<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let nextIdx = 0;
  const max = Math.max(1, Math.min(concurrency, items.length || 1));

  await Promise.all(
    Array.from({ length: max }).map(async () => {
      while (nextIdx < items.length) {
        const idx = nextIdx;
        nextIdx += 1;
        results[idx] = await worker(items[idx], idx);
      }
    })
  );
  return results;
}

// =====================================================================
// CHROME DETECTION
// =====================================================================
const SAFE_PREFIXES = [
  'has-', 'with-', 'no-', 'without-', 'elementor-', 'et_pb', 'page-template',
  'layout-', 'is-', 'type-', 'format-', 'status-', 'category-', 'tag-',
  'wp-singular', 'single-', 'archive', 'woocommerce', 'theme-',
];
const CHROME_TOKEN_RE =
  /sidebar|side-bar|widget|menu|navbar|navigation|(?:^|[-_])nav(?:$|[-_])|footer|masthead|site-header|page-header|breadcrumb|related|popular|trending|recent-post|recommended|newsletter|subscribe|share|sharing|social|comment|respond|pagination|pager|cookie|advert|promo|tagcloud|topbar|top-bar|offcanvas|latest-posts|wp-block-latest|yarpp|author-box|author-bio|about-author|post-navigation|post-nav|nav-previous|nav-next|entry-meta|entry-footer|post-meta|post-tags|tags-links|cat-links|byline|sharedaddy|addtoany|a2a_|heateor|essb|swp_|disqus|wpd-|jp-relatedposts|td-post-sharing|td-post-next-prev|modal|popup|sticky-bar|ad-slot|adsbygoogle/i;
const ELEMENTOR_CHROME_RE =
  /elementor-location-(?:header|footer)|elementor-widget-(?:nav-menu|sidebar|wp-widget|breadcrumbs|share-buttons|post-navigation|search-form|social-icons|author-box|post-comments)/i;
const MENU_TOKEN_RE =
  /menu|navbar|navigation|(?:^|[-_])nav(?:$|[-_])|topbar|top-bar|masthead|site-header/i;
const PAGINATION_RE = /pagina|pager|page-numbers|nav-links|pagenavi|paging|page-nav/i;

function nodeTokens($: cheerio.CheerioAPI, el: Element): string[] {
  const cls = ($(el).attr('class') || '').toLowerCase().split(/\s+/).filter(Boolean);
  const id = ($(el).attr('id') || '').toLowerCase();
  if (id) cls.push(id);
  return cls;
}

function hasChromeTokens($: cheerio.CheerioAPI, el: Element, strict = true): boolean {
  for (const token of nodeTokens($, el)) {
    if (strict) {
      if (ELEMENTOR_CHROME_RE.test(token)) return true;
      if (SAFE_PREFIXES.some((p) => token.startsWith(p))) continue;
      if (CHROME_TOKEN_RE.test(token)) return true;
    } else {
      if (SAFE_PREFIXES.some((p) => token.startsWith(p))) continue;
      if (/^(sidebar|widget-area|widget|secondary|menu|main-menu|site-footer|site-header|footer|masthead)$/i.test(token)) {
        return true;
      }
    }
  }
  return false;
}

function inChrome($: cheerio.CheerioAPI, el: Element, strict = true): boolean {
  const inArticle = $(el).parents('article').length > 0;
  let cur = $(el).parent();
  while (cur.length > 0) {
    const node = cur[0] as Element;
    const name = (node.tagName || '').toLowerCase();
    if (name === 'html' || name === 'body' || !name) break;
    if (name === 'nav' || name === 'aside' || name === 'footer') return true;
    if (name === 'header' && !inArticle) return true;
    if (hasChromeTokens($, node, strict)) return true;
    cur = cur.parent();
  }
  return false;
}

function inMenu($: cheerio.CheerioAPI, el: Element): boolean {
  const inArticle = $(el).parents('article').length > 0;
  let cur = $(el).parent();
  while (cur.length > 0) {
    const node = cur[0] as Element;
    const name = (node.tagName || '').toLowerCase();
    if (name === 'html' || name === 'body' || !name) break;
    if (name === 'nav') return true;
    if (name === 'header' && !inArticle) return true;
    for (const token of nodeTokens($, node)) {
      if (SAFE_PREFIXES.some((p) => token.startsWith(p))) continue;
      if (MENU_TOKEN_RE.test(token)) return true;
    }
    cur = cur.parent();
  }
  return false;
}

function inPaginationZone($: cheerio.CheerioAPI, el: Element): boolean {
  let cur = $(el).parent();
  while (cur.length > 0) {
    const node = cur[0] as Element;
    const tokens = nodeTokens($, node);
    const aria = `${$(node).attr('aria-label') || ''} ${$(node).attr('role') || ''}`.toLowerCase();
    if (tokens.some((t) => PAGINATION_RE.test(t)) || PAGINATION_RE.test(aria)) return true;
    cur = cur.parent();
  }
  return false;
}

// =====================================================================
// 1. PAGINATION DETECTION & ARTICLE COLLECTION (Backlink Finder)
// =====================================================================
const PAGE_PATH_RE = /^(.*?)\/(page|pages)\/(\d+)\/?$/i;
const PAGE_QUERY_KEYS = ['paged', 'page', 'pg', 'pagenum', 'page_num', 'pageno', 'pagenumber'];

function splitPageUrl(url: string): {
  key: string;
  n: number | null;
  pattern: { kind: 'path' | 'query'; token: string } | null;
} {
  const u = new URL(url);
  const host = u.host.toLowerCase().replace(/^www\./, '');
  const m = u.pathname.match(PAGE_PATH_RE);
  if (m) {
    const base = `${host}${m[1] || ''}?${u.searchParams.toString()}`;
    return { key: base, n: Number(m[3]), pattern: { kind: 'path', token: m[2].toLowerCase() } };
  }
  for (const key of PAGE_QUERY_KEYS) {
    const val = u.searchParams.get(key);
    if (val && /^\d+$/.test(val)) {
      const rest = new URLSearchParams(u.searchParams);
      rest.delete(key);
      rest.sort();
      return {
        key: `${host}${u.pathname.replace(/\/+$/, '')}?${rest.toString()}`,
        n: Number(val),
        pattern: { kind: 'query', token: key },
      };
    }
  }
  const sorted = new URLSearchParams(u.searchParams);
  sorted.sort();
  return { key: `${host}${u.pathname.replace(/\/+$/, '')}?${sorted.toString()}`, n: null, pattern: null };
}

function pageOneUrl(url: string): string {
  const u = new URL(url);
  const m = u.pathname.match(PAGE_PATH_RE);
  if (m) {
    u.pathname = m[1] || '/';
    return normalizeUrl(u.toString()) || url;
  }
  for (const key of PAGE_QUERY_KEYS) {
    if (u.searchParams.has(key)) {
      u.searchParams.delete(key);
      return normalizeUrl(u.toString()) || url;
    }
  }
  return url;
}

export function makePageUrl(
  firstUrl: string,
  pattern: { kind: 'path' | 'query'; token: string } | null,
  n: number
): string {
  if (n <= 1 || !pattern) return firstUrl;
  const u = new URL(firstUrl);
  if (pattern.kind === 'path') {
    u.pathname = `${u.pathname.replace(/\/+$/, '')}/${pattern.token}/${n}/`;
    return u.toString();
  }
  u.searchParams.set(pattern.token, String(n));
  return u.toString();
}

function detectPagination($: cheerio.CheerioAPI, pageUrl: string) {
  const curKey = splitPageUrl(pageUrl).key;
  let maxN = 1;
  let pattern: { kind: 'path' | 'query'; token: string } | null = null;
  $('a[href]').each((_, el) => {
    const href = resolveUrl(pageUrl, $(el).attr('href') || '');
    if (!href || !sameDomain(href, pageUrl)) return;
    const sp = splitPageUrl(href);
    if (sp.n === null || sp.key !== curKey) return;
    if (inChrome($, el, true) && !inPaginationZone($, el)) return;
    if (sp.n > maxN) maxN = sp.n;
    if (!pattern && sp.pattern) pattern = sp.pattern;
  });
  return { maxN, pattern };
}

function findNextPage($: cheerio.CheerioAPI, currentUrl: string): string | null {
  const cur = normalizeUrl(currentUrl);
  const linkNext = $('link[rel="next"]').attr('href');
  if (linkNext) {
    const href = resolveUrl(currentUrl, linkNext);
    if (href && href !== cur && sameDomain(href, currentUrl)) return href;
  }
  const ranked: Array<{ score: number; href: string }> = [];
  $('a[href]').each((_, el) => {
    const href = resolveUrl(currentUrl, $(el).attr('href') || '');
    if (!href || href === cur || !sameDomain(href, currentUrl)) return;
    const relText = ($(el).attr('rel') || '').toLowerCase();
    const isRelNext = relText.split(/\s+/).includes('next');
    const inZone = inPaginationZone($, el);
    if (!isRelNext && !inZone) return;
    const text = cleanText($(el).text()).toLowerCase();
    const combined = `${text} ${relText} ${$(el).attr('aria-label') || ''} ${$(el).attr('class') || ''}`.toLowerCase();
    if (isRelNext) ranked.push({ score: 12, href });
    else if (/\b(next|older posts|older entries|load more)\b/.test(combined)) ranked.push({ score: 10, href });
    else if (['›', '»', '→'].includes(text)) ranked.push({ score: 8, href });
  });
  ranked.sort((a, b) => b.score - a.score);
  return ranked[0]?.href || null;
}

export async function detectTotalPages(
  categoryUrl: string,
  delaySec = 0.3
): Promise<{ info?: PaginationInfo; error?: string }> {
  const start = ensureUrl(categoryUrl);
  if (!start) return { error: 'Invalid URL' };
  let firstUrl = pageOneUrl(start);
  const fetched = await fetchHtml(firstUrl, { delayMs: delaySec * 1000 });
  if ('error' in fetched) return { error: fetched.error };

  const realNorm = normalizeUrl(fetched.finalUrl) || firstUrl;
  if (splitPageUrl(realNorm).n === null) firstUrl = realNorm;

  const $ = cheerio.load(fetched.html);
  const { maxN, pattern } = detectPagination($, firstUrl);
  const loadMore =
    $('[class*="load-more"], [class*="infinite"], [class*="ajax-pag"]').length > 0 ||
    /\bload more\b/i.test($('button, a').text());

  const info: PaginationInfo = {
    firstUrl,
    pattern,
    total: Math.max(1, maxN),
    mode: pattern ? 'pattern' : 'single',
    chain: null,
    exact: true,
    loadMore,
  };

  if (pattern) {
    let total = Math.max(1, maxN);
    let tries = 0;
    while (tries < 6 && total < 500) {
      tries += 1;
      const url = makePageUrl(firstUrl, pattern, total);
      const nextRes = await fetchHtml(url, { delayMs: Math.min(delaySec, 0.3) * 1000 });
      if ('error' in nextRes) break;
      const $next = cheerio.load(nextRes.html);
      const m = detectPagination($next, normalizeUrl(nextRes.finalUrl) || url).maxN;
      if (m > total) {
        total = m;
        continue;
      }
      break;
    }
    info.total = total;
    return { info };
  }

  let nxt = findNextPage($, firstUrl);
  if (nxt) {
    const chain = [firstUrl];
    const seen = new Set([firstUrl]);
    let exact = true;
    while (nxt && !seen.has(nxt)) {
      if (chain.length >= 15) {
        exact = false;
        break;
      }
      const nextRes = await fetchHtml(nxt, { delayMs: Math.min(delaySec, 0.3) * 1000 });
      if ('error' in nextRes) break;
      const realNext = normalizeUrl(nextRes.finalUrl) || nxt;
      seen.add(nxt);
      chain.push(realNext);
      nxt = findNextPage(cheerio.load(nextRes.html), realNext);
    }
    info.mode = 'chain';
    info.chain = chain;
    info.total = chain.length;
    info.exact = exact;
  }

  return { info };
}

function getPageUrlFromInfo(info: PaginationInfo, n: number): string {
  if (info.pattern) return makePageUrl(info.firstUrl, info.pattern, n);
  if (info.chain && n >= 1 && n <= info.chain.length) return info.chain[n - 1];
  return info.firstUrl;
}

const QUERY_REJECT_KEYS = new Set([
  'paged', 'page', 'pg', 's', 'cat', 'tag', 'author', 'orderby', 'order', 'filter', 'sort',
]);

function isArticleUrl(url: string, categoryUrl: string): boolean {
  if (!url || isAsset(url) || !sameDomain(url, categoryUrl)) return false;
  try {
    const p = new URL(url);
    const path = p.pathname.toLowerCase().replace(/^\/+|\/+$/g, '');
    if (!path) return Boolean(p.searchParams.get('p') || p.searchParams.get('post'));
    for (const k of p.searchParams.keys()) {
      if (QUERY_REJECT_KEYS.has(k.toLowerCase())) return false;
    }
    const catPath = new URL(categoryUrl).pathname
      .toLowerCase()
      .replace(/^\/+|\/+$/g, '')
      .replace(/(^|\/)(page|pages)\/\d+$/, '');
    if (path === catPath || (catPath && catPath.startsWith(`${path}/`))) return false;
    const checkPath = catPath && path.startsWith(`${catPath}/`) ? path.slice(catPath.length + 1) : path;
    if (checkPath.split('/').some((seg) => SKIP_SEGMENTS.has(seg))) return false;
    return true;
  } catch {
    return false;
  }
}

function looksLikePostUrl(url: string): boolean {
  try {
    const path = new URL(url).pathname.toLowerCase().replace(/^\/+|\/+$/g, '');
    const last = path.split('/').pop() || '';
    return /\/\d{4}\/\d{1,2}\//.test(`/${path}/`) || (last.match(/-/g) || []).length >= 2 || /\.(html|htm)$/.test(last);
  } catch {
    return false;
  }
}

function extractListingArticles($: cheerio.CheerioAPI, pageUrl: string, categoryUrl: string) {
  const menuUrls = new Set<string>();
  $('a[href]').each((_, el) => {
    if (inMenu($, el)) {
      const u = resolveUrl(pageUrl, $(el).attr('href') || '');
      if (u) menuUrls.add(u);
    }
  });

  const main = $('main, [role="main"], #content, #primary, #main').first();
  const roots = main.length > 0 ? [main, $('body')] : [$('body')];

  for (const strict of [true, false]) {
    for (const root of roots) {
      const results: Array<{ articleUrl: string; title: string }> = [];
      const seen = new Set<string>();

      const addLink = (el: Element, requirePostLike = false) => {
        const href = resolveUrl(pageUrl, $(el).attr('href') || '');
        if (!href || seen.has(href) || menuUrls.has(href) || !isArticleUrl(href, categoryUrl)) return;
        if (requirePostLike && !looksLikePostUrl(href)) return;
        if (inChrome($, el, strict)) return;
        seen.add(href);
        let title = cleanText($(el).text()) || cleanText($(el).attr('title')) || cleanText($(el).find('img').attr('alt'));
        if (!title) {
          const slug = new URL(href).pathname.replace(/^\/+|\/+$/g, '').split('/').pop() || href;
          title = slug.replace(/[-_]/g, ' ');
        }
        results.push({ articleUrl: href, title });
      };

      root.find('article').each((_, card) => {
        if (inChrome($, card, strict)) return;
        let chosen = $(card).find('h1 a[href], h2 a[href], h3 a[href], h4 a[href], .entry-title a[href], .post-title a[href], a[rel~="bookmark"]').first();
        if (!chosen.length) {
          $(card).find('a[href]').each((__, a) => {
            if (!chosen.length && cleanText($(a).text()).length >= 20) chosen = $(a);
          });
        }
        if (!chosen.length) chosen = $(card).find('a[href]').first();
        if (chosen.length) addLink(chosen[0] as Element);
      });

      if (!results.length) {
        root.find('h1 a[href], h2 a[href], h3 a[href], h4 a[href]').each((_, a) => addLink(a as Element));
      }
      if (!results.length) {
        root.find('a[href]').each((_, a) => {
          if (cleanText($(a).text()).length >= 20) addLink(a as Element, true);
        });
      }
      if (results.length) return results;
    }
  }
  return [];
}

export async function collectArticlesFromPages(
  info: PaginationInfo,
  pageFrom: number,
  pageTo: number,
  delaySec = 0.3
) {
  const rows: Array<{ page: number; title: string; articleUrl: string }> = [];
  const errors: string[] = [];
  const seen = new Set<string>();
  const counts = new Map<string, number>();
  let scanned = 0;

  for (let n = pageFrom; n <= pageTo; n += 1) {
    const url = getPageUrlFromInfo(info, n);
    const res = await fetchHtml(url, { delayMs: delaySec * 1000 });
    if ('error' in res) {
      errors.push(`Page ${n} (${url}): ${res.error}`);
      if (res.status === 404) break;
      continue;
    }
    const realUrl = normalizeUrl(res.finalUrl) || url;
    if (n > 1 && info.pattern) {
      const landed = splitPageUrl(realUrl).n || 1;
      if (landed !== n) {
        errors.push(`Page ${n} redirected to page ${landed}; stopped.`);
        break;
      }
    }
    scanned += 1;
    const found = extractListingArticles(cheerio.load(res.html), realUrl, info.firstUrl);
    for (const item of found) {
      counts.set(item.articleUrl, (counts.get(item.articleUrl) || 0) + 1);
      if (seen.has(item.articleUrl)) continue;
      seen.add(item.articleUrl);
      rows.push({ page: n, title: item.title, articleUrl: item.articleUrl });
    }
  }

  let finalRows = rows;
  if (scanned >= 3) {
    const threshold = Math.max(3, Math.round(scanned * 0.7));
    finalRows = rows.filter((r) => (counts.get(r.articleUrl) || 0) < threshold);
  }
  return { rows: finalRows, errors, scanned };
}

// =====================================================================
// 2. BACKLINK EXTRACTION FROM ARTICLE BODIES
// =====================================================================
const BODY_SELECTORS = [
  "[itemprop='articleBody']", '.wp-block-post-content', '.entry-content', '.post-content',
  '.td-post-content', '.article-content', '.article-body', '.post-body',
  '.single-post-content', '.elementor-widget-theme-post-content', '.blog-content',
  '.story-body', '.content__body', '.post__content', '.post-entry', '.blog-post-content',
  '.single-content', '.prose', '.rich-text', '.markdown-body', '.entry',
];

function findArticleBody($: cheerio.CheerioAPI) {
  for (const selector of BODY_SELECTORS) {
    let best: cheerio.Cheerio<Element> | null = null;
    let bestLen = 0;
    $(selector).each((_, node) => {
      if (inChrome($, node as Element, true)) return;
      const len = cleanText($(node).text()).length;
      if (len > bestLen) {
        best = $(node as Element);
        bestLen = len;
      }
    });
    if (best && bestLen >= 200) return best;
  }
  let bestScore = 0;
  let bestNode: cheerio.Cheerio<Element> | null = null;
  $('article, main, div, section').each((_, node) => {
    if (inChrome($, node as Element, true)) return;
    let score = 0;
    $(node).children('p').each((__, p) => {
      score += cleanText($(p).text()).length;
    });
    if (score > bestScore) {
      bestScore = score;
      bestNode = $(node as Element);
    }
  });
  if (bestNode && bestScore >= 300) return bestNode;
  const fallback = $('article, main, body').first() as cheerio.Cheerio<Element>;
  return fallback;
}

function cleanBodyContainer($: cheerio.CheerioAPI, content: cheerio.Cheerio<Element>) {
  content.find('script, style, noscript, svg, iframe, nav, aside, footer, header, button, template').remove();
  content.find('form').each((_, f) => {
    if ($(f).find('input, textarea, select').length > 0) $(f).remove();
  });
  content.find('*').each((_, node) => {
    if (node !== content[0] && hasChromeTokens($, node as Element, true)) {
      $(node).remove();
    }
  });
}

function isShareOrUiLink(href: string, anchor: string): boolean {
  const h = (href || '').toLowerCase();
  const a = (anchor || '').toLowerCase();
  if (SHARE_URL_PATTERNS.some((p) => h.includes(p))) return true;
  return SHARE_TEXT_MARKERS.some((m) => a.includes(m));
}

export async function extractBacklinksFromArticle(articleUrl: string, delaySec = 0.25) {
  const res = await fetchHtml(articleUrl, { delayMs: delaySec * 1000 });
  if ('error' in res) return { links: [] as BacklinkRecord[], error: res.error };

  const $ = cheerio.load(res.html);
  const baseUrl = normalizeUrl(res.finalUrl) || articleUrl;
  const articleRoot = getRootDomain(baseUrl) || getRootDomain(articleUrl);
  const title = cleanText($('h1').first().text()) || cleanText($('title').first().text());
  const content = findArticleBody($);
  cleanBodyContainer($, content);

  const records = new Map<string, BacklinkRecord>();
  content.find('a[href]').each((_, el) => {
    const href = ($(el).attr('href') || '').trim();
    if (!href || /^(#|mailto:|tel:|javascript:|data:)/i.test(href)) return;
    let anchor = cleanText($(el).text());
    if (!anchor) {
      const alt = cleanText($(el).find('img').attr('alt'));
      anchor = alt ? `[Image] ${alt}` : '[No Text]';
    }
    if (isShareOrUiLink(href, anchor)) return;
    const fullUrl = resolveUrl(baseUrl, href);
    if (!fullUrl || isAsset(fullUrl)) return;
    const root = getRootDomain(fullUrl);
    if (!root || root === articleRoot) return;
    const host = getHost(fullUrl);
    if ([...SOCIAL_DOMAINS].some((s) => host === s || host.endsWith(`.${s}`))) return;

    const relTokens = ($(el).attr('rel') || '').toLowerCase().split(/\s+/);
    const linkType: 'DoFollow' | 'NoFollow' = relTokens.some((t) =>
      ['nofollow', 'sponsored', 'ugc'].includes(t)
    )
      ? 'NoFollow'
      : 'DoFollow';
    const holder = $(el).closest('p, li, td, blockquote, h2, h3, h4');
    const context = holder.length ? cleanText(holder.text()).slice(0, 180) : '';
    const key = `${fullUrl}||${anchor}||${linkType}`;
    records.set(key, {
      backlinkUrl: fullUrl,
      anchorText: anchor,
      sourceArticleUrl: articleUrl,
      type: linkType,
      targetDomain: host,
      rootDomain: root,
      articleTitle: title,
      context,
    });
  });

  return { links: Array.from(records.values()), error: null };
}

export async function extractBacklinksBatch(urls: string[], delaySec = 0.25, workers = 5) {
  const allLinks: BacklinkRecord[] = [];
  const errors: Array<{ url: string; error: string }> = [];
  await runPool(urls, workers, async (url) => {
    const out = await extractBacklinksFromArticle(url, delaySec);
    allLinks.push(...out.links);
    if (out.error) errors.push({ url, error: out.error });
  });
  return { links: allLinks, errors };
}

// =====================================================================
// 3. LIVE BACKLINK VERIFICATION ENGINE
// =====================================================================
export async function verifySingleBacklink(url: string) {
  const started = Date.now();
  const checkedAt = new Date().toISOString().slice(0, 19).replace('T', ' ');
  let current = normalizeUrl(url);
  const res = {
    backlinkStatus: 'Unknown',
    httpStatusCode: '' as number | string,
    finalUrl: '',
    lastChecked: checkedAt,
    responseTimeMs: 0,
    verificationNote: '',
  };
  if (!current) {
    res.verificationNote = 'Invalid URL';
    return res;
  }

  let method: 'HEAD' | 'GET' = 'HEAD';
  let redirects = 0;

  while (true) {
    try {
      await validatePublicUrl(current);
    } catch (err) {
      res.backlinkStatus = 'Blocked';
      res.verificationNote = err instanceof Error ? err.message : 'Restricted URL';
      break;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    try {
      const resp = await fetch(current, {
        method,
        redirect: 'manual',
        signal: controller.signal,
        headers: { 'User-Agent': USER_AGENT },
      });
      clearTimeout(timer);
      const code = resp.status;
      res.httpStatusCode = code;
      const loc = resp.headers.get('location');

      if ([301, 302, 303, 307, 308].includes(code) && loc) {
        if (redirects >= 5) {
          res.backlinkStatus = 'Redirect Limit';
          res.verificationNote = 'More than 5 redirects';
          break;
        }
        const nextUrl = resolveUrl(current, loc);
        if (!nextUrl) {
          res.backlinkStatus = 'Unknown';
          res.verificationNote = 'Invalid redirect destination';
          break;
        }
        current = nextUrl;
        redirects += 1;
        res.backlinkStatus = 'Redirect';
        continue;
      }

      if (method === 'HEAD' && [400, 403, 405, 501].includes(code)) {
        if (code === 405 || code === 501) {
          method = 'GET';
          continue;
        }
        res.backlinkStatus = code === 403 ? 'Blocked / Uncertain' : 'Uncertain';
        res.verificationNote = `HTTP ${code}; server restricts automated checks`;
        break;
      }

      if (code >= 200 && code < 300) {
        res.backlinkStatus = redirects > 0 ? 'Redirect' : 'Live';
        if (redirects > 0) res.verificationNote = `Resolved after ${redirects} redirect(s)`;
      } else if (code === 429) {
        res.backlinkStatus = 'Blocked / Uncertain';
        res.verificationNote = 'HTTP 429 rate limited';
      } else if (code >= 400 && code < 500) {
        res.backlinkStatus = 'Broken';
        res.verificationNote = `HTTP ${code}`;
      } else if (code >= 500) {
        res.backlinkStatus = 'Server Error / Uncertain';
        res.verificationNote = `HTTP ${code}`;
      } else {
        res.backlinkStatus = 'Unknown';
        res.verificationNote = `Unexpected HTTP ${code}`;
      }
      break;
    } catch (err) {
      clearTimeout(timer);
      if (method === 'HEAD') {
        method = 'GET';
        continue;
      }
      res.backlinkStatus = 'Unknown';
      res.verificationNote = err instanceof Error ? err.message.slice(0, 140) : 'Request failed';
      break;
    }
  }

  res.finalUrl = current;
  res.responseTimeMs = Date.now() - started;
  return res;
}

export async function verifyBacklinksBatch(rows: BacklinkRecord[], workers = 6) {
  const uniqueUrls = Array.from(new Set(rows.map((r) => r.backlinkUrl).filter(Boolean)));
  const map = new Map<string, Awaited<ReturnType<typeof verifySingleBacklink>>>();
  await runPool(uniqueUrls, workers, async (u) => {
    map.set(u, await verifySingleBacklink(u));
  });
  return rows.map((r) => {
    const v = map.get(r.backlinkUrl);
    return v ? { ...r, ...v } : r;
  });
}

// =====================================================================
// 4. UNIQUE DOMAIN FINDER
// =====================================================================
export function groupUrlsByRootDomain(
  items: Array<string | { backlinkUrl: string; anchorText?: string; sourceArticleUrl?: string; type?: string }>
) {
  const normalized: Array<{
    originalUrl: string;
    host: string;
    rootDomain: string;
    anchorText: string;
    sourceArticleUrl: string;
    type: string;
  }> = [];

  for (const item of items) {
    const raw = typeof item === 'string' ? item : item.backlinkUrl;
    const norm = ensureUrl(raw);
    if (!norm) continue;
    const host = getHost(norm);
    const rootDomain = getRootDomain(norm);
    if (!rootDomain) continue;
    normalized.push({
      originalUrl: norm,
      host,
      rootDomain,
      anchorText: typeof item === 'string' ? '' : item.anchorText || '',
      sourceArticleUrl: typeof item === 'string' ? '' : item.sourceArticleUrl || '',
      type: typeof item === 'string' ? '' : item.type || '',
    });
  }

  const map = new Map<string, typeof normalized>();
  for (const e of normalized) {
    const arr = map.get(e.rootDomain) || [];
    arr.push(e);
    map.set(e.rootDomain, arr);
  }

  const uniqueRows: UniqueDomainRow[] = [];
  const allGroupedRows: GroupedUrlRow[] = [];
  let duplicateDomainUrls = 0;

  for (const [rd, entries] of map.entries()) {
    const first = entries[0];
    const hosts = Array.from(new Set(entries.map((e) => e.host).filter(Boolean)));
    const pages = Array.from(new Set(entries.map((e) => e.originalUrl)));
    uniqueRows.push({
      rootDomain: rd,
      representativeUrl: first.originalUrl,
      matchedUrlsCount: entries.length,
      distinctPageUrls: pages.length,
      subdomains: hosts.join(', '),
      allMatchedUrls: pages.join(' | '),
      status: 'Unique (Kept)',
    });

    entries.forEach((entry, idx) => {
      const isFirst = idx === 0;
      if (!isFirst) duplicateDomainUrls += 1;
      allGroupedRows.push({
        rootDomain: rd,
        groupOrder: idx + 1,
        backlinkUrl: entry.originalUrl,
        host: entry.host,
        groupingStatus: isFirst ? 'Primary Kept' : 'Same Root Domain (Grouped)',
        anchorText: entry.anchorText,
        sourceArticleUrl: entry.sourceArticleUrl,
        type: entry.type,
      });
    });
  }

  return {
    uniqueRows,
    allGroupedRows,
    summary: {
      totalUrls: normalized.length,
      uniqueDomains: uniqueRows.length,
      duplicateDomainUrls,
    },
  };
}

// =====================================================================
// 5. KEYWORD RESEARCH ENGINE
// =====================================================================
export function classifyKeywordIntent(kw: string): string {
  const low = (kw || '').toLowerCase();
  if (/(buy|price|pricing|cheap|discount|coupon|deal|order|hire|service|agency)/.test(low)) {
    return 'Transactional';
  }
  if (/(best|top|vs|versus|review|reviews|comparison|compare|alternative|alternatives)/.test(low)) {
    return 'Commercial';
  }
  if (/(login|sign in|dashboard|official|website|portal)/.test(low)) {
    return 'Navigational';
  }
  return 'Informational';
}

export async function generateSeedKeywords(seed: string, maxIdeas = 35): Promise<KeywordRow[]> {
  const seedClean = cleanText(seed).toLowerCase();
  if (!seedClean) return [];
  const queries = Array.from(
    new Set([
      seedClean,
      `how to ${seedClean}`,
      `best ${seedClean}`,
      `what is ${seedClean}`,
      `${seedClean} for seo`,
      `${seedClean} tools`,
      `${seedClean} guide`,
      `${seedClean} checklist`,
    ])
  );
  const seen = new Set([seedClean]);
  const ideas: Array<{ idea: string; trig: string }> = [];

  for (const q of queries) {
    try {
      const url = `https://suggestqueries.google.com/complete/search?client=firefox&q=${encodeURIComponent(q)}`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 7000);
      const resp = await fetch(url, { signal: controller.signal, headers: { 'User-Agent': USER_AGENT } });
      clearTimeout(timer);
      if (!resp.ok) continue;
      const data = (await resp.json()) as unknown[];
      const suggestions = Array.isArray(data?.[1]) ? (data[1] as string[]) : [];
      for (const s of suggestions) {
        const clean = cleanText(s).toLowerCase();
        if (clean && !seen.has(clean) && clean.length <= 90) {
          seen.add(clean);
          ideas.push({ idea: clean, trig: q });
        }
      }
    } catch {
      continue;
    }
  }

  const rows: KeywordRow[] = [
    {
      keyword: seedClean,
      type: 'Seed Keyword',
      words: seedClean.split(/\s+/).length,
      intent: classifyKeywordIntent(seedClean),
      triggerQuery: seedClean,
      opportunityScore: 90,
    },
  ];
  ideas.slice(0, Math.max(0, maxIdeas - 1)).forEach(({ idea, trig }, idx) => {
    const wc = idea.split(/\s+/).length;
    rows.push({
      keyword: idea,
      type: wc >= 3 ? 'Long-Tail (3+ words)' : 'Short / Mid-Tail',
      words: wc,
      intent: classifyKeywordIntent(idea),
      triggerQuery: trig,
      opportunityScore: Number(Math.max(25, Math.min(95, 82 - (idx + 2) * 0.8 + (wc >= 3 ? 5 : 0))).toFixed(1)),
    });
  });
  return rows;
}

export async function extractOnpageKeywords(url: string, topN = 25) {
  const norm = ensureUrl(url);
  if (!norm) return { rows: [] as KeywordRow[], error: 'Invalid URL' };
  const res = await fetchHtml(norm);
  if ('error' in res) return { rows: [] as KeywordRow[], error: res.error };

  const $ = cheerio.load(res.html);
  const title = cleanText($('title').first().text());
  const h1Text = $('h1').map((_, el) => cleanText($(el).text())).get().join(' | ').toLowerCase();
  const body = findArticleBody($);
  cleanBodyContainer($, body);
  const bodyText = cleanText(body.text());
  const tokens = (bodyText.match(/[a-zA-Z]{2,}/g) || [])
    .map((w) => w.toLowerCase())
    .filter((w) => !STOP_WORDS.has(w) && w.length > 2);

  const totalWords = Math.max(1, tokens.length);
  const uni = new Map<string, number>();
  const bi = new Map<string, number>();
  const tri = new Map<string, number>();

  for (let i = 0; i < tokens.length; i += 1) {
    uni.set(tokens[i], (uni.get(tokens[i]) || 0) + 1);
    if (i + 1 < tokens.length) {
      const bg = `${tokens[i]} ${tokens[i + 1]}`;
      bi.set(bg, (bi.get(bg) || 0) + 1);
    }
    if (i + 2 < tokens.length) {
      const tg = `${tokens[i]} ${tokens[i + 1]} ${tokens[i + 2]}`;
      tri.set(tg, (tri.get(tg) || 0) + 1);
    }
  }

  const scored: Array<{ kw: string; type: string; count: number; score: number }> = [];
  for (const [k, c] of uni.entries()) if (c >= 2) scored.push({ kw: k, type: '1-Word', count: c, score: c });
  for (const [k, c] of bi.entries()) if (c >= 2) scored.push({ kw: k, type: '2-Word (Long-Tail)', count: c, score: c * 1.6 });
  for (const [k, c] of tri.entries()) if (c >= 2) scored.push({ kw: k, type: '3-Word (Long-Tail)', count: c, score: c * 2.2 });

  scored.sort((a, b) => b.score - a.score);
  const titleLow = title.toLowerCase();

  const rows: KeywordRow[] = scored.slice(0, topN).map((s) => ({
    keyword: s.kw,
    type: s.type,
    count: s.count,
    densityPct: Number(((s.count / totalWords) * 100).toFixed(2)),
    inTitle: titleLow.includes(s.kw) ? 'Yes' : 'No',
    inH1: h1Text.includes(s.kw) ? 'Yes' : 'No',
    intent: classifyKeywordIntent(s.kw),
    opportunityScore: Number(Math.min(100, s.score * 6.5).toFixed(1)),
    sourceUrl: norm,
  }));

  return { rows, error: null, meta: { url: norm, title, wordCount: (bodyText.match(/\b\w+\b/g) || []).length } };
}

// =====================================================================
// 6. COMPETITOR SEO AUDIT & BACKLINK GAP
// =====================================================================
export async function auditSingleSiteSeo(url: string, siteRole: string): Promise<CompetitorAuditRow> {
  const norm = ensureUrl(url);
  const row: CompetitorAuditRow = {
    siteRole,
    url: norm || url,
    rootDomain: norm ? getRootDomain(norm) : '',
    httpStatus: 'Error',
    loadTimeMs: 0,
    title: '',
    titleLength: 0,
    metaDescription: 'Missing',
    h1Count: 0,
    h2Count: 0,
    wordCount: 0,
    internalLinks: 0,
    externalLinks: 0,
    schemaJsonLd: 'No',
    canonicalTag: 'No',
    robotsTxt: 'No',
    sitemapXml: 'No',
    topKeywords: '',
    seoHealthScore: 0,
    error: '',
  };
  if (!norm) {
    row.error = 'Invalid URL';
    return row;
  }

  const start = Date.now();
  const res = await fetchHtml(norm);
  row.loadTimeMs = Date.now() - start;
  if ('error' in res) {
    row.error = res.error;
    return row;
  }

  row.httpStatus = String(res.status);
  const $ = cheerio.load(res.html);
  const title = cleanText($('title').first().text());
  row.title = title.slice(0, 120);
  row.titleLength = title.length;
  const desc = cleanText($('meta[name="description"]').attr('content'));
  row.metaDescription = desc ? `Present (${desc.length} chars)` : 'Missing';
  row.h1Count = $('h1').length;
  row.h2Count = $('h2').length;
  row.canonicalTag = $('link[rel="canonical"]').attr('href') ? 'Yes' : 'No';
  const schemaCount = $('script[type*="ld+json"]').length;
  row.schemaJsonLd = schemaCount ? `Yes (${schemaCount})` : 'No';

  let intLinks = 0;
  let extLinks = 0;
  $('a[href]').each((_, a) => {
    const full = resolveUrl(norm, $(a).attr('href') || '');
    if (!full || isAsset(full)) return;
    if (sameDomain(full, norm)) intLinks += 1;
    else extLinks += 1;
  });
  row.internalLinks = intLinks;
  row.externalLinks = extLinks;

  const body = findArticleBody($);
  cleanBodyContainer($, body);
  const bodyText = cleanText(body.text());
  row.wordCount = (bodyText.match(/\b\w+\b/g) || []).length;
  const counts = new Map<string, number>();
  for (const w of bodyText.match(/[a-zA-Z]{3,}/g) || []) {
    const lw = w.toLowerCase();
    if (!STOP_WORDS.has(lw)) counts.set(lw, (counts.get(lw) || 0) + 1);
  }
  row.topKeywords = Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([w]) => w)
    .join(', ');

  const origin = new URL(norm).origin;
  const [robRes, mapRes] = await Promise.all([
    fetchHtml(`${origin}/robots.txt`, { timeoutMs: 4500 }),
    fetchHtml(`${origin}/sitemap.xml`, { timeoutMs: 4500 }),
  ]);
  if (!('error' in robRes) && robRes.html.trim().length > 10) row.robotsTxt = 'Yes';
  if (!('error' in mapRes) && /urlset|sitemapindex/i.test(mapRes.html)) row.sitemapXml = 'Yes';

  let score = 0;
  if (res.status >= 200 && res.status < 300) score += 15;
  if (title.length >= 20 && title.length <= 65) score += 15;
  else if (title) score += 8;
  if (desc.length >= 70 && desc.length <= 165) score += 15;
  else if (desc) score += 8;
  if (row.h1Count === 1) score += 10;
  else if (row.h1Count > 1) score += 5;
  if (row.wordCount >= 800) score += 15;
  else if (row.wordCount >= 300) score += 8;
  if (row.canonicalTag === 'Yes') score += 10;
  if (schemaCount > 0) score += 10;
  if (row.robotsTxt === 'Yes') score += 5;
  if (row.sitemapXml === 'Yes') score += 5;
  row.seoHealthScore = Math.min(100, score);

  return row;
}

export function analyzeCompetitorBacklinkGap(
  yourDomain: string,
  competitorDomains: string[],
  backlinks: BacklinkRecord[]
) {
  const yourRoot = getRootDomain(yourDomain);
  const compRoots = competitorDomains.map(getRootDomain).filter(Boolean);
  const yourRefs = new Set<string>();
  const compRefMap = new Map<
    string,
    Array<{ competitor: string; sourceUrl: string; anchor: string; type: string }>
  >();

  for (const bl of backlinks) {
    const sr = getRootDomain(bl.sourceArticleUrl);
    const tr = getRootDomain(bl.rootDomain || bl.backlinkUrl);
    if (!sr || !tr) continue;
    if (tr === yourRoot) yourRefs.add(sr);
    if (compRoots.includes(tr)) {
      const arr = compRefMap.get(sr) || [];
      arr.push({ competitor: tr, sourceUrl: bl.sourceArticleUrl, anchor: bl.anchorText, type: bl.type });
      compRefMap.set(sr, arr);
    }
  }

  const gapRows: CompetitorGapRow[] = [];
  let sharedDomains = 0;
  for (const [sr, hits] of compRefMap.entries()) {
    if (yourRefs.has(sr)) {
      sharedDomains += 1;
      continue;
    }
    const comps = Array.from(new Set(hits.map((h) => h.competitor))).sort();
    const dofollow = hits.filter((h) => h.type === 'DoFollow').length;
    gapRows.push({
      referringDomain: sr,
      competitorsLinkedCount: comps.length,
      competitorsLinked: comps.join(', '),
      totalLinksFound: hits.length,
      dofollowLinks: dofollow,
      sampleAnchors: Array.from(new Set(hits.map((h) => h.anchor).filter(Boolean))).slice(0, 5).join(' | '),
      outreachTargetUrls: Array.from(new Set(hits.map((h) => h.sourceUrl))).slice(0, 5).join(' | '),
      gapStatus: 'Missing on Your Site',
    });
  }
  gapRows.sort((a, b) => b.competitorsLinkedCount - a.competitorsLinkedCount || b.dofollowLinks - a.dofollowLinks);

  const anchorRows: CompetitorAnchorRow[] = [];
  for (const tr of [yourRoot, ...compRoots].filter(Boolean)) {
    const sub = backlinks.filter((b) => getRootDomain(b.rootDomain || b.backlinkUrl) === tr);
    if (!sub.length) continue;
    const anchorCount = new Map<string, number>();
    sub.forEach((s) => anchorCount.set(s.anchorText, (anchorCount.get(s.anchorText) || 0) + 1));
    const topAnchors = Array.from(anchorCount.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([a, c]) => `${a} (${c})`)
      .join(' | ');
    const dfPct = ((sub.filter((s) => s.type === 'DoFollow').length / sub.length) * 100).toFixed(1);
    anchorRows.push({
      domain: tr,
      role: tr === yourRoot ? 'Your Site' : 'Competitor',
      totalBacklinks: sub.length,
      uniqueReferringDomains: new Set(sub.map((s) => getRootDomain(s.sourceArticleUrl))).size,
      dofollowPct: `${dfPct}%`,
      topAnchors,
    });
  }

  return {
    gapRows,
    anchorRows,
    summary: { gapDomains: gapRows.length, sharedDomains, totalScannedLinks: backlinks.length },
  };
}

// =====================================================================
// 7. TOXIC BACKLINK AUDIT & DA/PA ENGINE
// =====================================================================
export async function analyzeToxicBacklinksBatch(
  entries: Array<{ url: string; anchor?: string; linkType?: string; title?: string }>,
  targetDomain = ''
): Promise<ToxicAuditRow[]> {
  const domainCounts = new Map<string, number>();
  for (const e of entries) {
    const rd = getRootDomain(e.url);
    if (rd) domainCounts.set(rd, (domainCounts.get(rd) || 0) + 1);
  }
  const targetRoot = targetDomain ? getRootDomain(targetDomain) : '';

  const rows = await runPool(entries, 6, async (entry) => {
    const url = ensureUrl(entry.url) || entry.url;
    const host = getHost(url);
    const rootDom = getRootDomain(url);
    let parsed: URL | null = null;
    try {
      parsed = new URL(url);
    } catch {
      parsed = null;
    }

    const res = await fetchHtml(url, { timeoutMs: 7500 });
    const isLive = !('error' in res);
    let pageTitle = cleanText(entry.title || '');
    let detectedAnchor = cleanText(entry.anchor || '');
    let detectedType = cleanText(entry.linkType || '') || 'Unknown';
    let extLinks = 0;
    let intLinks = 0;
    let hasSchema = false;
    let hasCanonical = false;
    let hasMetaDesc = false;
    let wordCount = 0;

    if (isLive) {
      const $ = cheerio.load(res.html);
      pageTitle = cleanText($('title').first().text()).slice(0, 140) || cleanText($('h1').first().text()).slice(0, 140) || pageTitle;
      hasSchema = $('script[type*="ld+json"]').length > 0;
      hasCanonical = Boolean($('link[rel="canonical"]').attr('href'));
      hasMetaDesc = Boolean($('meta[name="description"]').attr('content'));
      wordCount = (cleanText($('body').text()).match(/\b\w+\b/g) || []).length;

      $('a[href]').each((_, el) => {
        const full = resolveUrl(url, $(el).attr('href') || '');
        if (!full) return;
        if (sameDomain(full, url)) {
          intLinks += 1;
        } else {
          extLinks += 1;
          if (targetRoot && getRootDomain(full) === targetRoot && !detectedAnchor) {
            detectedAnchor = cleanText($(el).text()) || '[no anchor text]';
            const rel = ($(el).attr('rel') || '').toLowerCase();
            detectedType = /nofollow|sponsored|ugc/.test(rel) ? 'NoFollow' : 'DoFollow';
          }
        }
      });
      if (!detectedAnchor) detectedAnchor = '[no anchor text]';
      if (detectedType === 'Unknown') detectedType = extLinks > 60 ? 'NoFollow' : 'DoFollow';
    } else {
      if (!detectedAnchor) detectedAnchor = '[no anchor text]';
      if (detectedType === 'Unknown') detectedType = 'NoFollow';
    }

    let spamScore = 0;
    const reasons: string[] = [];
    const combined = `${url} ${pageTitle} ${detectedAnchor}`.toLowerCase();

    if (SPAM_QUERY_RE.test(url)) {
      spamScore += 55;
      reasons.push('Search-query scraper/spam URL pattern');
    }
    const basePart = rootDom.split('.')[0] || '';
    const digitRatio = (basePart.match(/\d/g) || []).length / Math.max(1, basePart.length);
    if (/^\d+$/.test(basePart) || digitRatio >= 0.6) {
      spamScore += 45;
      reasons.push('Numeric/auto-generated spam domain');
    } else if ((rootDom.match(/\d/g) || []).length >= 4) {
      spamScore += 20;
      reasons.push('Heavy digits in domain');
    }
    if (TOXIC_SUSPICIOUS_TLDS.some((tld) => rootDom.endsWith(tld))) {
      spamScore += 25;
      reasons.push('High-risk TLD');
    }
    const spamHits = TOXIC_SPAM_KEYWORDS.filter((kw) => combined.includes(kw));
    if (spamHits.length) {
      spamScore += 35;
      reasons.push(`Spam terms (${spamHits.slice(0, 3).join(', ')})`);
    }
    if (detectedAnchor === '[no anchor text]') {
      spamScore += 12;
      reasons.push('No anchor text');
    }
    if (isLive) {
      if (extLinks > 100 && extLinks > intLinks * 2) {
        spamScore += 25;
        reasons.push(`Link farm ratio (${extLinks} ext links)`);
      }
      if (wordCount < 120) {
        spamScore += 15;
        reasons.push('Thin/empty page content');
      }
      if (!hasMetaDesc && !hasSchema && !hasCanonical) {
        spamScore += 10;
        reasons.push('Missing basic SEO tags');
      }
    } else {
      spamScore += 20;
      reasons.push('Dead / unreachable link');
    }
    if ((domainCounts.get(rootDom) || 0) >= 4) {
      spamScore += 15;
      reasons.push(`Sitewide flood (${domainCounts.get(rootDom)} links)`);
    }
    if ((rootDom.match(/-/g) || []).length >= 3) {
      spamScore += 15;
      reasons.push('Excessive hyphens');
    }
    if (host.split('.').length >= 4) {
      spamScore += 12;
      reasons.push('Deep subdomain');
    }
    if (parsed?.protocol === 'http:') {
      spamScore += 8;
      reasons.push('Insecure HTTP');
    }

    spamScore = Math.min(100, Math.max(1, spamScore));

    let da = 12;
    let pa = 10;
    if (AUTHORITY_DOMAINS.has(rootDom)) {
      da = 88;
      pa = 68;
    } else {
      if (parsed?.protocol === 'https:') da += 6;
      if (/\.(com|org|net|edu|gov|co\.uk|io)$/.test(rootDom)) da += 8;
      if (hasSchema) da += 7;
      if (hasCanonical) da += 5;
      if (hasMetaDesc) da += 4;
      if (intLinks >= 25) da += 8;
      else if (intLinks >= 10) da += 4;
      da = Math.max(1, Math.min(95, da - Math.floor(spamScore * 0.28)));
      pa = Math.max(1, da - 3);
      if (wordCount >= 1000) pa += 6;
      else if (wordCount >= 400) pa += 3;
      if (parsed?.pathname === '/' || parsed?.pathname === '') pa += 4;
      if (parsed?.search) pa -= 4;
      pa = Math.max(1, Math.min(95, pa));
    }

    const riskStatus =
      spamScore >= 60 ? 'High Risk (Toxic)' : spamScore >= 30 ? 'Medium Risk (Review)' : 'Safe';

    return {
      url,
      title: pageTitle || '(No Title)',
      anchorText: detectedAnchor,
      spamScore: `${spamScore}%`,
      spamScoreNum: spamScore,
      da,
      pa,
      linkType: detectedType,
      rootDomain: rootDom,
      liveStatus: isLive ? 'Live' : `Unreachable (${res.error})`,
      riskStatus,
      flags: reasons.length ? reasons.join(', ') : 'Clean profile',
    };
  });

  return rows.sort((a, b) => b.spamScoreNum - a.spamScoreNum);
}

export function buildDisavowText(rows: ToxicAuditRow[], threshold = 60): string {
  const domains = Array.from(
    new Set(rows.filter((r) => r.spamScoreNum >= threshold && r.rootDomain).map((r) => r.rootDomain))
  ).sort();
  if (!domains.length) return '# No toxic domains flagged at this threshold.';
  return [
    '# Google Disavow File generated by SEO Smart Crawler V23.1',
    `# Date: ${new Date().toISOString().slice(0, 19).replace('T', ' ')}`,
    `# Threshold Spam Score >= ${threshold}% (${domains.length} domains)`,
    '',
    ...domains.map((d) => `domain:${d}`),
  ].join('\n');
}

// =====================================================================
// 8. CONTENT GAP ANALYSIS
// =====================================================================
function extractTopicTokens($: cheerio.CheerioAPI) {
  const headings: string[] = [];
  const chunks: string[] = [];
  const title = cleanText($('title').first().text());
  if (title) chunks.push(title);
  $('h1, h2, h3').each((_, el) => {
    const t = cleanText($(el).text());
    if (t) {
      headings.push(t);
      chunks.push(t);
    }
  });
  const body = findArticleBody($);
  cleanBodyContainer($, body);
  chunks.push(cleanText(body.text()));
  const text = chunks.join(' ').toLowerCase();
  const words = (text.match(/\b[a-z]{4,}\b/g) || []).filter((w) => !STOP_WORDS.has(w));
  const counts = new Map<string, number>();
  for (const w of words) counts.set(w, (counts.get(w) || 0) + 1);
  const bi = new Map<string, number>();
  for (let i = 0; i < words.length - 1; i += 1) {
    const bg = `${words[i]} ${words[i + 1]}`;
    bi.set(bg, (bi.get(bg) || 0) + 1);
  }
  for (const [k, c] of bi.entries()) if (c >= 2) counts.set(k, c);
  return { counts, headings };
}

export async function runContentGap(yourUrl: string, compUrls: string[]) {
  const yourRes = await fetchHtml(yourUrl);
  if ('error' in yourRes) return { error: `Could not load your URL: ${yourRes.error}` };
  const yourData = extractTopicTokens(cheerio.load(yourRes.html));

  const compTotal = new Map<string, number>();
  const compCoverage = new Map<string, number>();
  const headingsRows: Array<{ competitorUrl: string; heading: string }> = [];
  let validComps = 0;

  for (const cu of compUrls.slice(0, 5)) {
    const cRes = await fetchHtml(cu);
    if ('error' in cRes) continue;
    validComps += 1;
    const cData = extractTopicTokens(cheerio.load(cRes.html));
    for (const [tok, cnt] of cData.counts.entries()) {
      compTotal.set(tok, (compTotal.get(tok) || 0) + cnt);
      compCoverage.set(tok, (compCoverage.get(tok) || 0) + 1);
    }
    cData.headings.slice(0, 20).forEach((h) => headingsRows.push({ competitorUrl: cu, heading: h }));
  }

  if (validComps === 0) return { error: 'Could not fetch any competitor URLs.' };

  const gapRows: ContentGapRow[] = Array.from(compTotal.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 220)
    .filter(([tok, freq]) => (yourData.counts.get(tok) || 0) === 0 && freq >= 2)
    .map(([tok, freq]) => ({
      missingTopic: tok,
      type: tok.includes(' ') ? '2-Word Phrase' : 'Topic Keyword',
      competitorMentions: freq,
      competitorsCovering: `${compCoverage.get(tok) || 1}/${validComps}`,
      yourMentions: 0,
      priority: (compCoverage.get(tok) || 0) > 1 ? 'High Priority Gap' : 'Topic Opportunity',
    }));

  return { gapRows, headingsRows };
}

// =====================================================================
// 9. SERP HISTORY TRACKER & KEYWORD DIFFICULTY
// =====================================================================
async function fetchDdgSerp(keyword: string) {
  const url = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(cleanText(keyword))}`;
  const res = await fetchHtml(url, { timeoutMs: 12000 });
  if ('error' in res) return { items: [] as Array<{ title: string; url: string }>, error: res.error };
  const $ = cheerio.load(res.html);
  const items: Array<{ title: string; url: string }> = [];
  $('.result__body').slice(0, 30).each((_, body) => {
    const aTitle = $(body).find('a.result__a');
    const aUrl = $(body).find('a.result__url');
    const title = cleanText(aTitle.text());
    const rawU = cleanText(aUrl.text()) || aTitle.attr('href') || '';
    if (title || rawU) items.push({ title, url: rawU });
  });
  return { items, error: null };
}

export async function trackSerpPosition(keyword: string, targetDomain: string): Promise<{ entry?: SerpHistoryRow; error?: string }> {
  const targetRoot = getRootDomain(targetDomain);
  if (!targetRoot) return { error: 'Please enter a valid target domain.' };
  const { items, error } = await fetchDdgSerp(keyword);
  if (error) return { error };
  if (!items.length) return { error: 'No organic SERP results returned (rate limit or empty query).' };

  let rank: number | null = null;
  let matchedUrl = 'Not in Top 30';
  let matchedTitle = '';
  for (let i = 0; i < items.length; i += 1) {
    const resRoot = getRootDomain(items[i].url);
    if (resRoot === targetRoot || items[i].url.toLowerCase().includes(targetRoot)) {
      rank = i + 1;
      matchedUrl = items[i].url;
      matchedTitle = items[i].title;
      break;
    }
  }

  return {
    entry: {
      timestamp: new Date().toISOString().slice(0, 16).replace('T', ' '),
      keyword: cleanText(keyword),
      targetDomain: targetRoot,
      position: rank ?? 100,
      rankLabel: rank ? `#${rank}` : 'Not in Top 30',
      matchedUrl,
      serpTitle: matchedTitle.slice(0, 100),
    },
  };
}

export async function scoreKeywordDifficulty(keyword: string): Promise<{ result?: KeywordDifficultyResult; error?: string }> {
  const cleanKw = cleanText(keyword);
  const { items, error } = await fetchDdgSerp(cleanKw);
  if (error) return { error };
  const top10 = items.slice(0, 10);
  if (!top10.length) return { error: 'Could not parse Top 10 SERP competitors.' };

  const kwTokens = (cleanKw.toLowerCase().match(/[a-z0-9]+/g) || []).filter((t) => !STOP_WORDS.has(t));
  let exactMatches = 0;
  let rootHomeCount = 0;
  let highAuthHits = 0;

  const competitors = top10.map((item, idx) => {
    const rootDom = getRootDomain(item.url) || item.url.split('/')[0].toLowerCase();
    const titleLow = item.title.toLowerCase();
    const exact = kwTokens.length > 0 && kwTokens.every((t) => titleLow.includes(t));
    if (exact) exactMatches += 1;
    const stripped = item.url.split('://').pop()?.replace(/^\/+|\/+$/g, '') || '';
    if (!stripped.includes('/')) rootHomeCount += 1;
    const isAuth = AUTHORITY_DOMAINS.has(rootDom);
    if (isAuth) highAuthHits += 1;
    return {
      rank: idx + 1,
      rootDomain: rootDom,
      serpUrl: item.url,
      pageTitle: item.title.slice(0, 85),
      exactKwInTitle: exact ? 'Yes' : 'No',
      authorityDomain: isAuth ? 'Yes' : 'No',
    };
  });

  const shortPenalty = Math.max(0, (4 - Math.max(1, kwTokens.length)) * 7);
  const kdScore = Math.min(100, exactMatches * 5 + highAuthHits * 11 + rootHomeCount * 6 + shortPenalty);
  const verdict =
    kdScore >= 70
      ? 'Very Hard (High Authority & Links Needed)'
      : kdScore >= 40
      ? 'Medium (Strong Content + Targeted Backlinks)'
      : 'Easy (Low Competition / Quick Win)';

  return { result: { keyword: cleanKw, kdScore, verdict, exactMatches, highAuthHits, competitors } };
}

// =====================================================================
// 10. DEEP EMAIL EXTRACTION V21 / V22 ENGINE
// =====================================================================
const BLOCKED_LOCAL = new Set([
  'noreply', 'no-reply', 'donotreply', 'do-not-reply', 'mailer-daemon', 'postmaster', 'bounce',
  'unsubscribe', 'privacy', 'terms', 'tos', 'legal', 'gdpr', 'dmca', 'copyright', 'abuse',
  'security', 'billing', 'invoice', 'invoices', 'cookie', 'cookies', 'password', 'reset',
  'subscribe', 'subscription', 'membership', 'donations', 'donate', 'giving', 'moderation',
  'example', 'test', 'user', 'username', 'your', 'email', 'name',
]);
const BAD_DOMAINS = new Set([
  'example.com', 'example.org', 'example.net', 'domain.com', 'email.com', 'test.com',
  'yourdomain.com', 'yoursite.com', 'sentry.io', 'wixpress.com', 'godaddy.com',
  'cloudflare.com', 'w3.org', 'schema.org', 'localhost', 'mysite.com', 'sampledomain.com',
  'jquery.com', 'bootstrapcdn.com', 'fontawesome.com',
]);
const BAD_TLDS = new Set([
  'png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'css', 'js', 'woff', 'woff2', 'ttf',
  'ico', 'pdf', 'php', 'html', 'htm', 'xml', 'json', 'map',
]);

const KIND_PATTERNS: Array<[string, RegExp]> = [
  ['Contact Us', /contact|get-in-touch|get in touch|reach-us|reach us/i],
  ['Terms of Service', /terms|conditions|\btos\b|legal|impressum|imprint|disclaimer/i],
  ['Privacy Policy', /privacy|gdpr/i],
  ['Advertiser Information', /advertiser information|advertising information|media kit|media-kit/i],
  ['Business Inquiries', /business inquiries|business enquiry|business inquiry|business contact|partnership inquiry/i],
  ['Advertise / Partner', /advertis|write-for-us|write for us|guest post|guest-post|partner|contribute|sponsor/i],
  ['About', /about|who-we-are|who we are|our-story|our story|our-team|\bteam\b|company/i],
  ['Support', /support|help/i],
];

const FALLBACK_PATHS: Record<string, string[]> = {
  'Contact Us': ['/contact-us', '/contact', '/get-in-touch'],
  'Terms of Service': ['/terms-of-service', '/terms', '/legal'],
  'Privacy Policy': ['/privacy-policy', '/privacy'],
  About: ['/about-us', '/about'],
  'Advertise / Partner': ['/advertise', '/write-for-us', '/partners'],
};

const ROLE_MAP: Record<string, string> = {};
const regRole = (cat: string, words: string[]) => words.forEach((w) => (ROLE_MAP[w] = cat));
regRole('Info', ['info', 'information', 'hello', 'hi', 'hey', 'contact', 'contactus', 'enquiry', 'enquiries', 'inquiry', 'inquiries', 'office', 'general', 'reach', 'connect', 'newsroom', 'mail', 'team']);
regRole('Admin', ['admin', 'administrator', 'administration', 'webadmin', 'sysadmin', 'webmaster', 'management', 'manager', 'owner', 'ceo', 'founder', 'director']);
regRole('Sales', ['sales', 'sale', 'business', 'bizdev', 'biz', 'deals', 'pricing', 'orders', 'quotes', 'shop', 'store']);
regRole('Marketing', ['marketing', 'mktg', 'ads', 'advertising', 'advertise', 'partnerships', 'partner', 'partners', 'collab', 'collaborations', 'media', 'press', 'pr', 'brand', 'promo', 'promotions', 'sponsor', 'sponsorship', 'writeforus', 'guestpost', 'guest', 'editorial', 'editor', 'content', 'blog', 'news', 'writers', 'contributors', 'submissions']);
regRole('Support', ['support', 'help', 'helpdesk', 'customercare', 'customerservice', 'care', 'service']);

const CAT_RANK: Record<string, number> = { Info: 0, Admin: 1, Sales: 2, Names: 3, Marketing: 4, Other: 5, Support: 6 };

function decodeCfemail(encoded: string): string {
  try {
    const key = parseInt(encoded.slice(0, 2), 16);
    let out = '';
    for (let i = 2; i < encoded.length; i += 2) {
      out += String.fromCharCode(parseInt(encoded.slice(i, i + 2), 16) ^ key);
    }
    return out;
  } catch {
    return '';
  }
}

function normalizeEmailText(text: string): string {
  return String(text || '')
    .replace(/\\u0040|%40/gi, '@')
    .replace(/\\u002e|%2e/gi, '.')
    .replace(/["']\s*\+\s*["']/g, '')
    .replace(/\s*[[({<]\s*(?:at|@)\s*[\])}>]\s*/gi, '@')
    .replace(/\s*[[({<]\s*(?:dot|\.)\s*[\])}>]\s*/gi, '.')
    .replace(/(?<=[a-z0-9._-])\s+at\s+(?=[a-z0-9-]+(?:\s+dot\s+|\.)[a-z]{2,})/gi, '@')
    .replace(/(?<=[a-z0-9-])\s+dot\s+(?=[a-z]{2,12}\b)/gi, '.')
    .replace(/(?<=[a-z0-9])\s*@\s*(?=[a-z0-9])/gi, '@');
}

function isValidEmail(email: string): boolean {
  if (!email || email.length > 254 || !EMAIL_FORMAT_RE.test(email)) return false;
  const [local, domain] = email.split('@');
  if (local.length < 2 || local.length > 64) return false;
  const base = local.split(/[._+-]/)[0];
  if (BLOCKED_LOCAL.has(local) || BLOCKED_LOCAL.has(base)) return false;
  const tld = domain.split('.').pop() || '';
  if (!/^[a-z]{2,12}$/i.test(tld) || BAD_TLDS.has(tld.toLowerCase())) return false;
  if (BAD_DOMAINS.has(getRootDomain(domain))) return false;
  if (/^[0-9a-f]{20,}$/i.test(local)) return false;
  return true;
}

function extractEmailsFromHtml(html: string) {
  const $ = cheerio.load(html);
  const found = new Map<string, string>();
  const addText = (txt: string, method: string) => {
    const plain = new Set((txt.match(EMAIL_FIND_RE) || []).map((m) => m.replace(/[.,;:()[\]{}<>"']+$/, '').toLowerCase()));
    const norm = normalizeEmailText(txt);
    for (const raw of norm.match(EMAIL_FIND_RE) || []) {
      const em = raw.replace(/[.,;:()[\]{}<>"']+$/, '').toLowerCase();
      if (isValidEmail(em) && !found.has(em)) {
        found.set(em, plain.has(em) ? method : `${method} (obfuscated)`);
      }
    }
  };

  addText($.text(), 'Visible text');
  $('a[href], area[href]').each((_, el) => {
    const href = ($(el).attr('href') || '').trim();
    const low = href.toLowerCase();
    if (low.startsWith('mailto:')) addText(decodeURIComponent(href.slice(7).split('?')[0]), 'mailto link');
    else if (low.includes('/cdn-cgi/l/email-protection') && href.includes('#')) {
      const dec = decodeCfemail(href.split('#')[1]).toLowerCase();
      if (isValidEmail(dec) && !found.has(dec)) found.set(dec, 'Cloudflare encoded');
    } else if (href.includes('@') || low.includes('%40')) {
      addText(href, 'link href');
    }
  });
  $('[data-cfemail]').each((_, el) => {
    const dec = decodeCfemail($(el).attr('data-cfemail') || '').toLowerCase();
    if (isValidEmail(dec) && !found.has(dec)) found.set(dec, 'Cloudflare encoded');
  });
  $('script').each((_, el) => {
    const txt = $(el).text();
    if (txt && /@|\\u0040|%40|\b(at|dot)\b/i.test(txt)) addText(txt, 'Script / JSON-LD');
  });
  addText(html.slice(0, 600_000), 'Raw HTML');

  return { $, found };
}

function classifyEmail(email: string, siteRoot: string) {
  const [local, domain] = email.split('@');
  const domRoot = getRootDomain(domain);
  const token = local.split('+')[0];
  const first = token.split(/[._-]/)[0].replace(/[^a-z]/g, '');
  const joined = token.replace(/[^a-z]/g, '');
  let cat = ROLE_MAP[first] || ROLE_MAP[joined];
  if (!cat && /^[a-z]{2,20}(?:[._-][a-z]{1,20})?\d{0,3}$/.test(token)) cat = 'Names';
  if (!cat) cat = 'Other';
  const group =
    domRoot === siteRoot
      ? 'Same Domain'
      : FREE_MAIL_DOMAINS.has(domRoot)
      ? 'Gmail / Free Mail'
      : 'Other Domain';
  return { cat, group };
}

function detectVendorFromSoup($: cheerio.CheerioAPI) {
  const signals: string[] = [];
  const navText: string[] = [];
  $('a[href]').each((_, a) => {
    const txt = cleanText($(a).text()).toLowerCase();
    const href = ($(a).attr('href') || '').toLowerCase();
    if (txt) navText.push(txt);
    const comb = `${txt} ${href}`;
    for (const p of VENDOR_GUEST_POST_PHRASES) {
      if (comb.includes(p) && !signals.includes(p)) signals.push(p);
    }
  });
  const bodySample = cleanText($('body').text()).slice(0, 15000).toLowerCase();
  for (const p of ['guest post', 'sponsored post', 'write for us', 'link insertion', 'buy backlinks', 'paid post']) {
    if (bodySample.includes(p) && !signals.includes(p)) signals.push(p);
  }
  const navBlob = navText.slice(0, 120).join(' | ');
  const niches = Object.entries(MULTI_NICHE_CLUSTERS)
    .filter(([, kws]) => kws.some((kw) => new RegExp(`\\b${kw}\\b`, 'i').test(navBlob)))
    .map(([name]) => name);
  if (niches.length >= 4) {
    signals.push(`Multi-niche mix (${niches.length} niches: ${niches.slice(0, 5).join(', ')})`);
  }
  return { isVendor: signals.length > 0, reason: signals.slice(0, 4).join('; ') };
}

function pageKind(text: string): string {
  for (const [kind, re] of KIND_PATTERNS) {
    if (re.test(text)) return kind;
  }
  return 'Other';
}

export async function scanSiteForEmails(
  website: string,
  opts: { maxPages?: number; deepScan?: boolean; delaySec?: number } = {}
): Promise<EmailExtractionRow> {
  const { maxPages = 8, deepScan = true, delaySec = 0.5 } = opts;
  const norm = ensureUrl(website) || website;
  const host = getHost(norm);
  const siteRoot = getRootDomain(norm);

  const emailsMap = new Map<string, { page: string; kind: string; method: string }>();
  const pages: string[] = [];
  const pageLog: string[] = [];
  const errors: string[] = [];
  const kinds = new Set<string>();
  const socials = new Set<string>();
  const phones = new Set<string>();
  let title = '';
  let isVendor = false;
  let vendorReason = '';
  let isLive = false;

  let homeRes: { html: string; finalUrl: string; status: number } | { error: string } = { error: 'Not tried' };
  for (const cand of [`https://${host}/`, `https://www.${host}/`, `http://${host}/`]) {
    homeRes = await fetchHtml(cand, { delayMs: delaySec * 1000, timeoutMs: 9000 });
    if (!('error' in homeRes)) break;
  }

  if ('error' in homeRes) {
    errors.push(`Homepage: ${homeRes.error}`);
    pageLog.push(`Homepage | ${norm} | FAILED (${homeRes.error})`);
  } else {
    isLive = true;
    const origin = new URL(homeRes.finalUrl).origin;
    const visited = new Set<string>([normalizeUrl(homeRes.finalUrl) || homeRes.finalUrl]);

    const absorb = (pageUrl: string, html: string, kind: string) => {
      const { $, found } = extractEmailsFromHtml(html);
      let newCnt = 0;
      for (const [em, method] of found.entries()) {
        if (!emailsMap.has(em)) {
          emailsMap.set(em, { page: pageUrl, kind, method });
          newCnt += 1;
        }
      }
      pages.push(`${kind}: ${pageUrl}`);
      kinds.add(kind);
      pageLog.push(`${kind} | ${pageUrl} | ${found.size} email(s) (${newCnt} new) | OK`);
      if (!title) title = cleanText($('title').first().text()).slice(0, 150);
      $('a[href]').each((_, a) => {
        const h = $(a).attr('href') || '';
        if (h.toLowerCase().startsWith('tel:')) phones.add(h.slice(4).trim());
        if (h.startsWith('http')) {
          const sh = getHost(h);
          if ([...SOCIAL_DOMAINS].some((d) => sh === d || sh.endsWith(`.${d}`)) && !SHARE_URL_PATTERNS.some((s) => h.toLowerCase().includes(s))) {
            socials.add(h.split('?')[0]);
          }
        }
      });
      const v = detectVendorFromSoup($);
      if (v.isVendor) {
        isVendor = true;
        if (v.reason && !vendorReason.includes(v.reason)) vendorReason = `${vendorReason}; ${v.reason}`.replace(/^;\s*/, '');
      }
      return $;
    };

    const $home = absorb(homeRes.finalUrl, homeRes.html, 'Homepage');

    if (deepScan) {
      const candidates = new Map<string, string>();
      $home('a[href]').each((_, a) => {
        const u = resolveUrl(homeRes.finalUrl, $home(a).attr('href') || '');
        if (!u || isAsset(u) || !sameDomain(u, origin) || visited.has(u)) return;
        const kind = pageKind(`${cleanText($home(a).text())} ${new URL(u).pathname}`);
        if (kind !== 'Other') candidates.set(u, kind);
      });
      for (const [kind, paths] of Object.entries(FALLBACK_PATHS)) {
        if ([...candidates.values()].includes(kind)) continue;
        const fb = resolveUrl(origin, paths[0]);
        if (fb && !visited.has(fb)) candidates.set(fb, kind);
      }

      const toScan = Array.from(candidates.entries()).slice(0, Math.max(0, maxPages - 1));
      await runPool(toScan, 3, async ([u, kind]) => {
        visited.add(u);
        const r = await fetchHtml(u, { delayMs: delaySec * 500, timeoutMs: 8000 });
        if ('error' in r) {
          pageLog.push(`${kind} | ${u} | - | FAILED (${r.error})`);
        } else {
          absorb(r.finalUrl, r.html, kind);
        }
      });
    }
  }

  const groupOrder: Record<string, number> = { 'Same Domain': 0, 'Gmail / Free Mail': 1, 'Other Domain': 2 };
  const confRank: Record<string, number> = { High: 0, Medium: 1, Low: 2 };
  const classified = Array.from(emailsMap.entries()).map(([email, meta]) => {
    const { cat, group } = classifyEmail(email, siteRoot);
    const base = meta.method.replace(' (obfuscated)', '');
    let lvl = ['Visible text', 'mailto link', 'Cloudflare encoded'].includes(base) ? 0 : base === 'Raw HTML' ? 2 : 1;
    if (meta.method.includes('(obfuscated)')) lvl = Math.min(2, lvl + 1);
    const conf = ['High', 'Medium', 'Low'][lvl];
    return { email, cat, group, rank: CAT_RANK[cat] ?? 5, conf, meta };
  });

  classified.sort(
    (a, b) => groupOrder[a.group] - groupOrder[b.group] || a.rank - b.rank || confRank[a.conf] - confRank[b.conf] || a.email.localeCompare(b.email)
  );

  const bucket = (grp?: string, cat?: string) =>
    classified.filter((r) => (!grp || r.group === grp) && (!cat || r.cat === cat)).map((r) => r.email);

  const sameAll = bucket('Same Domain');
  const freeAll = bucket('Gmail / Free Mail');
  const otherAll = bucket('Other Domain');
  const sameCats = new Set(classified.filter((r) => r.group === 'Same Domain').map((r) => r.cat));
  const best = classified[0];

  let quality = '—';
  if (isVendor) quality = 'Vendor Site';
  else if (['Info', 'Admin', 'Sales', 'Names', 'Marketing'].some((c) => sameCats.has(c))) quality = 'A • Same Domain Priority';
  else if (sameCats.has('Other')) quality = 'B • Same Domain Outreach Role';
  else if (sameCats.has('Support')) quality = 'C • Same Domain Support';
  else if (freeAll.length) quality = 'D • Gmail / Free Mail';
  else if (otherAll.length) quality = 'E • Other Domain';

  return {
    website: norm,
    rootDomain: siteRoot,
    siteStatus: isLive ? 'Live' : 'Dead',
    siteType: isVendor ? 'Vendor / Guest-Post Site' : 'Genuine Site',
    quality,
    status: !isLive ? 'Dead Site' : classified.length ? (isVendor ? 'Found (Vendor Site)' : 'Found') : 'No public email found',
    bestEmail: best?.email || '',
    bestEmailGroup: best?.group || '',
    bestEmailType: best?.cat || '',
    bestEmailFoundOn: best?.meta.page || '',
    bestEmailMethod: best?.meta.method || '',
    bestEmailConfidence: best?.conf || '',
    infoEmails: bucket('Same Domain', 'Info').join(', '),
    adminEmails: bucket('Same Domain', 'Admin').join(', '),
    salesEmails: bucket('Same Domain', 'Sales').join(', '),
    namesEmails: bucket('Same Domain', 'Names').join(', '),
    marketingEmails: bucket('Same Domain', 'Marketing').join(', '),
    otherRoleEmails: bucket('Same Domain', 'Other').join(', '),
    supportEmails: bucket('Same Domain', 'Support').join(', '),
    sameDomainEmailsAll: sameAll.join(', '),
    gmailFreeEmails: freeAll.join(', '),
    otherDomainEmails: otherAll.join(', '),
    emailCount: classified.length,
    sameDomainCount: sameAll.length,
    freeMailCount: freeAll.length,
    otherDomainCount: otherAll.length,
    hiddenObfuscatedCount: classified.filter((r) => r.meta.method.includes('(obfuscated)')).length,
    pagesScanned: pages.length,
    pagesCovered: Array.from(kinds).sort().join(', '),
    pageLog: pageLog.join(' || '),
    vendorSignals: vendorReason,
    siteTitle: title,
    phones: Array.from(phones).sort().join(', ').slice(0, 300),
    socialProfiles: Array.from(socials).sort().join(' | ').slice(0, 800),
    errors: errors.slice(0, 5).join(' | '),
    scannedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
  };
}

// =====================================================================
// 11. EMAIL FILTER WEBSITE CATEGORY ANALYZER
// =====================================================================
export async function analyzeWebsiteCategory(url: string) {
  const norm = ensureUrl(url);
  if (!norm) return { category: 'Unknown', publishing: 'Unknown', evidence: 'Invalid URL' };
  const res = await fetchHtml(norm, { timeoutMs: 8500 });
  if ('error' in res) return { category: 'Unreachable / Unknown', publishing: 'Unknown', evidence: res.error };

  const $ = cheerio.load(res.html);
  $('script, style, noscript, svg').remove();
  const text = `${$('title').text()} ${$('meta[name="description"]').attr('content') || ''} ${$('h1').text()} ${$('body').text().slice(0, 14000)}`.toLowerCase();

  const groups: Record<string, string[]> = {
    'Service-Based': ['our services', 'services', 'book a consultation', 'get a quote', 'request a quote', 'digital agency', 'marketing agency', 'consulting', 'hire us'],
    'Vendor / Publisher': ['write for us', 'guest post', 'submit an article', 'sponsored post', 'advertise with us', 'contributor guidelines', 'publish your article'],
    'Blog / Editorial': ['latest articles', 'blog', 'articles', 'editorial', 'author', 'published on', 'read more'],
    Technology: ['software', 'saas', 'technology', 'developer', 'cloud platform', 'cybersecurity', 'api', 'artificial intelligence'],
    Fashion: ['fashion', 'clothing', 'apparel', 'style', 'beauty', 'accessories', 'lookbook'],
    'News / Media': ['breaking news', 'latest news', 'newsroom', 'journalism', 'press release'],
    'E-commerce': ['add to cart', 'shopping cart', 'checkout', 'shop now', 'buy now', 'online store'],
  };

  const scores: Record<string, number> = {};
  const evidence: string[] = [];
  for (const [cat, words] of Object.entries(groups)) {
    const hits = words.filter((w) => text.includes(w));
    scores[cat] = hits.length;
    if (hits.length) evidence.push(`${cat}: ${hits.slice(0, 3).join(', ')}`);
  }
  if (['write for us', 'guest post', 'contributor guidelines', 'submit an article'].some((w) => text.includes(w))) {
    scores['Vendor / Publisher'] = (scores['Vendor / Publisher'] || 0) + 8;
  }
  if (['our services', 'book a consultation', 'request a quote', 'hire us'].some((w) => text.includes(w))) {
    scores['Service-Based'] = (scores['Service-Based'] || 0) + 4;
  }
  if (['add to cart', 'checkout', 'shopping cart'].some((w) => text.includes(w))) {
    scores['E-commerce'] = (scores['E-commerce'] || 0) + 5;
  }

  const bestCat = Object.entries(scores).sort((a, b) => b[1] - a[1])[0];
  const category = bestCat && bestCat[1] > 0 ? bestCat[0] : 'Other / Unknown';
  const pubHits = ['write for us', 'guest post', 'submit an article', 'contributor guidelines', 'sponsored post'].filter((w) => text.includes(w));
  const artHits = ['blog', 'articles', 'news', 'category', 'author', 'read more'].filter((w) => text.includes(w));
  const publishing = pubHits.length
    ? 'Publishing / Guest Posts Appears Available'
    : artHits.length >= 3
    ? 'Articles / Blog Content Found'
    : 'No Clear Publishing Evidence';

  return { category, publishing, evidence: evidence.slice(0, 5).join('; ') || 'Limited public signals' };
}

export async function runEmailBatch(
  urls: string[],
  opts: { maxPages?: number; deepScan?: boolean; delaySec?: number; workers?: number }
) {
  return runPool(urls, Math.max(1, Math.min(opts.workers || 2, 5)), (url) =>
    scanSiteForEmails(url, opts)
  );
}

export async function analyzeCategoriesBatch(urls: string[]) {
  const unique = Array.from(new Set(urls.filter(Boolean)));
  const map: Record<string, { category: string; publishing: string; evidence: string }> = {};
  await runPool(unique, 4, async (u) => {
    map[u] = await analyzeWebsiteCategory(u);
  });
  return map;
}
