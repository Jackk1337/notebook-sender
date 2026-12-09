import { defineContentScript } from 'wxt/utils/define-content-script';
import { findOpenThread, getEmailContent, GMAIL_SELECTORS, type GmailScope } from '@/lib/extract/gmail';
import { callBackground } from '@/lib/messages';
import { firstVisible, keepButtonInjected } from '@/lib/ui/inject-button';
import { openPicker } from '@/lib/ui/open-picker';

export default defineContentScript({
  matches: ['https://mail.google.com/*'],
  main(ctx) {
    console.info('[send-to-notebooklm] Gmail script loaded');
    let warnedNoToolbar = false;
    keepButtonInjected(ctx, {
      id: 'gmail',
      // Only while a conversation is open: at the end of its toolbar.
      findAnchor: () => {
        if (!findOpenThread()) return null;
        const toolbar = firstVisible(GMAIL_SELECTORS.toolbar);
        if (!toolbar) {
          if (!warnedNoToolbar) console.warn('[send-to-notebooklm] Email is open but Gmail toolbar not found');
          warnedNoToolbar = true;
          return null;
        }
        const row = toolbar.querySelector(GMAIL_SELECTORS.toolbarRow) ?? toolbar;
        return { parent: row, alignWith: firstVisible(GMAIL_SELECTORS.toolbarButton, row) };
      },
      onClick: () => {
        const thread = findOpenThread();
        if (!thread) return;
        openPicker({
          itemLabel: `Email · ${thread.subject}`,
          accountHint: thread.account,
          choices: [
            { id: 'message', label: 'This message' },
            { id: 'thread', label: 'Whole thread' },
          ],
          defaultChoice: 'thread',
          onSend: async (notebook, choice) => {
            const { title, content } = await getEmailContent(thread, (choice ?? 'thread') as GmailScope);
            await callBackground('addSource', {
              account: thread.account,
              notebookId: notebook.id,
              source: { kind: 'text', title, content },
            });
          },
        });
      },
    });
  },
});
