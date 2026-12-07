import { render } from 'preact';
import { browser } from 'wxt/browser';
import type { Notebook } from '../types';
import { Picker, type PickerProps } from './Picker';
import { PICKER_CSS } from './styles';
import { showToast } from './toast';

export type OpenPickerOptions = Omit<PickerProps, 'onClose' | 'onDone' | 'embedded'>;

/** Open the notebook picker as a dialog over the current Google page. */
export function openPicker(options: OpenPickerOptions): void {
  if (!isExtensionAlive()) {
    showToast('Notebook Sender was updated. Refresh this page to use it.', { error: true });
    return;
  }
  document.querySelector('[data-send-to-notebooklm-picker]')?.remove();

  const host = document.createElement('div');
  host.setAttribute('data-send-to-notebooklm-picker', '');
  const root = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = PICKER_CSS;
  const mount = document.createElement('div');
  root.append(style, mount);
  document.body.append(host);

  const close = () => {
    render(null, mount);
    host.remove();
  };
  const done = (notebook: Notebook, note?: string) => {
    close();
    showToast(`Added to “${notebook.title}”${note ? `. ${note}` : ''}`);
  };

  render(<Picker {...options} onClose={close} onDone={done} />, mount);
}

/**
 * After the extension is reloaded or updated, scripts already running in open tabs
 * are cut off: chrome.runtime.id disappears and every extension call throws
 * "Extension context invalidated". Only refreshing the page fixes it.
 */
export function isExtensionAlive(): boolean {
  try {
    return !!browser.runtime?.id;
  } catch {
    return false;
  }
}
