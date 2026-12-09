import { defineConfig } from 'wxt';
import preact from '@preact/preset-vite';

// See https://wxt.dev/api/config.html
export default defineConfig({
  vite: () => ({ plugins: [preact()] }),
  // Don't launch a fresh, signed-out Chrome on `npm run dev`. Load .output/chrome-mv3-dev
  // into your normal Chrome instead, so you're signed in to Google and Gemini Notebook.
  webExt: { disabled: true },
  manifest: {
    name: 'Notebook Sender',
    short_name: 'Notebook Sender',
    description:
      'Send Gmail, Docs, Slides, Sheets, Drive files and web pages to Gemini Notebook. Not affiliated with Google.',
    homepage_url: 'https://github.com/Jackk1337/notebook-sender',
    permissions: [
      'storage',
      'activeTab',
      'scripting',
      'contextMenus',
      // Lets the background worker present itself to Gemini Notebook as Gemini Notebook's own page.
      'declarativeNetRequestWithHostAccess',
    ],
    host_permissions: [
      'https://notebook.google.com/*',
      'https://notebooklm.google.com/*',
      'https://mail.google.com/*',
      'https://docs.google.com/*',
      'https://drive.google.com/*',
      'https://chat.google.com/*',
    ],
    action: { default_title: 'Send to Gemini Notebook' },
  },
});
