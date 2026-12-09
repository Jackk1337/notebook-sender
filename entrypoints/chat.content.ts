import { defineContentScript } from 'wxt/utils/define-content-script';
import { findChatMessage, getChatContent, readMessage, threadSize } from '@/lib/extract/chat';
import { callBackground } from '@/lib/messages';
import { accountHintFromUrl } from '@/lib/storage';
import { addToGoogleMenus } from '@/lib/ui/inject-menu-item';
import { openPicker } from '@/lib/ui/open-picker';

export default defineContentScript({
  // Chat inside Gmail is an iframe from chat.google.com, so allFrames covers both.
  matches: ['https://chat.google.com/*'],
  allFrames: true,
  main(ctx) {
    console.info('[send-to-notebooklm] Chat script loaded');

    // "Send to Gemini Notebook" in each message's ⋮ (More actions) menu, below Forward.
    addToGoogleMenus(ctx, {
      id: 'chat-message',
      label: 'Send to Gemini Notebook',
      insertAfter: /^forward/i,
      matchTrigger: findChatMessage,
      onSelect: (ref) => {
        const account = accountHintFromUrl(location.href);
        const inThread = threadSize(ref) > 1;
        const msg = readMessage(ref.container);
        const preview = msg.text.split('\n')[0]?.slice(0, 80) || 'Message';
        openPicker({
          itemLabel: `Chat · ${msg.sender ? `${msg.sender}: ` : ''}${preview}`,
          accountHint: account,
          choices: inThread
            ? [
                { id: 'message', label: 'This message' },
                { id: 'thread', label: `Whole thread (${threadSize(ref)})` },
              ]
            : undefined,
          defaultChoice: 'message',
          onSend: async (notebook, choice) => {
            const { title, content } = getChatContent(ref, choice === 'thread' ? 'thread' : 'message');
            await callBackground('addSource', {
              account,
              notebookId: notebook.id,
              source: { kind: 'text', title, content },
            });
          },
        });
      },
    });
  },
});
