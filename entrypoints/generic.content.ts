import { defineContentScript } from 'wxt/utils/define-content-script';
import { extractPageText } from '@/lib/extract/page';

/**
 * Injected only when you use the toolbar popup (activeTab + scripting), never
 * automatically. Returns the page's readable text to the popup.
 */
export default defineContentScript({
  registration: 'runtime',
  main() {
    return extractPageText();
  },
});
