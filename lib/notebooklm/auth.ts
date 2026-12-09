import { NlmError } from '../types';
import { NOTEBOOKLM_ORIGINS } from './rpc-ids';

export interface Tokens {
  /** The Gemini Notebook address that answered, e.g. https://notebook.google.com. */
  origin: string;
  /** CSRF token sent as `at` in every request body (WIZ_global_data.SNlM0e). */
  csrf: string;
  /** Session id sent as `f.sid` (WIZ_global_data.FdrFJe). */
  sessionId: string;
}

/**
 * Load Gemini Notebook's home page with the user's cookies and read the tokens it embeds.
 * Redirects are not followed: a redirect means either "sign in" (to accounts.google.com)
 * or "Gemini Notebook moved" (to an address we may lack permission for), so we try the next
 * known address, and treat redirects everywhere as signed out.
 */
export async function fetchTokens(account: string): Promise<Tokens> {
  let networkError: unknown = null;
  let sawRedirect = false;

  for (const origin of NOTEBOOKLM_ORIGINS) {
    let res: Response;
    try {
      res = await fetch(`${origin}/?authuser=${encodeURIComponent(account)}`, {
        credentials: 'include',
        redirect: 'manual',
      });
    } catch (err) {
      console.warn(`[send-to-notebooklm] fetching ${origin} failed`, err);
      networkError = err;
      continue;
    }

    if (res.type === 'opaqueredirect' || (res.status >= 300 && res.status < 400)) {
      sawRedirect = true;
      continue;
    }
    if (res.status === 401 || res.status === 403) throw new NlmError('auth', 'Sign in to Gemini Notebook to continue.');
    if (!res.ok) {
      console.warn(`[send-to-notebooklm] ${origin} returned HTTP ${res.status}`);
      continue;
    }

    const html = await res.text();
    const csrf = extractWizField(html, 'SNlM0e');
    if (!csrf) throw new NlmError('auth', 'Sign in to Gemini Notebook to continue.');
    return { origin, csrf, sessionId: extractWizField(html, 'FdrFJe') ?? '' };
  }

  if (sawRedirect) throw new NlmError('auth', 'Sign in to Gemini Notebook to continue.');
  if (networkError) throw new NlmError('network', "Couldn't reach Gemini Notebook. Check your connection.");
  throw new NlmError('network', 'Gemini Notebook is not responding as expected. Try again later.');
}

/** Read a string field from the page's WIZ_global_data, tolerating the quote styles Google uses. */
export function extractWizField(html: string, key: string): string | null {
  const k = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const patterns = [
    new RegExp(`"${k}"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)"`),
    new RegExp(`'${k}'\\s*:\\s*'((?:[^'\\\\]|\\\\.)*)'`),
    new RegExp(`&quot;${k}&quot;\\s*:\\s*&quot;((?:(?!&quot;).)*)&quot;`),
  ];
  for (const pattern of patterns) {
    const match = html.match(pattern);
    if (match?.[1] === undefined) continue;
    try {
      // The capture is the inside of a JSON string literal, so JSON.parse undoes & etc.
      return JSON.parse(`"${match[1]}"`);
    } catch {
      return match[1];
    }
  }
  return null;
}
