import type { LanguageCode } from '../types/verification.ts';
import { extractDomain, isSafePublicHttpUrl } from './security.ts';

export interface RetrievedEvidenceItem {
  url: string;
  title: string;
  sourceName: string;
  publicationDate: string | null;
  snippet: string;
  origin: 'google_search' | 'google_news' | 'wikipedia' | 'submitted_url';
}

function decodeXmlEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_m, n) => {
      const code = Number(n);
      return Number.isFinite(code) ? String.fromCharCode(code) : '';
    });
}

function stripTags(input: string): string {
  return decodeXmlEntities(input)
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildSearchQuery(raw: string): string {
  return raw
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/["""''„“”‘’()[\]{}|<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 140);
}

export async function fetchGoogleNewsRss(
  rawQuery: string,
  lang: LanguageCode = 'en',
  limit = 6,
): Promise<RetrievedEvidenceItem[]> {
  const q = buildSearchQuery(rawQuery);
  if (!q) return [];

  const locale =
    lang === 'te'
      ? { hl: 'te', gl: 'IN', ceid: 'IN:te' }
      : lang === 'hi'
        ? { hl: 'hi', gl: 'IN', ceid: 'IN:hi' }
        : { hl: 'en-IN', gl: 'IN', ceid: 'IN:en' };

  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=${locale.hl}&gl=${locale.gl}&ceid=${locale.ceid}`;

  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'TRUTHGUARD/1.0 (+news-verification)' },
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) return [];
    const xml = await res.text();
    const items: RetrievedEvidenceItem[] = [];
    const itemRegex = /<item>([\s\S]*?)<\/item>/gi;
    let match: RegExpExecArray | null;

    while ((match = itemRegex.exec(xml)) !== null && items.length < limit) {
      const block = match[1];
      const rawTitle = block.match(/<title>([\s\S]*?)<\/title>/i)?.[1] ?? '';
      const rawLink = block.match(/<link>([\s\S]*?)<\/link>/i)?.[1] ?? '';
      const rawPubDate = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/i)?.[1] ?? '';
      const rawSource = block.match(/<source[^>]*>([\s\S]*?)<\/source>/i)?.[1] ?? '';
      const rawDesc = block.match(/<description>([\s\S]*?)<\/description>/i)?.[1] ?? '';

      const link = decodeXmlEntities(rawLink).trim();
      if (!link || !isSafePublicHttpUrl(link)) continue;

      const title = stripTags(rawTitle);
      const sourceName = stripTags(rawSource) || extractDomain(link) || 'Google News';
      let publicationDate: string | null = null;
      if (rawPubDate) {
        const d = new Date(decodeXmlEntities(rawPubDate).trim());
        if (!Number.isNaN(d.getTime())) {
          publicationDate = d.toISOString().slice(0, 10);
        }
      }

      items.push({
        url: link,
        title: title || sourceName,
        sourceName,
        publicationDate,
        snippet: stripTags(rawDesc).slice(0, 260) || title,
        origin: 'google_news',
      });
    }
    return items;
  } catch (err) {
    console.warn('Google News RSS retrieval failed:', err instanceof Error ? err.message : err);
    return [];
  }
}

export async function fetchWikipediaSources(
  rawQuery: string,
  lang: 'en' | 'te' | 'hi' = 'en',
  limit = 4,
): Promise<RetrievedEvidenceItem[]> {
  const q = buildSearchQuery(rawQuery);
  if (!q) return [];

  const apiUrl = `https://${lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
    q,
  )}&format=json&srlimit=${limit}`;

  try {
    const res = await fetch(apiUrl, {
      headers: { 'User-Agent': 'TRUTHGUARD/1.0 (news-verification)' },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      query?: {
        search?: Array<{
          title?: string;
          snippet?: string;
          timestamp?: string;
        }>;
      };
    };

    const hits = data?.query?.search ?? [];
    return hits
      .filter((h) => Boolean(h.title))
      .map((h) => {
        const title = String(h.title).trim();
        const url = `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`;
        return {
          url,
          title,
          sourceName: `Wikipedia (${lang.toUpperCase()})`,
          publicationDate: h.timestamp ? h.timestamp.slice(0, 10) : null,
          snippet: stripTags(h.snippet ?? '').slice(0, 320),
          origin: 'wikipedia' as const,
        };
      });
  } catch (err) {
    console.warn(`Wikipedia (${lang}) retrieval failed:`, err instanceof Error ? err.message : err);
    return [];
  }
}

export async function fetchSafeSubmittedUrlEvidence(
  rawUrl: string,
): Promise<RetrievedEvidenceItem | null> {
  if (!isSafePublicHttpUrl(rawUrl)) return null;
  try {
    const res = await fetch(rawUrl, {
      headers: { 'User-Agent': 'TRUTHGUARD/1.0 (+news-verification)' },
      redirect: 'manual',
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok || res.status >= 300) return null;
    const contentType = (res.headers.get('content-type') ?? '').toLowerCase();
    if (!contentType.includes('text/html') && !contentType.includes('text/plain')) {
      return null;
    }
    const text = (await res.text()).slice(0, 120_000);
    const title = stripTags(text.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '');
    const metaDesc = stripTags(
      text.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i)?.[1] ?? '',
    );
    const bodyExcerpt = stripTags(text).slice(0, 1200);
    return {
      url: rawUrl,
      title: title || extractDomain(rawUrl) || 'Submitted article',
      sourceName: extractDomain(rawUrl) || 'Submitted source',
      publicationDate: null,
      snippet: (metaDesc ? `${metaDesc} — ` : '') + bodyExcerpt.slice(0, 600),
      origin: 'submitted_url',
    };
  } catch (err) {
    console.warn('Submitted URL fetch skipped:', err instanceof Error ? err.message : err);
    return null;
  }
}

export async function retrievePublicWebEvidence(
  rawQuery: string,
  lang: LanguageCode,
  submittedUrl?: string | null,
): Promise<RetrievedEvidenceItem[]> {
  const tasks: Array<Promise<RetrievedEvidenceItem[]>> = [
    fetchGoogleNewsRss(rawQuery, 'en', 6),
    fetchWikipediaSources(rawQuery, 'en', 3),
  ];

  // Also search regional feeds when Telugu or Hindi is involved
  if (lang === 'te' || /[\u0C00-\u0C7F]/.test(rawQuery)) {
    tasks.push(fetchGoogleNewsRss(rawQuery, 'te', 5));
    tasks.push(fetchWikipediaSources(rawQuery, 'te', 2));
  } else if (lang === 'hi' || /[\u0900-\u097F]/.test(rawQuery)) {
    tasks.push(fetchGoogleNewsRss(rawQuery, 'hi', 5));
    tasks.push(fetchWikipediaSources(rawQuery, 'hi', 2));
  }

  const [batches, urlItem] = await Promise.all([
    Promise.all(tasks),
    submittedUrl ? fetchSafeSubmittedUrlEvidence(submittedUrl) : Promise.resolve(null),
  ]);

  const seen = new Set<string>();
  const merged: RetrievedEvidenceItem[] = [];
  if (urlItem && isSafePublicHttpUrl(urlItem.url)) {
    seen.add(urlItem.url);
    merged.push(urlItem);
  }
  for (const batch of batches) {
    for (const item of batch) {
      if (!item.url || seen.has(item.url) || !isSafePublicHttpUrl(item.url)) continue;
      seen.add(item.url);
      merged.push(item);
    }
  }
  return merged.slice(0, 12);
}
