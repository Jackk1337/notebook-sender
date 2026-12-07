import { DRIVE_MIME } from '../notebooklm/rpc-ids';
import { accountHintFromUrl } from '../storage';

export type DocsKind = 'document' | 'presentation' | 'spreadsheets';

export interface DocsFile {
  kind: DocsKind;
  fileId: string;
  mimeType: string;
  /** Current sheet tab (Sheets only). */
  gid?: string;
  account?: string;
}

const MIME_BY_KIND: Record<DocsKind, string> = {
  document: DRIVE_MIME.document,
  presentation: DRIVE_MIME.presentation,
  spreadsheets: DRIVE_MIME.spreadsheet,
};

export const KIND_LABEL: Record<DocsKind, string> = {
  document: 'Doc',
  presentation: 'Slides',
  spreadsheets: 'Sheet',
};

/** Parse docs.google.com/{document|presentation|spreadsheets}/(u/N/)d/{id}/… */
export function parseDocsUrl(href: string): DocsFile | null {
  const url = new URL(href);
  if (url.hostname !== 'docs.google.com') return null;
  const match = url.pathname.match(/^\/(document|presentation|spreadsheets)\/(?:u\/\d+\/)?d\/([a-zA-Z0-9_-]{10,})/);
  if (!match) return null;
  const kind = match[1] as DocsKind;
  const gid = kind === 'spreadsheets' ? (url.hash.match(/gid=(\d+)/)?.[1] ?? url.searchParams.get('gid') ?? undefined) : undefined;
  return { kind, fileId: match[2]!, mimeType: MIME_BY_KIND[kind], gid, account: accountHintFromUrl(href) };
}

/** Plain-text (or CSV) export URL, used when adding the file as a Drive source fails. */
export function exportUrl(file: DocsFile): string {
  const base = `https://docs.google.com/${file.kind}/d/${file.fileId}`;
  const auth = file.account ? `authuser=${file.account}` : '';
  switch (file.kind) {
    case 'document':
      return `${base}/export?format=txt${auth && `&${auth}`}`;
    case 'presentation':
      return `${base}/export/txt${auth && `?${auth}`}`;
    case 'spreadsheets':
      // /export?format=csv redirects to googleusercontent.com, which the page's CORS rules block.
      // The gviz endpoint answers directly from docs.google.com.
      return `${base}/gviz/tq?tqx=out:csv&gid=${file.gid ?? '0'}${auth && `&${auth}`}`;
  }
}

/** Title as shown in the editor, without the " - Google Docs" suffix. */
export function docsTitle(doc: Document = document): string {
  const input = doc.querySelector<HTMLInputElement>('.docs-title-input');
  const fromInput = input?.value?.trim();
  if (fromInput) return fromInput;
  return stripDocsSuffix(doc.title);
}

/** "Plan - Google Docs" → "Plan" */
export function stripDocsSuffix(title: string): string {
  return title.replace(/\s+-\s+Google (Docs|Sheets|Slides)$/, '').trim() || 'Untitled';
}

/** Name of the current sheet tab in Sheets (for the text fallback's title). */
export function activeSheetName(doc: Document = document): string | null {
  return doc.querySelector('.docs-sheet-active-tab .docs-sheet-tab-name')?.textContent?.trim() || null;
}
