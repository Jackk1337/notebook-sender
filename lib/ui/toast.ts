import { TOAST_CSS } from './styles';

let current: HTMLElement | null = null;

/** Google-style snackbar at the bottom-left of the page. */
export function showToast(message: string, opts: { error?: boolean; durationMs?: number } = {}): void {
  current?.remove();
  const host = document.createElement('div');
  const root = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = TOAST_CSS;
  const bar = document.createElement('div');
  bar.className = `snackbar${opts.error ? ' error' : ''}`;
  bar.setAttribute('role', 'status');
  const msg = document.createElement('span');
  msg.className = 'msg';
  msg.textContent = message;
  bar.append(msg);
  root.append(style, bar);
  document.body.append(host);
  current = host;

  window.setTimeout(() => {
    bar.classList.add('leaving');
    window.setTimeout(() => host.remove(), 200);
  }, opts.durationMs ?? 5000);
}
