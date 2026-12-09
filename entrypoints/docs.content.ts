import { defineContentScript } from 'wxt/utils/define-content-script';
import { activeSheetName, docsTitle, exportUrl, KIND_LABEL, parseDocsUrl } from '@/lib/extract/docs';
import { callBackground } from '@/lib/messages';
import { firstVisible, keepButtonInjected } from '@/lib/ui/inject-button';
import { openPicker } from '@/lib/ui/open-picker';
import { NlmError } from '@/lib/types';

/** The Share button in the Docs, Sheets and Slides top bar; ours goes just before it. */
const SHARE_BUTTON = '#docs-titlebar-share-client-button';

export default defineContentScript({
  matches: [
    'https://docs.google.com/document/*',
    'https://docs.google.com/presentation/*',
    'https://docs.google.com/spreadsheets/*',
  ],
  main(ctx) {
    keepButtonInjected(ctx, {
      id: 'docs',
      findAnchor: () => {
        if (!parseDocsUrl(location.href)) return null;
        const share = firstVisible(SHARE_BUTTON);
        if (!share?.parentElement) return null;
        // Share is on our right, so grow leftwards over the empty title-bar space.
        return { parent: share.parentElement, before: share, size: 40, expand: 'left' };
      },
      onClick: () => {
        const file = parseDocsUrl(location.href);
        if (!file) return;
        const title = docsTitle();
        openPicker({
          itemLabel: `${KIND_LABEL[file.kind]} · ${title}`,
          accountHint: file.account,
          onSend: async (notebook) => {
            // First choice: a real Drive source, which Gemini Notebook can re-sync later.
            try {
              await callBackground('addSource', {
                account: file.account,
                notebookId: notebook.id,
                source: { kind: 'drive', fileId: file.fileId, mimeType: file.mimeType, title },
              });
              return;
            } catch (err) {
              if (err instanceof NlmError && (err.code === 'auth' || err.code === 'limit')) throw err;
            }

            // Fallback: export as text/CSV (same origin, so the page's cookies apply) and add a copy.
            const res = await fetch(exportUrl(file), { credentials: 'include' }).catch(() => null);
            if (!res?.ok) throw new Error("Gemini Notebook couldn't add this file, and it couldn't be exported as text.");
            const content = (await res.text()).trim();
            if (!content) throw new Error('This file looks empty.');
            const sheet = file.kind === 'spreadsheets' ? activeSheetName() : null;
            await callBackground('addSource', {
              account: file.account,
              notebookId: notebook.id,
              source: { kind: 'text', title: sheet ? `${title} – ${sheet}` : title, content },
            });
            return "Added as a text copy, so it won't sync with the file";
          },
        });
      },
    });
  },
});
