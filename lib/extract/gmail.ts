import { firstVisible } from '../ui/inject-button';
import { accountHintFromUrl } from '../storage';
import { htmlToText, tidy } from './html-to-text';

/**
 * Gmail page structure. Gmail's class names are minified but have been stable for
 * years. If the button stops appearing or text comes out empty, check these first.
 */
export const GMAIL_SELECTORS = {
  /** Subject heading of the open conversation; only present in thread view. */
  subject: 'h2.hP',
  /** Top toolbar (Archive, Report spam, Delete …). Gmail keeps hidden copies, so pick the visible one. */
  toolbar: 'div[gh="mtb"]',
  /** Row of button groups inside the toolbar. */
  toolbarRow: '.G-tF',
  /** A native toolbar button (Archive, Delete…), used to line ours up with them. */
  toolbarButton: '.T-I[role="button"]',
  /** An expanded message in the conversation. */
  message: 'div.adn[data-message-id]',
  sender: '.gD',
  date: '.g3',
  body: '.a3s',
  expandAll: '[aria-label="Expand all"]',
} as const;

export interface GmailThread {
  subject: string;
  /** e.g. "thread-f:1789…" */
  permThreadId: string | null;
  legacyThreadId: string | null;
  container: Element;
  account?: string;
}

export type GmailScope = 'message' | 'thread';

export function findOpenThread(): GmailThread | null {
  const subjectEl = firstVisible<HTMLElement>(GMAIL_SELECTORS.subject);
  if (!subjectEl) return null;
  return {
    subject: subjectEl.textContent?.trim() || '(no subject)',
    permThreadId: subjectEl.getAttribute('data-thread-perm-id'),
    legacyThreadId: subjectEl.getAttribute('data-legacy-thread-id'),
    container: subjectEl.closest('[role="main"]') ?? document.body,
    account: accountHintFromUrl(location.href) ?? '0',
  };
}

function messageElements(thread: GmailThread): HTMLElement[] {
  return [...thread.container.querySelectorAll<HTMLElement>(GMAIL_SELECTORS.message)];
}

/** The newest expanded message: what "This message" means. */
function latestMessage(thread: GmailThread): HTMLElement | null {
  return messageElements(thread).at(-1) ?? null;
}

/** Gmail's per-session "ik" key from the page's inline GLOBALS script. Print view wants it. */
function findIk(): string | null {
  for (const script of document.querySelectorAll('script:not([src])')) {
    const match = script.textContent?.match(/GLOBALS=\[(?:[^[\],]*,){9}"([0-9a-f]{6,})"/);
    if (match?.[1]) return match[1];
  }
  return null;
}

/** Fetch Gmail's printer-friendly view, which has every message as clean HTML. */
async function fetchPrintView(thread: GmailThread, messagePermId?: string): Promise<string | null> {
  const query = new URLSearchParams({ view: 'pt', search: 'all' });
  const ik = findIk();
  if (ik) query.set('ik', ik);
  if (messagePermId) query.set('permmsgid', messagePermId);
  else if (thread.permThreadId) query.set('permthid', thread.permThreadId);
  else if (thread.legacyThreadId) query.set('th', thread.legacyThreadId);
  else return null;

  try {
    const res = await fetch(`/mail/u/${thread.account ?? '0'}/?${query}`, { credentials: 'include' });
    if (!res.ok) return null;
    const doc = new DOMParser().parseFromString(await res.text(), 'text/html');
    return parsePrintView(doc);
  } catch {
    return null;
  }
}

export function parsePrintView(doc: Document): string | null {
  if (doc.querySelector('input[type="password"]')) return null;
  const main = doc.querySelector('.maincontent') ?? doc.querySelector('.bodycontainer') ?? doc.body;
  if (!main) return null;
  const text = htmlToText(main);
  return text.length > 20 ? text : null;
}

async function expandAll(thread: GmailThread): Promise<void> {
  const button = thread.container.querySelector<HTMLElement>(GMAIL_SELECTORS.expandAll);
  if (!button) return;
  button.click();
  await new Promise((resolve) => setTimeout(resolve, 1000));
}

/** Fallback: read messages straight from the page. */
function scrapeMessage(el: HTMLElement): string {
  const sender = el.querySelector(GMAIL_SELECTORS.sender);
  const name = sender?.getAttribute('name') ?? sender?.textContent?.trim() ?? '';
  const email = sender?.getAttribute('email');
  const dateEl = el.querySelector(GMAIL_SELECTORS.date);
  const date = dateEl?.getAttribute('title') ?? dateEl?.textContent?.trim() ?? '';
  const body = el.querySelector<HTMLElement>(GMAIL_SELECTORS.body);
  const lines = [`From: ${name}${email ? ` <${email}>` : ''}`];
  if (date) lines.push(`Date: ${date}`);
  return `${lines.join('\n')}\n\n${tidy(body?.innerText ?? '')}`;
}

export async function getEmailContent(thread: GmailThread, scope: GmailScope): Promise<{ title: string; content: string }> {
  const latest = latestMessage(thread);
  const permMsgId = latest?.getAttribute('data-message-id')?.replace(/^#/, '');

  if (scope === 'message') {
    const fromPrint = permMsgId ? await fetchPrintView(thread, permMsgId) : null;
    const content = fromPrint ?? (latest ? `Subject: ${thread.subject}\n${scrapeMessage(latest)}` : null);
    if (!content) throw new Error("Couldn't read this email. Try opening it fully and click again.");
    const sender = latest?.querySelector(GMAIL_SELECTORS.sender)?.getAttribute('name');
    return { title: sender ? `${thread.subject} (from ${sender})` : thread.subject, content };
  }

  const fromPrint = await fetchPrintView(thread);
  if (fromPrint) return { title: thread.subject, content: fromPrint };

  await expandAll(thread);
  const messages = messageElements(thread);
  if (!messages.length) throw new Error("Couldn't read this conversation. Try reloading Gmail.");
  const content = [`Subject: ${thread.subject}`, ...messages.map(scrapeMessage)].join('\n\n---\n\n');
  return { title: thread.subject, content };
}
