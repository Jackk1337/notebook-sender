/**
 * Gemini Notebook's private "batchexecute" RPC IDs and request layouts.
 *
 * Gemini Notebook has no public API for consumer accounts, so these mirror what its
 * own web app sends. They come from the open-source notebooklm-py project
 * (github.com/teng-lin/notebooklm-py, src/notebooklm/_web/…) and can change
 * whenever Google ships a new Gemini Notebook build.
 *
 * If something breaks: open notebook.google.com, DevTools → Network, filter
 * "batchexecute", do the action by hand, and compare the `rpcids=` value and the
 * `f.req` body with what is here. Everything Google-specific lives in this file.
 */

/**
 * Gemini Notebook's web address, tried in order. In late 2026 Google moved it from
 * notebooklm.google.com to notebook.google.com (the "Gemini Notebook" rename);
 * the old address now 301-redirects. Both are kept in case that changes again.
 */
export const NOTEBOOKLM_ORIGINS = ['https://notebook.google.com', 'https://notebooklm.google.com'] as const;
export const NOTEBOOKLM_ORIGIN = NOTEBOOKLM_ORIGINS[0];
export const BATCHEXECUTE_PATH = '/_/LabsTailwindUi/data/batchexecute';

export const RPC = {
  listNotebooks: 'wXbhsf',
  createNotebook: 'CCqFvf',
  addSource: 'izAoDd',
} as const;

/** Shared request-context block sent with create/add-source calls. */
const templateBlock = () => [2, null, null, [1, null, null, null, null, null, null, null, null, null, [1]]];

/** The older flat request-context tail. Drive adds still use it in notebooklm-py. */
const legacyTail = () => [[2], [1, null, null, null, null, null, null, null, null, null, [1]]];

export const params = {
  listNotebooks: () => [null, 1, null, [2]],

  createNotebook: (title: string) => [title, null, null, templateBlock()],

  addText: (notebookId: string, title: string, content: string) => [
    [[null, [title, content], null, 2, null, null, null, null, null, null, 1]],
    notebookId,
    templateBlock(),
  ],

  addUrl: (notebookId: string, url: string) => [
    [[null, null, [url], null, null, null, null, null, null, null, 1]],
    notebookId,
    templateBlock(),
  ],

  addYouTube: (notebookId: string, url: string) => [
    [[null, null, null, null, null, null, null, [url], null, null, 1]],
    notebookId,
    templateBlock(),
  ],

  /** Two variants: the legacy tail first (known to work), then the newer block. */
  addDriveVariants: (notebookId: string, fileId: string, mimeType: string, title: string) => {
    const spec = [[fileId, mimeType, 1, title], null, null, null, null, null, null, null, null, null, 1];
    return [
      [[spec], notebookId, ...legacyTail()],
      [[spec], notebookId, templateBlock()],
    ];
  },
};

/**
 * Where fields sit in a notebook ("Project") row from listNotebooks / createNotebook.
 * row[0] title, row[1] sources (array or null), row[2] id, row[3] emoji.
 */
export const PROJECT_ROW = { title: 0, sources: 1, id: 2, emoji: 3 } as const;

/** Drive MIME types Gemini Notebook accepts as Drive sources. */
export const DRIVE_MIME = {
  document: 'application/vnd.google-apps.document',
  presentation: 'application/vnd.google-apps.presentation',
  spreadsheet: 'application/vnd.google-apps.spreadsheet',
  pdf: 'application/pdf',
} as const;

export const SUPPORTED_DRIVE_MIMES: readonly string[] = Object.values(DRIVE_MIME);
