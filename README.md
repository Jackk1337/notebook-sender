# Notebook Sender

**Works with Gemini Notebook (formerly NotebookLM).** A Chrome extension that adds a native-looking **Send to Gemini Notebook** button to Gmail, Google Docs, Slides, Sheets and Drive. Google Chat support is coming soon. On any other page, click the extension's toolbar icon.

Not affiliated with Google.

## How it works

| Where | What gets sent |
|---|---|
| **Gmail** (button in the open email's toolbar) | The latest message or the whole thread (you choose), as text |
| **Docs / Slides / Sheets** (button next to Share) | The file as a Google Drive source (stays linked). Falls back to a text copy |
| **Chat** (coming soon: "Send to Gemini Notebook" in a message's ⋮ menu) | That message, or its whole thread. In progress: sender names and the thread panel aren't read correctly yet |
| **Drive** (button in the selection bar) | Selected Docs, Slides, Sheets and PDFs as Drive sources |
| **YouTube** (toolbar icon) | The video |
| **Any web page** (toolbar icon) | The link (Gemini Notebook fetches it), or the page text if the link fails |
| **Selected text** (right-click) | The selection, as text |

Clicking the button opens a notebook picker with search, recent notebooks first, and a way to create a new notebook.

### Gemini Notebook has no public API

Consumer Gemini Notebook has no official API. The extension makes the same requests that notebooklm.google.com makes, using your signed-in session. **If Google changes Gemini Notebook, this can break.** Everything Google-specific is kept in a few places so it's quick to fix:

- `lib/notebooklm/rpc-ids.ts`: RPC IDs and request layouts. To check them, open Gemini Notebook (now at notebook.google.com), go to DevTools → Network, filter for `batchexecute`, do the action by hand, and compare.
- `GMAIL_SELECTORS`, `CHAT_SELECTORS` and `DRIVE_SELECTORS` in `lib/extract/*.ts`, plus `SHARE_BUTTON` in `entrypoints/docs.content.ts`: where each button goes.

## Project layout

```
entrypoints/
  background.ts          The only part that talks to Gemini Notebook
  popup/                 Toolbar popup (any website)
  gmail|docs|chat|drive.content.ts   One script per Google app: adds the button and reads content
  generic.content.ts     Reads a page's text; injected only when you use the popup
lib/
  notebooklm/            Gemini Notebook client (auth tokens, batchexecute, RPCs)
  extract/               Pull content out of each app
  ui/                    Button injection, picker dialog, snackbar, styles
tests/                   Unit tests (Vitest)
```

## Development

You need **Node 22**. It's installed through nvm, so run `nvm use` in this folder first (a `.nvmrc` is included).

```bash
nvm use
npm install
npm run dev        # builds to .output/chrome-mv3-dev and rebuilds as you edit
```

### Load it into Chrome (one time)

1. Open `chrome://extensions`.
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and choose `.output/chrome-mv3-dev` (or `.output/chrome-mv3` after `npm run build`).
4. Pin the extension: puzzle-piece icon → pin.

While `npm run dev` is running, changes reload on their own. If a Google tab doesn't pick a change up, refresh that tab.

### Debugging

- **Content scripts** (buttons, Gmail and Docs reading): open DevTools on the Google page and look in the Console.
- **Background** (Gemini Notebook requests): on `chrome://extensions`, click **service worker** under the extension. Failed requests log as `[send-to-notebooklm]`.
- **Popup**: right-click the popup → Inspect.

### Other commands

```bash
npm test           # unit tests
npm run compile    # TypeScript type check
npm run build      # production build → .output/chrome-mv3
npm run zip        # zip for the Chrome Web Store → .output/*.zip
```

## Multiple Google accounts

By default the extension uses the Google account of the page you're on (the `N` in `/u/N/`). To always use a particular account, change **Google account** at the bottom of the popup.

## Publishing to the Chrome Web Store

- `store/listing.md` has every field the Developer Dashboard asks for, ready to copy and paste: description, permission justifications, data-use answers and URLs.
- `npm run store:images` re-renders the screenshots and promo tile in `store/images/` from the real UI.
- The privacy policy and homepage are served by GitHub Pages from `docs/`: https://jackk1337.github.io/notebook-sender/

To release an update, bump `"version"` in `package.json`, run `npm run zip`, and upload the new zip on the existing item.
