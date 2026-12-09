import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { callBackground } from '../messages';
import { NOTEBOOKLM_ORIGIN } from '../notebooklm/rpc-ids';
import { getCachedNotebooks, getRecentIds, markRecent, resolveAccount } from '../storage';
import { toSerializedError, type Notebook, type SerializedError } from '../types';
import { ADD_PATH, CHECK_PATH, CLOSE_PATH, GLYPH_N_PATH, GLYPH_STROKE_WIDTH, SEARCH_PATH } from './icons';

export interface PickerChoice {
  id: string;
  label: string;
}

export interface PickerProps {
  /** What is being sent, e.g. "Email · Q3 planning". */
  itemLabel: string;
  /** Google account index from the page, if known. */
  accountHint?: string;
  /** Optional choice shown as segmented buttons (e.g. This message / Whole thread). */
  choices?: PickerChoice[];
  defaultChoice?: string;
  /** Inside the toolbar popup: no scrim, fills the window. */
  embedded?: boolean;
  /** Do the actual send. Throw to show an error. May return a note for the confirmation. */
  onSend: (notebook: Notebook, choiceId: string | undefined) => Promise<string | void>;
  onDone: (notebook: Notebook, note?: string) => void;
  onClose: () => void;
}

const Icon = ({ path }: { path: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d={path} />
  </svg>
);

export function Picker(props: PickerProps) {
  const [notebooks, setNotebooks] = useState<Notebook[] | null>(null);
  const [recentIds, setRecentIds] = useState<string[]>([]);
  const [account, setAccount] = useState('0');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<SerializedError | null>(null);
  const [query, setQuery] = useState('');
  const [choice, setChoice] = useState(props.defaultChoice ?? props.choices?.[0]?.id);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);

  // Show the cached list straight away, then refresh it from Gemini Notebook.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const acct = await resolveAccount(props.accountHint);
        setAccount(acct);
        setRecentIds(await getRecentIds());
        const cached = await getCachedNotebooks(acct);
        if (cached && !cancelled) setNotebooks(cached);
        const fresh = await callBackground('listNotebooks', { account: props.accountHint });
        if (!cancelled) setNotebooks(fresh);
      } catch (err) {
        if (!cancelled) setError(toSerializedError(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    searchRef.current?.focus();
    return () => {
      cancelled = true;
    };
  }, []);

  const { recent, rest } = useMemo(() => {
    const all = notebooks ?? [];
    const q = query.trim().toLowerCase();
    if (q) return { recent: [], rest: all.filter((nb) => nb.title.toLowerCase().includes(q)) };
    const recent = recentIds.map((id) => all.find((nb) => nb.id === id)).filter((nb): nb is Notebook => !!nb);
    return { recent, rest: all.filter((nb) => !recentIds.includes(nb.id)) };
  }, [notebooks, recentIds, query]);

  async function send(notebook: Notebook) {
    if (sendingId) return;
    setSendingId(notebook.id);
    setError(null);
    try {
      const note = await props.onSend(notebook, choice);
      await markRecent(notebook.id);
      props.onDone(notebook, note ?? undefined);
    } catch (err) {
      setError(toSerializedError(err));
      setSendingId(null);
    }
  }

  async function createAndSend() {
    const title = newTitle.trim();
    if (!title || sendingId) return;
    setSendingId('new');
    setError(null);
    let notebook: Notebook;
    try {
      notebook = await callBackground('createNotebook', { account: props.accountHint, title });
    } catch (err) {
      setError(toSerializedError(err));
      setSendingId(null);
      return;
    }
    setNotebooks((list) => [notebook, ...(list ?? [])]);
    setCreating(false);
    setSendingId(null);
    await send(notebook);
  }

  function onKeyDown(event: KeyboardEvent) {
    // Keep Gmail/Docs keyboard shortcuts from reacting to typing in the picker.
    event.stopPropagation();
    if (event.key === 'Escape') {
      if (creating) setCreating(false);
      else props.onClose();
    }
  }

  const renderItem = (nb: Notebook) => (
    <button
      class="item"
      key={nb.id}
      aria-busy={sendingId === nb.id}
      disabled={!!sendingId && sendingId !== nb.id}
      onClick={() => send(nb)}
    >
      <span class="emoji">{nb.emoji ?? '📓'}</span>
      <span class="meta">
        <div class="title">{nb.title}</div>
        <div class="count">
          {nb.sourceCount} {nb.sourceCount === 1 ? 'source' : 'sources'}
        </div>
      </span>
      {sendingId === nb.id && <span class="spinner" aria-label="Sending" />}
    </button>
  );

  const signInUrl = `${NOTEBOOKLM_ORIGIN}/?authuser=${encodeURIComponent(account)}`;

  const dialog = (
    <div
      class="dialog"
      role="dialog"
      aria-modal="true"
      aria-label="Send to Gemini Notebook"
      onKeyDown={onKeyDown}
      onKeyUp={(e) => e.stopPropagation()}
      onKeyPress={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <header>
        <span class="glyph">
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width={GLYPH_STROKE_WIDTH} stroke-linecap="round" stroke-linejoin="round">
            <path d={GLYPH_N_PATH} />
          </svg>
        </span>
        <div class="text">
          <h2>Add to notebook</h2>
          <div class="subtitle" title={props.itemLabel}>
            {props.itemLabel}
          </div>
        </div>
        {!props.embedded && (
          <button class="close" aria-label="Close" onClick={props.onClose}>
            <Icon path={CLOSE_PATH} />
          </button>
        )}
      </header>

      {props.choices && props.choices.length > 1 && (
        <div class="segmented" role="group">
          {props.choices.map((c) => (
            <button key={c.id} aria-pressed={choice === c.id} onClick={() => setChoice(c.id)}>
              {choice === c.id && <Icon path={CHECK_PATH} />}
              {c.label}
            </button>
          ))}
        </div>
      )}

      <div class="search">
        <Icon path={SEARCH_PATH} />
        <input
          ref={searchRef}
          type="search"
          placeholder="Search notebooks"
          value={query}
          onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              const first = recent[0] ?? rest[0];
              if (first) void send(first);
            }
          }}
        />
      </div>

      {error && (
        <div class="banner" role="alert">
          {error.code === 'auth' ? (
            <>
              You're not signed in to Gemini Notebook with this Google account.{' '}
              <a href={signInUrl} target="_blank" rel="noopener">
                Open Gemini Notebook
              </a>
            </>
          ) : (
            error.message
          )}
        </div>
      )}

      <div class="list">
        {notebooks === null && loading && <div class="state">Loading your notebooks…</div>}
        {notebooks !== null && recent.length === 0 && rest.length === 0 && (
          <div class="state">{query ? 'No notebooks match your search.' : 'You have no notebooks yet. Create one below.'}</div>
        )}
        {recent.length > 0 && <div class="section">Recent</div>}
        {recent.map(renderItem)}
        {recent.length > 0 && rest.length > 0 && <div class="section">All notebooks</div>}
        {rest.map(renderItem)}
      </div>

      <footer>
        {creating ? (
          <>
            <input
              class="new-input"
              placeholder="Notebook name"
              value={newTitle}
              autoFocus
              onInput={(e) => setNewTitle((e.target as HTMLInputElement).value)}
              onKeyDown={(e) => e.key === 'Enter' && createAndSend()}
            />
            <button class="filled-btn" disabled={!newTitle.trim() || !!sendingId} onClick={createAndSend}>
              {sendingId === 'new' ? 'Creating…' : 'Create & add'}
            </button>
          </>
        ) : (
          <button class="text-btn" onClick={() => setCreating(true)} disabled={!!sendingId}>
            <Icon path={ADD_PATH} />
            New notebook
          </button>
        )}
      </footer>
    </div>
  );

  if (props.embedded) return dialog;
  return (
    <div class="scrim" onClick={() => !sendingId && props.onClose()}>
      {dialog}
    </div>
  );
}
