import { Readability } from '@mozilla/readability';
import { htmlToText, tidy } from './html-to-text';

export interface PageText {
  title: string;
  url: string;
  content: string;
}

/** Main readable text of the current page (article body if Readability finds one). */
export function extractPageText(doc: Document = document): PageText {
  const url = doc.location?.href ?? '';
  let title = doc.title || url;
  let content = '';
  try {
    const article = new Readability(doc.cloneNode(true) as Document).parse();
    if (article?.content) {
      // DOMParser documents are inert: no scripts, no image loads, no event handlers.
      const parsed = new DOMParser().parseFromString(article.content, 'text/html');
      content = htmlToText(parsed.body);
      if (article.title) title = article.title;
    }
  } catch {
    // Readability can fail on unusual pages; fall back to the whole page.
  }
  if (content.length < 200) content = tidy(doc.body?.innerText ?? '');
  return { title, url, content: url ? `Source: ${url}\n\n${content}` : content };
}

/** Classify a URL for the toolbar popup. */
export type PageKind = 'youtube' | 'web' | 'private' | 'unsupported';

export function classifyUrl(href: string | undefined): PageKind {
  if (!href) return 'unsupported';
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return 'unsupported';
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return 'unsupported';
  if (url.hostname === 'chromewebstore.google.com') return 'unsupported';
  if (youtubeVideoUrl(href)) return 'youtube';
  // Addresses Gemini Notebook's servers can't reach: send the page text instead of the link.
  if (
    url.hostname === 'localhost' ||
    /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(url.hostname) ||
    url.hostname.endsWith('.local') ||
    url.hostname.endsWith('.internal')
  ) {
    return 'private';
  }
  return 'web';
}

/** Canonical watch URL for YouTube video links (watch, youtu.be, shorts, live), else null. */
export function youtubeVideoUrl(href: string): string | null {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^(www\.|m\.|music\.)/, '');
  let id: string | null = null;
  if (host === 'youtube.com') {
    if (url.pathname === '/watch') id = url.searchParams.get('v');
    else id = url.pathname.match(/^\/(?:shorts|live|embed)\/([\w-]{11})/)?.[1] ?? null;
  } else if (host === 'youtu.be') {
    id = url.pathname.slice(1, 12) || null;
  }
  return id && /^[\w-]{11}$/.test(id) ? `https://www.youtube.com/watch?v=${id}` : null;
}
