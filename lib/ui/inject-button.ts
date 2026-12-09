import type { ContentScriptContext } from 'wxt/utils/content-script-context';
import { BUTTON_CSS } from './styles';
import { GLYPH_PATH, svg } from './icons';

/** Where to put the button: inside `parent`, before `before` (or at the end), or floating. */
export type Anchor =
  | {
      parent: Element;
      before?: Node | null;
      size?: number;
      expand?: 'left' | 'right';
      /** One of the app's own toolbar buttons: ours matches its height and vertical centre. */
      alignWith?: Element | null;
    }
  | { floating: true; position?: Partial<Pick<CSSStyleDeclaration, 'top' | 'right' | 'bottom' | 'left'>> };

export interface ButtonOptions {
  /** Unique per app, e.g. "gmail". */
  id: string;
  /** Shown when the button expands on hover. */
  label?: string;
  /** Called on every DOM change (throttled). Return null when the button shouldn't show. */
  findAnchor: () => Anchor | null;
  onClick: (button: ButtonHandle) => void | Promise<void>;
}

export interface ButtonHandle {
  host: HTMLElement;
  setBusy(busy: boolean): void;
}

const ATTR = 'data-send-to-notebooklm';

/** Shadow-root contents of the button (exported for the visual preview). */
export function buttonMarkup(label = 'Send to Gemini Notebook'): string {
  return `
    <style>${BUTTON_CSS}</style>
    <button type="button" aria-label="${label}"><span class="badge">${svg(GLYPH_PATH)}</span><span class="label">${label}</span></button>`;
}

function createButton(opts: ButtonOptions, anchor: Anchor): ButtonHandle {
  const host = document.createElement('span');
  host.setAttribute(ATTR, opts.id);
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = buttonMarkup(opts.label);

  if ('floating' in anchor) {
    host.setAttribute('variant', 'pill');
    Object.assign(host.style, {
      position: 'fixed',
      zIndex: '2147483645',
      ...(anchor.position ?? { right: '24px', bottom: '24px' }),
    });
  } else {
    host.style.margin = '0 2px';
    if (anchor.expand) host.setAttribute('expand', anchor.expand);
    if (anchor.size) host.style.setProperty('--stn-size', `${anchor.size}px`);
  }

  const button = root.querySelector('button')!;
  const handle: ButtonHandle = {
    host,
    setBusy: (busy) => button.setAttribute('aria-busy', String(busy)),
  };
  button.addEventListener('click', (event) => {
    // Gmail and Drive react to clicks inside their toolbars; keep ours to ourselves.
    event.stopPropagation();
    event.preventDefault();
    void opts.onClick(handle);
  });
  // Stop Google's keyboard shortcuts firing while the button has focus.
  button.addEventListener('keydown', (event) => event.stopPropagation());
  return handle;
}

/**
 * Keep one button on the page wherever `findAnchor` says. Workspace apps are
 * single-page apps that rebuild their toolbars constantly, so this re-checks on
 * every DOM change (throttled) and re-inserts the button when it goes missing.
 */
export function keepButtonInjected(ctx: ContentScriptContext, opts: ButtonOptions): void {
  let scheduled = false;

  const sync = () => {
    scheduled = false;
    if (ctx.isInvalid) return;
    const existing = document.querySelector<HTMLElement>(`[${ATTR}="${opts.id}"]`);
    const anchor = opts.findAnchor();

    if (!anchor) {
      existing?.remove();
      return;
    }
    if ('floating' in anchor) {
      if (existing?.parentElement === document.body) return;
      existing?.remove();
      document.body.append(createButton(opts, anchor).host);
      return;
    }
    let host = existing;
    if (!host || host.parentElement !== anchor.parent) {
      existing?.remove();
      host = createButton(opts, anchor).host;
      anchor.parent.insertBefore(host, anchor.before ?? null);
    }
    if (anchor.alignWith) alignTo(host, anchor.alignWith);
  };

  const schedule = () => {
    if (scheduled) return;
    scheduled = true;
    ctx.setTimeout(sync, 250);
  };

  const observer = new MutationObserver(schedule);
  observer.observe(document.body, { childList: true, subtree: true });
  ctx.addEventListener(window, 'wxt:locationchange', schedule);
  ctx.onInvalidated(() => {
    observer.disconnect();
    document.querySelectorAll(`[${ATTR}="${opts.id}"]`).forEach((el) => el.remove());
  });
  sync();
}

/**
 * Match a neighbouring toolbar button: same height (within sane limits) and the same
 * vertical centre. Measuring beats hard-coded offsets because each app lines up its
 * toolbar differently (Gmail aligns inline-blocks on their bottom edge, for example).
 * Changing the host's style doesn't trigger the childList observer, so this can't loop.
 */
function alignTo(host: HTMLElement, ref: Element): void {
  const r = ref.getBoundingClientRect();
  if (!r.height) return; // not laid out yet; the next sync will retry
  const size = Math.round(r.height);
  if (size >= 28 && size <= 48 && host.style.getPropertyValue('--stn-size') !== `${size}px`) {
    host.style.setProperty('--stn-size', `${size}px`);
  }
  const h = host.getBoundingClientRect();
  const delta = r.top + r.height / 2 - (h.top + h.height / 2);
  if (Math.abs(delta) >= 0.5) host.style.top = `${(parseFloat(host.style.top) || 0) + delta}px`;
}

/** True when the element is rendered and takes up space (Gmail keeps hidden copies of toolbars). */
export function isVisible(el: Element | null | undefined): el is HTMLElement {
  if (!el || !(el instanceof HTMLElement)) return false;
  if (el.closest(`[${ATTR}]`)) return false;
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

export function firstVisible<T extends Element>(selector: string, root: ParentNode = document): T | null {
  for (const el of root.querySelectorAll<T>(selector)) if (isVisible(el)) return el;
  return null;
}
