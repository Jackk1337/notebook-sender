import { browser } from 'wxt/browser';
import { defineBackground } from 'wxt/utils/define-background';
import type { BackgroundMessage } from '@/lib/messages';
import { getClient } from '@/lib/notebooklm/client';
import { NOTEBOOKLM_ORIGINS } from '@/lib/notebooklm/rpc-ids';
import { PENDING_SELECTION_KEY, resolveAccount, setCachedNotebooks } from '@/lib/storage';
import { toSerializedError, type Result } from '@/lib/types';

const CONTEXT_MENU_ID = 'send-selection';

export default defineBackground(() => {
  // Gemini Notebook expects requests from its own page. Requests from the background
  // worker (tabId -1) would otherwise carry a chrome-extension:// Origin.
  browser.declarativeNetRequest
    .updateSessionRules({
      removeRuleIds: [1, 2, 3],
      addRules: NOTEBOOKLM_ORIGINS.map((origin, i) => ({
        id: i + 1,
        priority: 1,
        action: {
          type: 'modifyHeaders' as const,
          requestHeaders: [
            { header: 'origin', operation: 'set' as const, value: origin },
            { header: 'referer', operation: 'set' as const, value: `${origin}/` },
          ],
        },
        condition: {
          requestDomains: [new URL(origin).hostname],
          tabIds: [-1],
          resourceTypes: ['xmlhttprequest' as const],
        },
      })),
    })
    .catch((err) => console.warn('Could not install header rule', err));

  browser.runtime.onInstalled.addListener(() => {
    browser.contextMenus.create({
      id: CONTEXT_MENU_ID,
      title: 'Send selection to Gemini Notebook',
      contexts: ['selection'],
    });
  });

  // Right-click → stash the selection, then open the popup's picker for it.
  browser.contextMenus.onClicked.addListener(async (info, tab) => {
    if (info.menuItemId !== CONTEXT_MENU_ID || !info.selectionText) return;
    await browser.storage.session.set({
      [PENDING_SELECTION_KEY]: {
        text: info.selectionText,
        title: tab?.title ?? 'Selected text',
        url: info.pageUrl ?? tab?.url ?? '',
        at: Date.now(),
      },
    });
    try {
      await browser.action.openPopup();
    } catch {
      // openPopup can fail if the window isn't focused; the selection waits until the icon is clicked.
    }
  });

  browser.runtime.onMessage.addListener((message: BackgroundMessage, _sender, sendResponse) => {
    handle(message).then(sendResponse);
    return true; // keep the channel open for the async answer
  });
});

async function handle(message: BackgroundMessage): Promise<Result<unknown>> {
  try {
    const account = await resolveAccount(message.account);
    const client = getClient(account);
    switch (message.type) {
      case 'listNotebooks': {
        const notebooks = await client.listNotebooks();
        await setCachedNotebooks(account, notebooks);
        return { ok: true, data: notebooks };
      }
      case 'createNotebook':
        return { ok: true, data: await client.createNotebook(message.title) };
      case 'addSource':
        await client.addSource(message.notebookId, message.source);
        return { ok: true, data: true };
      default:
        return { ok: false, error: { code: 'unknown', message: 'Unknown request.' } };
    }
  } catch (err) {
    console.warn('[send-to-notebooklm]', message.type, err);
    return { ok: false, error: toSerializedError(err) };
  }
}
