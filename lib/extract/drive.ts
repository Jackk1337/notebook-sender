import { SUPPORTED_DRIVE_MIMES } from '../notebooklm/rpc-ids';

export interface DriveFile {
  fileId: string;
  mimeType: string | null;
  title: string;
}

/**
 * Drive page structure. Selected files in both list and grid view are elements
 * with a `data-id` and aria-selected="true". Their icon URL includes the MIME
 * type, e.g. …/type/application/vnd.google-apps.document.
 */
export const DRIVE_SELECTORS = {
  selected: '[data-id][aria-selected="true"]',
  /** Buttons that appear in Drive's selection action bar. */
  actionBarButton:
    '[aria-label^="Share"], [aria-label^="Download"], [aria-label^="Move to trash"], [aria-label^="Move to bin"], [aria-label^="Remove"]',
} as const;

const TYPE_LABEL_SUFFIX =
  /\s+(Google Docs|Google Sheets|Google Slides|PDF|Shared|Folder|Microsoft \w+|Image|Video|More info.*)$/i;

export function mimeFromIcon(el: Element): string | null {
  for (const img of el.querySelectorAll<HTMLImageElement>('img[src*="/type/"]')) {
    const match = img.src.match(/\/type\/([a-z0-9.+-]+\/[a-z0-9.+-]+)/i);
    if (match?.[1]) return decodeURIComponent(match[1]);
  }
  return null;
}

function fileTitle(el: Element): string {
  const labelled = el.querySelector('[data-tooltip]')?.getAttribute('data-tooltip');
  const raw = labelled || el.getAttribute('aria-label') || el.textContent || 'Untitled';
  let title = raw.trim().split('\n')[0] ?? '';
  // aria-labels look like "Budget Google Sheets Shared"; trim the trailing descriptors.
  for (let i = 0; i < 3; i++) title = title.replace(TYPE_LABEL_SUFFIX, '');
  return title.trim() || 'Untitled';
}

export function getSelectedDriveFiles(root: ParentNode = document): DriveFile[] {
  const seen = new Set<string>();
  const files: DriveFile[] = [];
  for (const el of root.querySelectorAll(DRIVE_SELECTORS.selected)) {
    const fileId = el.getAttribute('data-id');
    if (!fileId || seen.has(fileId)) continue;
    seen.add(fileId);
    files.push({ fileId, mimeType: mimeFromIcon(el), title: fileTitle(el) });
  }
  return files;
}

export function isSupportedDriveFile(file: DriveFile): file is DriveFile & { mimeType: string } {
  return !!file.mimeType && SUPPORTED_DRIVE_MIMES.includes(file.mimeType);
}
