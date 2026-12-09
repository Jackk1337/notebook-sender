import { defineContentScript } from 'wxt/utils/define-content-script';
import { DRIVE_SELECTORS, getSelectedDriveFiles, isSupportedDriveFile } from '@/lib/extract/drive';
import { callBackground } from '@/lib/messages';
import { accountHintFromUrl } from '@/lib/storage';
import { NlmError } from '@/lib/types';
import { firstVisible, keepButtonInjected, type Anchor } from '@/lib/ui/inject-button';
import { openPicker } from '@/lib/ui/open-picker';
import { showToast } from '@/lib/ui/toast';

/** The "N selected" bar's clear button; the action bar is around it. */
const CLEAR_SELECTION = '[aria-label="Clear selection"], [aria-label^="Deselect"]';

function findActionBarAnchor(): Anchor | null {
  if (getSelectedDriveFiles().length === 0) return null;
  const clear = firstVisible(CLEAR_SELECTION);
  const bar = clear?.closest('[role="toolbar"]') ?? clear?.parentElement?.parentElement;
  const firstAction = bar ? firstVisible(DRIVE_SELECTORS.actionBarButton, bar) : null;
  if (firstAction?.parentElement) {
    return { parent: firstAction.parentElement, before: firstAction, size: 40, alignWith: firstAction };
  }
  return { floating: true };
}

export default defineContentScript({
  matches: ['https://drive.google.com/*'],
  main(ctx) {
    keepButtonInjected(ctx, {
      id: 'drive',
      findAnchor: findActionBarAnchor,
      onClick: () => {
        const selected = getSelectedDriveFiles();
        const supported = selected.filter(isSupportedDriveFile);
        const skipped = selected.length - supported.length;
        if (!supported.length) {
          showToast('Gemini Notebook can add Google Docs, Slides, Sheets and PDFs. None of the selected files are one of those.', {
            error: true,
          });
          return;
        }
        const account = accountHintFromUrl(location.href);
        openPicker({
          itemLabel: supported.length === 1 ? `File · ${supported[0]!.title}` : `${supported.length} files`,
          accountHint: account,
          onSend: async (notebook) => {
            let failed = 0;
            for (const file of supported) {
              try {
                await callBackground('addSource', {
                  account,
                  notebookId: notebook.id,
                  source: { kind: 'drive', fileId: file.fileId, mimeType: file.mimeType, title: file.title },
                });
              } catch (err) {
                if (err instanceof NlmError && (err.code === 'auth' || err.code === 'limit')) throw err;
                failed++;
              }
            }
            if (failed === supported.length) throw new Error("Gemini Notebook couldn't add the selected files.");
            const notes = [];
            if (failed) notes.push(`${failed} file${failed > 1 ? 's' : ''} couldn't be added`);
            if (skipped) notes.push(`${skipped} unsupported file${skipped > 1 ? 's were' : ' was'} skipped`);
            return notes.join(', ') || undefined;
          },
        });
      },
    });
  },
});
