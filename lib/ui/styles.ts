/**
 * Styles for UI injected into Google's pages. They live inside a Shadow DOM, so
 * Google's CSS can't reach them and they can't leak out. Colours and shapes follow
 * Google's Material 3 look so the button and picker feel native. Google Sans is
 * already loaded by Workspace pages, and @font-face works across shadow roots.
 */

const FONT = `"Google Sans Text", "Google Sans", Roboto, Arial, sans-serif`;

const TOKENS = `
  :host {
    --stn-surface: #ffffff;
    --stn-surface-container: #f0f4f9;
    --stn-surface-hover: rgba(68, 71, 70, 0.08);
    --stn-surface-press: rgba(68, 71, 70, 0.12);
    --stn-on-surface: #1f1f1f;
    --stn-on-surface-variant: #444746;
    --stn-outline: #c4c7c5;
    --stn-primary: #0b57d0;
    --stn-on-primary: #ffffff;
    --stn-primary-container: #d3e3fd;
    --stn-on-primary-container: #041e49;
    --stn-error: #b3261e;
    --stn-error-container: #f9dedc;
    --stn-tooltip-bg: #3c4043;
    --stn-snackbar-bg: #303030;
    --stn-snackbar-fg: #f2f2f2;
    --stn-snackbar-action: #a8c7fa;
    font-family: ${FONT};
  }
  @media (prefers-color-scheme: dark) {
    :host {
      --stn-surface: #1f1f1f;
      --stn-surface-container: #282a2c;
      --stn-surface-hover: rgba(227, 227, 227, 0.08);
      --stn-surface-press: rgba(227, 227, 227, 0.12);
      --stn-on-surface: #e3e3e3;
      --stn-on-surface-variant: #c4c7c5;
      --stn-outline: #444746;
      --stn-primary: #a8c7fa;
      --stn-on-primary: #062e6f;
      --stn-primary-container: #0842a0;
      --stn-on-primary-container: #d3e3fd;
      --stn-error: #f2b8b5;
      --stn-error-container: #8c1d18;
      --stn-tooltip-bg: #e3e3e3;
    }
  }
`;

/** Round icon button, matching Workspace toolbar buttons (40px, circular hover state). */
/**
 * Toolbar button. At rest: a 40px circle holding a small blue tile with a white glyph,
 * so it stands out from Google's grey icons. On hover/focus it slides out into a pill
 * reading "Send to Gemini Notebook". The host keeps its 40px slot in Google's toolbar
 * and the button is positioned over it, so expanding never pushes Google's buttons around.
 * expand="left" grows leftwards (for spots with something on the right, e.g. next to Share).
 */
export const BUTTON_CSS = `
  ${TOKENS}
  :host {
    display: inline-flex; vertical-align: middle; position: relative; flex: none;
    width: var(--stn-size, 40px); height: var(--stn-size, 40px);
  }
  button {
    all: unset;
    box-sizing: border-box;
    position: absolute; top: 0; left: 0;
    height: var(--stn-size, 40px);
    max-width: var(--stn-size, 40px);
    padding: 0 calc((var(--stn-size, 40px) - 24px) / 2);
    border-radius: calc(var(--stn-size, 40px) / 2);
    display: inline-flex; align-items: center; gap: 10px;
    overflow: hidden; white-space: nowrap;
    color: var(--stn-on-primary-container);
    cursor: pointer;
    transition: max-width 240ms cubic-bezier(0.2, 0, 0, 1), background-color 150ms, box-shadow 150ms;
  }
  :host([expand="left"]) button { left: auto; right: 0; flex-direction: row-reverse; }
  button:hover, button:focus-visible {
    max-width: 300px;
    background: var(--stn-primary-container);
    box-shadow: 0 1px 2px rgba(0,0,0,.2), 0 2px 6px 1px rgba(0,0,0,.1);
    z-index: 2147483000;
  }
  button:active { filter: brightness(0.96); }
  button:focus-visible { outline: 2px solid var(--stn-primary); outline-offset: 1px; }
  button[aria-busy="true"] { pointer-events: none; opacity: 0.6; }

  .badge {
    flex: none;
    width: 24px; height: 24px; border-radius: 7px;
    background: var(--stn-primary); color: var(--stn-on-primary);
    display: inline-flex; align-items: center; justify-content: center;
    box-shadow: 0 1px 2px rgba(0,0,0,.2);
  }
  .badge svg { width: 16px; height: 16px; fill: currentColor; }

  .label {
    font: 500 14px/20px ${FONT}; letter-spacing: 0.1px;
    padding-right: 6px;
    opacity: 0; transition: opacity 120ms;
  }
  :host([expand="left"]) .label { padding: 0 0 0 6px; }
  button:hover .label, button:focus-visible .label { opacity: 1; transition-delay: 60ms; }

  /* Floating fallback: always-expanded pill (used when no toolbar spot is found). */
  :host([variant="pill"]) { width: auto; height: auto; }
  :host([variant="pill"]) button {
    position: static; max-width: none; height: 56px;
    padding: 0 20px 0 16px; border-radius: 16px;
    background: var(--stn-primary-container);
    box-shadow: 0 1px 3px rgba(0,0,0,.3), 0 4px 8px 3px rgba(0,0,0,.15);
  }
  :host([variant="pill"]) .label { opacity: 1; padding: 0; }
`;

export const PICKER_CSS = `
  ${TOKENS}
  * { box-sizing: border-box; }
  .scrim {
    position: fixed; inset: 0;
    background: rgba(0, 0, 0, 0.32);
    display: flex; align-items: center; justify-content: center;
    z-index: 2147483646;
    animation: fade 150ms ease-out;
  }
  .dialog {
    width: min(420px, calc(100vw - 32px));
    max-height: min(600px, calc(100vh - 48px));
    background: var(--stn-surface);
    color: var(--stn-on-surface);
    border-radius: 28px;
    box-shadow: 0 4px 8px 3px rgba(0,0,0,.15), 0 1px 3px rgba(0,0,0,.3);
    display: flex; flex-direction: column;
    overflow: hidden;
    animation: rise 200ms cubic-bezier(0.2, 0, 0, 1);
  }
  :host([embedded]) .dialog {
    width: 100%; max-height: none; height: 100%;
    border-radius: 0; box-shadow: none; animation: none;
  }
  @keyframes fade { from { opacity: 0 } }
  @keyframes rise { from { opacity: 0; transform: translateY(8px) scale(0.98) } }

  header { padding: 20px 24px 12px; display: flex; gap: 12px; align-items: flex-start; }
  /* Only the notebook list may shrink when the dialog is short; everything else keeps its height. */
  header, .segmented, .search, .banner, footer { flex: none; }
  header .glyph {
    flex: none; width: 36px; height: 36px; border-radius: 50%;
    background: var(--stn-primary-container); color: var(--stn-on-primary-container);
    display: flex; align-items: center; justify-content: center;
  }
  header .glyph svg { width: 20px; height: 20px; fill: currentColor; }
  header .text { min-width: 0; flex: 1; }
  h2 { margin: 0; font: 400 22px/28px "Google Sans", ${FONT}; }
  .subtitle {
    margin-top: 2px; color: var(--stn-on-surface-variant);
    font: 400 14px/20px ${FONT};
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  }
  .close {
    all: unset; cursor: pointer; width: 40px; height: 40px; margin: -6px -10px 0 0;
    border-radius: 50%; display: flex; align-items: center; justify-content: center;
    color: var(--stn-on-surface-variant); flex: none;
  }
  .close:hover { background: var(--stn-surface-hover); }
  .close svg { width: 20px; height: 20px; fill: currentColor; }

  /* Segmented buttons for "This message / Whole thread" style choices. */
  .segmented { display: flex; margin: 0 24px 12px; border: 1px solid var(--stn-outline); border-radius: 20px; overflow: hidden; }
  .segmented button {
    all: unset; flex: 1; text-align: center; cursor: pointer;
    height: 40px; font: 500 14px/40px ${FONT}; color: var(--stn-on-surface);
    display: flex; align-items: center; justify-content: center; gap: 6px;
  }
  .segmented button + button { border-left: 1px solid var(--stn-outline); }
  .segmented button[aria-pressed="true"] { background: var(--stn-primary-container); color: var(--stn-on-primary-container); }
  .segmented button:hover:not([aria-pressed="true"]) { background: var(--stn-surface-hover); }
  .segmented svg { width: 18px; height: 18px; fill: currentColor; }

  .search { margin: 0 24px 8px; position: relative; }
  .search svg { position: absolute; left: 14px; top: 12px; width: 20px; height: 20px; fill: var(--stn-on-surface-variant); }
  .search input {
    width: 100%; height: 44px; border: none; outline: none;
    border-radius: 22px; padding: 0 16px 0 44px;
    background: var(--stn-surface-container); color: var(--stn-on-surface);
    font: 400 16px/24px ${FONT};
  }
  .search input:focus { box-shadow: inset 0 0 0 2px var(--stn-primary); }

  .list { overflow-y: auto; flex: 1; padding: 4px 12px 8px; min-height: 120px; }
  .section { padding: 12px 12px 4px; font: 500 12px/16px ${FONT}; letter-spacing: 0.5px; color: var(--stn-on-surface-variant); }
  .item {
    all: unset; box-sizing: border-box; width: 100%; cursor: pointer;
    display: flex; align-items: center; gap: 12px;
    min-height: 52px; padding: 6px 12px; border-radius: 12px;
  }
  .item:hover, .item:focus-visible { background: var(--stn-surface-hover); }
  .item[aria-busy="true"] { background: var(--stn-primary-container); }
  .item .emoji {
    flex: none; width: 36px; height: 36px; border-radius: 10px;
    background: var(--stn-surface-container);
    display: flex; align-items: center; justify-content: center; font-size: 18px;
  }
  .item .meta { min-width: 0; flex: 1; }
  .item .title { font: 400 15px/20px ${FONT}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .item .count { font: 400 12px/16px ${FONT}; color: var(--stn-on-surface-variant); }

  .state { padding: 24px; text-align: center; color: var(--stn-on-surface-variant); font: 400 14px/20px ${FONT}; }
  .banner {
    margin: 4px 24px 8px; padding: 12px 16px; border-radius: 12px;
    background: var(--stn-error-container); color: var(--stn-on-surface);
    font: 400 14px/20px ${FONT};
  }
  .banner a, .state a { color: var(--stn-primary); font-weight: 500; }

  footer { padding: 8px 16px 16px; border-top: 1px solid var(--stn-outline); display: flex; gap: 8px; align-items: center; }
  .text-btn {
    all: unset; cursor: pointer; height: 40px; padding: 0 16px 0 12px; border-radius: 20px;
    display: inline-flex; align-items: center; gap: 8px;
    color: var(--stn-primary); font: 500 14px/20px ${FONT};
  }
  .text-btn:hover { background: var(--stn-surface-hover); }
  .text-btn svg { width: 18px; height: 18px; fill: currentColor; }
  .filled-btn {
    all: unset; cursor: pointer; height: 40px; padding: 0 24px; border-radius: 20px;
    background: var(--stn-primary); color: var(--stn-on-primary); font: 500 14px/40px ${FONT};
  }
  .filled-btn[disabled] { opacity: 0.38; pointer-events: none; }
  .new-input {
    flex: 1; height: 40px; border: 1px solid var(--stn-outline); border-radius: 8px;
    padding: 0 12px; background: transparent; color: var(--stn-on-surface);
    font: 400 14px/20px ${FONT}; outline: none;
  }
  .new-input:focus { border: 2px solid var(--stn-primary); padding: 0 11px; }

  .spinner {
    width: 20px; height: 20px; flex: none;
    border: 2.5px solid var(--stn-primary); border-right-color: transparent; border-radius: 50%;
    animation: spin 0.8s linear infinite;
  }
  @keyframes spin { to { transform: rotate(360deg) } }
`;

export const TOAST_CSS = `
  ${TOKENS}
  .snackbar {
    position: fixed; left: 24px; bottom: 24px; z-index: 2147483647;
    min-width: 288px; max-width: 560px;
    background: var(--stn-snackbar-bg); color: var(--stn-snackbar-fg);
    border-radius: 4px; padding: 14px 16px;
    font: 400 14px/20px ${FONT}; letter-spacing: 0.25px;
    box-shadow: 0 3px 5px -1px rgba(0,0,0,.2), 0 6px 10px rgba(0,0,0,.14), 0 1px 18px rgba(0,0,0,.12);
    display: flex; align-items: center; gap: 12px;
    animation: in 200ms cubic-bezier(0.2, 0, 0, 1);
  }
  .snackbar.error { background: var(--stn-error-container); color: var(--stn-on-surface); }
  .snackbar .msg { flex: 1; }
  .snackbar a { color: var(--stn-snackbar-action); font-weight: 500; text-decoration: none; cursor: pointer; }
  .snackbar.leaving { opacity: 0; transform: translateY(8px); transition: all 150ms; }
  @keyframes in { from { opacity: 0; transform: translateY(8px) } }
`;
