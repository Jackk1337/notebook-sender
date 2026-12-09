/**
 * Notebook Sender's mark: a white "N" drawn with round strokes on a gradient tile.
 * Original artwork. The lavender-to-blue gradient nods to Gemini Notebook's colours
 * without copying Google's icon. The N is stroked, not filled: render it with
 * `glyphSvg()`, not `svg()`. Paths are on a 24×24 grid.
 */
export const GLYPH_N_PATH = 'M7 18V6l10 12V6';
export const GLYPH_STROKE_WIDTH = 2.4;

/** Brand gradient used for the tile behind the N (button, menu item, picker, app icon). */
export const BRAND_GRADIENT = 'linear-gradient(135deg, #a593ff 0%, #5aa9ff 50%, #2f6bff 100%)';

export function glyphSvg(size?: number): string {
  const dims = size ? ` width="${size}" height="${size}"` : '';
  return `<svg viewBox="0 0 24 24"${dims} aria-hidden="true" fill="none" stroke="currentColor" stroke-width="${GLYPH_STROKE_WIDTH}" stroke-linecap="round" stroke-linejoin="round"><path d="${GLYPH_N_PATH}"/></svg>`;
}

export const SEARCH_PATH =
  'M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5Zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14Z';

export const CLOSE_PATH =
  'M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12 19 6.41Z';

export const ADD_PATH = 'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2Z';

export const CHECK_PATH = 'M9 16.17 4.83 12l-1.42 1.42L9 19 21 7l-1.41-1.41L9 16.17Z';

export function svg(path: string): string {
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
}
