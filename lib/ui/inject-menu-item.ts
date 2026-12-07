import type { ContentScriptContext } from 'wxt/utils/content-script-context';
import { GLYPH_PATH } from './icons';
import { isVisible } from './inject-button';

const ATTR = 'data-send-to-notebooklm-item';

/** "More actions" / "More options" buttons that open a per-item menu. */
const MORE_BUTTON = /^more (actions|options)/i;

export interface MenuItemOptions<T> {
  id: string;
  label: string;
  /** Called when a "More actions" button is pressed. Return what the menu is about, or null to ignore. */
  matchTrigger: (button: Element) => T | null;
  /** Put ours after the first item whose text matches this (e.g. /^forward/i). Default: first. */
  insertAfter?: RegExp;
  onSelect: (context: T) => void;
}

function labelOf(el: Element): string {
  return el.getAttribute('aria-label') ?? el.getAttribute('data-tooltip') ?? el.getAttribute('title') ?? '';
}

/** Our icon: the same blue tile as the toolbar button, sized for a menu row. */
function menuIcon(): HTMLElement {
  const tile = document.createElement('span');
  Object.assign(tile.style, {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '20px',
    height: '20px',
    borderRadius: '6px',
    background: '#0b57d0',
    flex: 'none',
  });
  tile.innerHTML = `<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" style="fill:#fff"><path d="${GLYPH_PATH}"/></svg>`;
  return tile;
}

/** Strip Google's behaviour hooks from a cloned menu item, keeping only its look (classes). */
function sanitize(root: Element): void {
  for (const node of [root, ...root.querySelectorAll('*')]) {
    for (const attr of [...node.attributes]) {
      if (/^(js|data-|on)|^(id|aria-checked|aria-selected|aria-disabled|aria-describedby|href)$/.test(attr.name)) {
        node.removeAttribute(attr.name);
      }
    }
  }
}

/** Build our item by cloning one of the menu's own items, so it inherits Google's styling. */
function buildItem(template: Element, label: string): HTMLElement {
  const item = template.cloneNode(true) as HTMLElement;
  sanitize(item);
  item.setAttribute('role', 'menuitem');
  item.setAttribute('aria-label', label);
  item.setAttribute('tabindex', '-1');

  // Swap the icon (an <svg>, <img> or icon-font ligature) for ours.
  const icon = item.querySelector('svg, img, i, [class*="icon" i], [class*="symbol" i]');
  icon?.replaceWith(menuIcon());

  // The longest piece of text is the label; anything else (shortcut hints…) goes.
  const walker = document.createTreeWalker(item, NodeFilter.SHOW_TEXT);
  const texts: Text[] = [];
  while (walker.nextNode()) if (walker.currentNode.textContent?.trim()) texts.push(walker.currentNode as Text);
  texts.sort((a, b) => (b.textContent?.length ?? 0) - (a.textContent?.length ?? 0));
  texts.forEach((t, i) => (t.textContent = i === 0 ? label : ''));
  if (!texts.length) item.append(label);
  return item;
}

/** Close a Google menu the way a user would: Escape. Closure reads keyCode, so set it explicitly. */
function closeMenu(menu: Element): void {
  const event = new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true });
  Object.defineProperty(event, 'keyCode', { get: () => 27 });
  Object.defineProperty(event, 'which', { get: () => 27 });
  (menu.querySelector('[role="menuitem"]') ?? menu).dispatchEvent(event);
  if (isVisible(menu)) document.body.dispatchEvent(event);
}

/**
 * Add an item to Google's per-item "More actions" menus. We remember which
 * thing's ⋮ button was pressed, then add our item when its menu appears.
 */
export function addToGoogleMenus<T>(ctx: ContentScriptContext, opts: MenuItemOptions<T>): void {
  let pending: { context: T; at: number } | null = null;

  const onTrigger = (event: Event) => {
    const button = (event.target as Element | null)?.closest?.('[role="button"], button');
    if (!button || !MORE_BUTTON.test(labelOf(button))) return;
    if (event instanceof KeyboardEvent && event.key !== 'Enter' && event.key !== ' ') return;
    const context = opts.matchTrigger(button);
    pending = context ? { context, at: Date.now() } : null;
  };
  ctx.addEventListener(document, 'pointerdown', onTrigger, { capture: true });
  ctx.addEventListener(document, 'keydown', onTrigger, { capture: true });

  const inject = () => {
    if (ctx.isInvalid) return observer.disconnect();
    if (!pending || Date.now() - pending.at > 3000) return;
    const menu = [...document.querySelectorAll('[role="menu"]')].find(isVisible);
    if (!menu || menu.querySelector(`[${ATTR}]`)) return;
    const items = [...menu.querySelectorAll('[role="menuitem"]')];
    const template = items.find(isVisible);
    if (!template) return;

    const { context } = pending;
    const item = buildItem(template, opts.label);
    item.setAttribute(ATTR, opts.id);
    const select = (event: Event) => {
      event.preventDefault();
      event.stopImmediatePropagation();
      closeMenu(menu);
      opts.onSelect(context);
    };
    item.addEventListener('click', select, { capture: true });
    item.addEventListener('keydown', (e) => (e.key === 'Enter' || e.key === ' ') && select(e), { capture: true });
    // Google's menus act on mousedown/mouseup too; keep them from seeing ours.
    for (const type of ['mousedown', 'mouseup', 'pointerdown', 'pointerup']) {
      item.addEventListener(type, (e) => e.stopPropagation(), { capture: true });
    }

    const after = opts.insertAfter && items.find((el) => opts.insertAfter!.test(el.textContent?.trim() ?? ''));
    if (after) after.after(item);
    else template.before(item);
  };

  let scheduled = false;
  const observer = new MutationObserver(() => {
    if (scheduled || !pending) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      inject();
    });
  });
  observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class', 'aria-hidden'] });
  ctx.onInvalidated(() => observer.disconnect());
}
