import dns from 'node:dns/promises';
import net from 'node:net';
import * as cheerio from 'cheerio';

export type FetchErrorCode = 'BOT_BLOCKED' | 'FETCH_FAILED' | 'EMPTY_CONTENT' | 'INVALID_URL';

export class ScraperError extends Error {
  code: FetchErrorCode;
  statusCode?: number;
  partialText?: string;
  finalUrl?: string;

  constructor(
    code: FetchErrorCode,
    message: string,
    statusCode?: number,
    options?: { partialText?: string; finalUrl?: string }
  ) {
    super(message);
    this.name = 'ScraperError';
    this.code = code;
    this.statusCode = statusCode;
    this.partialText = options?.partialText;
    this.finalUrl = options?.finalUrl;
  }
}

const MAX_HTML_BYTES = 2_000_000;
const FETCH_TIMEOUT_MS = 12_000;
const MAX_EXTRACTED_CHARS = 28_000;

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  '127.0.0.1',
  '0.0.0.0',
  '::1',
  'metadata.google.internal',
  'metadata',
]);

function isPrivateOrReservedIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map((n) => Number(n));
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true; // Link-local / cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a >= 224) return true; // Multicast / reserved
    return false;
  }

  if (net.isIPv6(ip)) {
    const normalized = ip.toLowerCase();
    if (normalized === '::1' || normalized === '::') return true;
    if (normalized.startsWith('::ffff:')) {
      const mapped = normalized.slice(7);
      if (net.isIPv4(mapped)) return isPrivateOrReservedIp(mapped);
    }
    if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true; // ULA
    if (normalized.startsWith('fe80')) return true; // Link-local
    if (normalized.startsWith('ff')) return true; // Multicast
    return false;
  }

  return true;
}

export function normalizePublicUrlInput(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new ScraperError('INVALID_URL', 'Please enter a valid domain or URL (e.g. google.com).');
  }
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  if (/^[a-z][a-z\d+\-.]*:\/\//i.test(trimmed) || /^(javascript|data|vbscript|file):/i.test(trimmed)) {
    throw new ScraperError(
      'INVALID_URL',
      'Only http:// and https:// URLs are supported for monitoring.'
    );
  }
  return `https://${trimmed.replace(/^\/+/, '')}`;
}

async function assertSafePublicUrl(rawUrl: string): Promise<URL> {
  const normalized = normalizePublicUrlInput(rawUrl);
  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    throw new ScraperError(
      'INVALID_URL',
      'Please enter a valid domain or URL (e.g. google.com or https://google.com).'
    );
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new ScraperError(
      'INVALID_URL',
      'Only http:// and https:// URLs are supported for monitoring.'
    );
  }

  const hostname = parsed.hostname.toLowerCase();
  if (
    BLOCKED_HOSTNAMES.has(hostname) ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname.endsWith('.localhost')
  ) {
    throw new ScraperError(
      'INVALID_URL',
      'Private, local, or internal network addresses cannot be scanned.'
    );
  }

  if (net.isIP(hostname)) {
    if (isPrivateOrReservedIp(hostname)) {
      throw new ScraperError(
        'INVALID_URL',
        'Private or reserved IP addresses cannot be scanned.'
      );
    }
    return parsed;
  }

  try {
    const records = await dns.lookup(hostname, { all: true });
    if (!records.length) {
      throw new ScraperError('FETCH_FAILED', `Could not resolve domain "${hostname}".`);
    }
    for (const rec of records) {
      if (isPrivateOrReservedIp(rec.address)) {
        throw new ScraperError(
          'INVALID_URL',
          'Target hostname resolves to a restricted private or loopback IP.'
        );
      }
    }
  } catch (err) {
    if (err instanceof ScraperError) throw err;
    throw new ScraperError(
      'FETCH_FAILED',
      `Unable to resolve hostname "${hostname}". Verify the domain or paste the page text directly.`
    );
  }

  return parsed;
}

function looksLikeBotWall(html: string, extractedText: string): boolean {
  const lowerHtml = html.toLowerCase();
  const lowerText = extractedText.toLowerCase();
  const challengeSignatures = [
    'cf-browser-verification',
    'cf-challenge-running',
    'attention required! | cloudflare',
    'just a moment...',
    'checking your browser before accessing',
    'enable javascript and cookies to continue',
    'please verify you are a human',
    'access denied | ',
    'perimeterx',
    'datadome',
    'hcaptcha',
    'g-recaptcha',
  ];

  const matched = challengeSignatures.some(
    (sig) => lowerHtml.includes(sig) || lowerText.includes(sig)
  );
  if (matched && extractedText.length < 2500) {
    return true;
  }
  return false;
}

function looksLikeLoginWall(finalUrl: string, cleanText: string): boolean {
  let pathname = '';
  try {
    pathname = new URL(finalUrl).pathname.toLowerCase();
  } catch {
    pathname = '';
  }

  const isAuthPath = /^\/(login|signin|sign-in|auth|checkpoint|accounts\/login)/i.test(pathname);
  const lower = cleanText.toLowerCase();
  const hasLoginSignals =
    lower.includes('log in to ') ||
    lower.includes('sign in to ') ||
    lower.includes('forgotten password') ||
    lower.includes('forgot password') ||
    lower.includes('create new account') ||
    lower.includes('email address or mobile number');

  return (isAuthPath && cleanText.length < 2500) || (hasLoginSignals && cleanText.length < 1600);
}

export function extractCleanTextFromHtml(html: string): string {
  const $ = cheerio.load(html);

  const pageTitle = $('title').first().text().trim();
  const metaDesc = $('meta[name="description"]').attr('content')?.trim() ?? '';

  $('script, style, noscript, svg, iframe, template, link, meta, canvas, video, audio').remove();

  // Insert explicit spacing around block elements so pricing tiers and table cells don't mash together
  $('h1, h2, h3, h4, h5, h6, p, li, tr, td, th, section, article, div, dt, dd').each((_, el) => {
    $(el).prepend('\n');
    $(el).append('\n');
  });

  const bodyText = $('body').text() || $.root().text();
  const lines = bodyText
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter((line) => line.length > 0);

  // Deduplicate adjacent identical noisy lines
  const deduped: string[] = [];
  for (const line of lines) {
    if (deduped[deduped.length - 1] !== line) {
      deduped.push(line);
    }
  }

  const headerParts: string[] = [];
  if (pageTitle) headerParts.push(`Page Title: ${pageTitle}`);
  if (metaDesc) headerParts.push(`Meta Description: ${metaDesc}`);

  const combined = [...headerParts, ...deduped].join('\n');
  return combined.slice(0, MAX_EXTRACTED_CHARS);
}

export async function fetchCompetitorPage(
  rawUrl: string,
  timeoutMs = FETCH_TIMEOUT_MS
): Promise<{
  finalUrl: string;
  domain: string;
  cleanText: string;
}> {
  let currentUrl = await assertSafePublicUrl(rawUrl);

  for (let hop = 0; hop <= 5; hop++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    let response: Response;
    try {
      response = await fetch(currentUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          Accept:
            'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
          'Sec-Fetch-Dest': 'document',
          'Sec-Fetch-Mode': 'navigate',
          'Sec-Fetch-Site': 'none',
          'Sec-Fetch-User': '?1',
          'Upgrade-Insecure-Requests': '1',
        },
      });
    } catch (err: unknown) {
      clearTimeout(timer);
      const isAbort = (err as Error)?.name === 'AbortError';
      throw new ScraperError(
        'FETCH_FAILED',
        isAbort
          ? 'The target page timed out after 12 seconds. Many SaaS sites rate-limit automated scanners—paste the page text directly below to run the extraction pipeline.'
          : 'Network request failed while connecting to the target URL. You can paste the pricing or features page text directly below.'
      );
    } finally {
      clearTimeout(timer);
    }

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location || hop === 5) {
        throw new ScraperError(
          'FETCH_FAILED',
          'The target URL triggered too many redirects. Paste the page text directly to continue.'
        );
      }
      const nextUrl = new URL(location, currentUrl).toString();
      currentUrl = await assertSafePublicUrl(nextUrl);
      continue;
    }

    if (
      response.status === 400 ||
      response.status === 401 ||
      response.status === 403 ||
      response.status === 406 ||
      response.status === 429
    ) {
      throw new ScraperError(
        'BOT_BLOCKED',
        `Target site returned HTTP ${response.status} (automated bot/WAF protection).`,
        response.status,
        { finalUrl: currentUrl.toString() }
      );
    }

    if (!response.ok) {
      throw new ScraperError(
        'FETCH_FAILED',
        `Target site returned HTTP ${response.status}. Verify the URL or paste the raw page text directly.`,
        response.status,
        { finalUrl: currentUrl.toString() }
      );
    }

    const contentType = response.headers.get('content-type') ?? '';
    if (
      contentType &&
      !contentType.includes('text/html') &&
      !contentType.includes('text/plain') &&
      !contentType.includes('application/xhtml')
    ) {
      throw new ScraperError(
        'FETCH_FAILED',
        `Unsupported content type (${contentType}). Provide an HTML webpage URL or paste raw page text.`
      );
    }

    const reader = response.body?.getReader();
    let html = '';
    if (reader) {
      const decoder = new TextDecoder('utf-8');
      let bytesRead = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        bytesRead += value.byteLength;
        if (bytesRead > MAX_HTML_BYTES) {
          html += decoder.decode(value.subarray(0, MAX_HTML_BYTES - (bytesRead - value.byteLength)), {
            stream: false,
          });
          await reader.cancel();
          break;
        }
        html += decoder.decode(value, { stream: true });
      }
      html += decoder.decode();
    } else {
      html = (await response.text()).slice(0, MAX_HTML_BYTES);
    }

    const cleanText = contentType.includes('text/plain')
      ? html.trim().slice(0, MAX_EXTRACTED_CHARS)
      : extractCleanTextFromHtml(html);

    if (looksLikeBotWall(html, cleanText)) {
      throw new ScraperError(
        'BOT_BLOCKED',
        'This site uses Cloudflare/bot-challenge protection that blocks automated HTML fetching.',
        200,
        { partialText: cleanText, finalUrl: currentUrl.toString() }
      );
    }

    if (looksLikeLoginWall(currentUrl.toString(), cleanText)) {
      throw new ScraperError(
        'BOT_BLOCKED',
        'This page redirected to an authentication/login wall.',
        200,
        { partialText: cleanText, finalUrl: currentUrl.toString() }
      );
    }

    if (cleanText.length < 120) {
      throw new ScraperError(
        'EMPTY_CONTENT',
        'The fetched HTML contained almost no readable text (likely rendered client-side via JavaScript).',
        200,
        { partialText: cleanText, finalUrl: currentUrl.toString() }
      );
    }

    return {
      finalUrl: currentUrl.toString(),
      domain: currentUrl.hostname.replace(/^www\./, ''),
      cleanText,
    };
  }

  throw new ScraperError('FETCH_FAILED', 'Unable to complete fetch.');
}
