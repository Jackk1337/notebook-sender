import { browser } from 'wxt/browser';
import type { Notebook } from './types';

const RECENTS_KEY = 'recentNotebookIds';
const SETTINGS_KEY = 'settings';
const MAX_RECENTS = 5;

/** Text picked via the right-click menu, waiting for the popup (in storage.session). */
export const PENDING_SELECTION_KEY = 'pendingSelection';
export interface PendingSelection {
  text: string;
  title: string;
  url: string;
  at: number;
}

export interface Settings {
  /** 'auto' follows the Google account of the page you're on; otherwise an account index ("0", "1", …). */
  account: string;
}

const DEFAULT_SETTINGS: Settings = { account: 'auto' };

export async function getSettings(): Promise<Settings> {
  const stored = await browser.storage.local.get(SETTINGS_KEY);
  return { ...DEFAULT_SETTINGS, ...(stored[SETTINGS_KEY] as Partial<Settings> | undefined) };
}

export async function saveSettings(settings: Settings): Promise<void> {
  await browser.storage.local.set({ [SETTINGS_KEY]: settings });
}

/** The account index to use, given an optional hint from the current page. */
export async function resolveAccount(pageHint?: string): Promise<string> {
  const { account } = await getSettings();
  if (account !== 'auto') return account;
  return pageHint ?? '0';
}

export async function getRecentIds(): Promise<string[]> {
  const stored = await browser.storage.local.get(RECENTS_KEY);
  return (stored[RECENTS_KEY] as string[] | undefined) ?? [];
}

export async function markRecent(notebookId: string): Promise<void> {
  const ids = (await getRecentIds()).filter((id) => id !== notebookId);
  ids.unshift(notebookId);
  await browser.storage.local.set({ [RECENTS_KEY]: ids.slice(0, MAX_RECENTS) });
}

/** Last notebook list per account, so the picker can show something instantly. */
export async function getCachedNotebooks(account: string): Promise<Notebook[] | null> {
  const key = `notebooks:${account}`;
  const stored = await browser.storage.local.get(key);
  return (stored[key] as Notebook[] | undefined) ?? null;
}

export async function setCachedNotebooks(account: string, notebooks: Notebook[]): Promise<void> {
  await browser.storage.local.set({ [`notebooks:${account}`]: notebooks });
}

/** Read the Google account index from a URL like /mail/u/1/ or ?authuser=1. */
export function accountHintFromUrl(href: string): string | undefined {
  const url = new URL(href);
  const fromParam = url.searchParams.get('authuser');
  if (fromParam && /^\d+$/.test(fromParam)) return fromParam;
  return url.pathname.match(/\/u\/(\d+)(?:\/|$)/)?.[1];
}
