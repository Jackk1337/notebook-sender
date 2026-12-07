import { browser } from 'wxt/browser';
import { NlmError, type Notebook, type Result, type SourceInput } from './types';

/**
 * Messages that content scripts and the popup send to the background worker.
 * `account` is the Google account hint from the page (the N in /u/N/), if any.
 */
export interface BackgroundApi {
  listNotebooks: { req: { account?: string }; res: Notebook[] };
  createNotebook: { req: { account?: string; title: string }; res: Notebook };
  addSource: { req: { account?: string; notebookId: string; source: SourceInput }; res: true };
}

export type BackgroundMessage = {
  [K in keyof BackgroundApi]: { type: K } & BackgroundApi[K]['req'];
}[keyof BackgroundApi];

/** Call the background worker and unwrap its Result, re-throwing errors as NlmError. */
export async function callBackground<K extends keyof BackgroundApi>(
  type: K,
  req: BackgroundApi[K]['req'],
): Promise<BackgroundApi[K]['res']> {
  let result: Result<BackgroundApi[K]['res']> | undefined;
  try {
    result = await browser.runtime.sendMessage({ type, ...req });
  } catch (err) {
    // Happens after the extension is updated/reloaded while this page stays open.
    throw new NlmError('network', 'The extension was updated. Reload this page and try again.');
  }
  if (!result) throw new NlmError('network', 'No response from the extension.');
  if (!result.ok) throw new NlmError(result.error.code, result.error.message);
  return result.data;
}
