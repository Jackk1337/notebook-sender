import { render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { browser } from 'wxt/browser';
import { KIND_LABEL, parseDocsUrl, stripDocsSuffix } from '@/lib/extract/docs';
import { classifyUrl, youtubeVideoUrl, type PageText } from '@/lib/extract/page';
import { callBackground } from '@/lib/messages';
import {
  PENDING_SELECTION_KEY,
  accountHintFromUrl,
  getSettings,
  saveSettings,
  type PendingSelection,
} from '@/lib/storage';
import { NlmError, type Notebook } from '@/lib/types';
import { Picker, type PickerChoice } from '@/lib/ui/Picker';
import { PICKER_CSS } from '@/lib/ui/styles';

/** What the popup will send, worked out from the active tab. */
interface PopupItem {
  label: string;
  accountHint?: string;
  choices?: PickerChoice[];
  send: (notebook: Notebook, choice: string | undefined) => Promise<string | void>;
}

type View =
  | { kind: 'loading' }
  | { kind: 'item'; item: PopupItem }
  | { kind: 'message'; title: string; body: string }
  | { kind: 'done'; notebook: Notebook; note?: string };

const GOOGLE_APP_HINTS: Record<string, string> = {
  'mail.google.com': 'Open an email and use the Gemini Notebook button in Gmail’s toolbar.',
  'chat.google.com': 'Open a conversation and use the Gemini Notebook button in its header.',
  'drive.google.com': 'Select files and use the Gemini Notebook button in Drive’s selection bar.',
};

async function readPageText(tabId: number): Promise<PageText> {
  const [injection] = await browser.scripting.executeScript({
    target: { tabId },
    files: ['/content-scripts/generic.js'],
  });
  const result = injection?.result as PageText | undefined;
  if (!result?.content) throw new Error("Couldn't read any text on this page.");
  return result;
}

function addText(account: string | undefined, notebookId: string, title: string, content: string) {
  return callBackground('addSource', { account, notebookId, source: { kind: 'text', title, content } });
}

async function describeActiveTab(): Promise<View> {
  // A selection sent from the right-click menu takes priority (if recent).
  const pending = (await browser.storage.session.get(PENDING_SELECTION_KEY))[PENDING_SELECTION_KEY] as
    | PendingSelection
    | undefined;
  if (pending && Date.now() - pending.at < 2 * 60_000) {
    await browser.storage.session.remove(PENDING_SELECTION_KEY);
    return {
      kind: 'item',
      item: {
        label: `Selection · ${pending.title}`,
        send: async (nb) =>
          void (await addText(undefined, nb.id, `Excerpt: ${pending.title}`, `Source: ${pending.url}\n\n${pending.text}`)),
      },
    };
  }

  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  const url = tab?.url;
  const tabId = tab?.id;
  if (!url || tabId === undefined) return { kind: 'message', title: 'Nothing to send', body: 'Open a page first.' };

  const host = new URL(url).hostname;
  const account = host.endsWith('.google.com') ? accountHintFromUrl(url) : undefined;

  const docsFile = parseDocsUrl(url);
  if (docsFile) {
    const title = stripDocsSuffix(tab.title ?? '');
    return {
      kind: 'item',
      item: {
        label: `${KIND_LABEL[docsFile.kind]} · ${title}`,
        accountHint: docsFile.account,
        send: async (nb) =>
          void (await callBackground('addSource', {
            account: docsFile.account,
            notebookId: nb.id,
            source: { kind: 'drive', fileId: docsFile.fileId, mimeType: docsFile.mimeType, title },
          })),
      },
    };
  }

  if (GOOGLE_APP_HINTS[host]) {
    return { kind: 'message', title: 'Use the button in the page', body: GOOGLE_APP_HINTS[host] };
  }

  const pageTitle = tab.title || url;
  switch (classifyUrl(url)) {
    case 'youtube':
      return {
        kind: 'item',
        item: {
          label: `YouTube · ${pageTitle.replace(/ - YouTube$/, '')}`,
          send: async (nb) =>
            void (await callBackground('addSource', {
              notebookId: nb.id,
              source: { kind: 'youtube', url: youtubeVideoUrl(url)! },
            })),
        },
      };

    case 'web':
      return {
        kind: 'item',
        item: {
          label: `Web page · ${pageTitle}`,
          choices: [
            { id: 'link', label: 'Link' },
            { id: 'text', label: 'Page text' },
          ],
          send: async (nb, choice) => {
            if (choice === 'link') {
              try {
                await callBackground('addSource', { notebookId: nb.id, source: { kind: 'url', url } });
                return;
              } catch (err) {
                if (err instanceof NlmError && (err.code === 'auth' || err.code === 'limit')) throw err;
                // Gemini Notebook couldn't fetch it (login wall, paywall…): send what you can see instead.
              }
            }
            const page = await readPageText(tabId);
            await addText(undefined, nb.id, page.title, page.content);
            return choice === 'link' ? "The link couldn't be imported, so the page text was added instead" : undefined;
          },
        },
      };

    case 'private':
      return {
        kind: 'item',
        item: {
          label: `Page text · ${pageTitle}`,
          send: async (nb) => {
            const page = await readPageText(tabId);
            await addText(undefined, nb.id, page.title, page.content);
          },
        },
      };

    default:
      return {
        kind: 'message',
        title: "This page can't be sent",
        body: 'Chrome doesn’t let extensions read its own pages or the Web Store. Try a regular website.',
      };
  }
}

/** Render the shared Picker inside a shadow root so it uses the same CSS as in Google's pages. */
function ShadowPicker(props: { item: PopupItem; onDone: (nb: Notebook, note?: string) => void }) {
  const hostRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = hostRef.current!;
    host.setAttribute('embedded', '');
    const root = host.shadowRoot ?? host.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>${PICKER_CSS}</style><div style="height:100%"></div>`;
    const mount = root.lastElementChild!;
    render(
      <Picker
        embedded
        itemLabel={props.item.label}
        accountHint={props.item.accountHint}
        choices={props.item.choices}
        onSend={props.item.send}
        onDone={props.onDone}
        onClose={() => window.close()}
      />,
      mount,
    );
    return () => render(null, mount);
  }, [props.item]);
  return <div class="picker-host" ref={hostRef} />;
}

function AccountSetting({ onChange }: { onChange: () => void }) {
  const [account, setAccount] = useState<string | null>(null);
  useEffect(() => {
    getSettings().then((s) => setAccount(s.account));
  }, []);
  if (account === null) return null;
  return (
    <label class="settings">
      Google account
      <select
        value={account}
        onChange={async (e) => {
          const value = (e.target as HTMLSelectElement).value;
          setAccount(value);
          await saveSettings({ account: value });
          onChange();
        }}
      >
        <option value="auto">Same as the page (default)</option>
        {[0, 1, 2, 3, 4].map((i) => (
          <option key={i} value={String(i)}>
            Signed-in account {i + 1}
          </option>
        ))}
      </select>
    </label>
  );
}

function App() {
  const [view, setView] = useState<View>({ kind: 'loading' });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    describeActiveTab()
      .then(setView)
      .catch((err) => setView({ kind: 'message', title: 'Something went wrong', body: String(err?.message ?? err) }));
  }, [reloadKey]);

  useEffect(() => {
    if (view.kind !== 'done') return;
    const timer = setTimeout(() => window.close(), view.note ? 3500 : 1500);
    return () => clearTimeout(timer);
  }, [view]);

  return (
    <>
      {view.kind === 'loading' && <div class="message">Loading…</div>}
      {view.kind === 'message' && (
        <div class="message">
          <h2>{view.title}</h2>
          {view.body}
        </div>
      )}
      {view.kind === 'done' && (
        <div class="message">
          <span class="done-check">✓</span>
          <h2>Added to “{view.notebook.title}”</h2>
          {view.note}
        </div>
      )}
      {view.kind === 'item' && (
        <ShadowPicker item={view.item} onDone={(notebook, note) => setView({ kind: 'done', notebook, note })} />
      )}
      {view.kind !== 'done' && <AccountSetting onChange={() => setReloadKey((k) => k + 1)} />}
    </>
  );
}

render(<App />, document.getElementById('app')!);
