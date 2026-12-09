/// <reference types="vite/client" />
/**
 * Renders the Chrome Web Store images using the extension's real button, picker
 * and snackbar styles. Pick a scene with ?scene=docs|gmail|web|done|tile.
 * Run `npm run store:images` to build this and screenshot every scene.
 */
import { render, type ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import iconUrl from '@/public/icon/128.png';
import { buttonMarkup } from '@/lib/ui/inject-button';
import { Picker, type PickerChoice } from '@/lib/ui/Picker';
import { PICKER_CSS, TOAST_CSS } from '@/lib/ui/styles';

/** Screenshots use Fira Sans (Google Sans isn't available outside Google's pages). */
const SCREENSHOT_OVERRIDES = `
  :host, * { font-family: 'Fira Sans', 'DejaVu Sans', sans-serif !important; }
  *, *::before, *::after { animation: none !important; transition: none !important; }
  input { caret-color: transparent; }
`;

/** Mount markup or a component inside a shadow root, like the extension does on real pages. */
function Shadow(props: { css: string; html?: string; children?: ComponentChildren; hostAttrs?: Record<string, string>; style?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = ref.current!;
    for (const [k, v] of Object.entries(props.hostAttrs ?? {})) host.setAttribute(k, v);
    const root = host.shadowRoot ?? host.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>${props.css}${SCREENSHOT_OVERRIDES}</style>${props.html ?? ''}<div class="mount" style="height:100%"></div>`;
    if (props.children) render(<>{props.children}</>, root.querySelector('.mount')!);
  }, []);
  return <div ref={ref} style={props.style} />;
}

const Button = () => (
  <span class="highlight">
    <Shadow css="" html={buttonMarkup()} style="display:inline-flex" />
  </span>
);

/** Same as the hover rules in BUTTON_CSS, forced on (headless Chrome can't hover). */
const FORCE_EXPANDED = `
  button { max-width: 300px; background: var(--stn-primary-container); box-shadow: 0 1px 2px rgba(0,0,0,.2), 0 2px 6px 1px rgba(0,0,0,.1); }
  .label { opacity: 1; }
`;

/** Check scene for the button's states (not a store image): ?scene=button */
function ButtonStates() {
  const Row = (p: { label: string; expand?: 'left'; forced?: boolean; children?: ComponentChildren }) => (
    <div style="display:flex;align-items:center;gap:16px;height:72px;padding:0 24px;border-bottom:1px solid #e3e3e3">
      <span style="width:200px;color:#444746;font-size:14px">{p.label}</span>
      <div style="flex:1;display:flex;align-items:center;justify-content:center;gap:8px;position:relative">
        <span class="ghost-icon" />
        {p.children}
        <Shadow css="" html={buttonMarkup() + (p.forced ? `<style>${FORCE_EXPANDED}</style>` : '')} hostAttrs={p.expand ? { expand: p.expand } : {}} style="display:inline-flex" />
        <span class="pill-fake">Share</span>
      </div>
    </div>
  );
  return (
    <div style="width:900px;background:#fff">
      <Row label="Resting" />
      <Row label="Hover (expands right)" forced />
      <Row label="Hover (expands left, Docs)" expand="left" forced />
    </div>
  );
}

function PickerDialog(props: { label: string; choices?: PickerChoice[]; defaultChoice?: string; embedded?: boolean }) {
  const picker = (
    <Picker
      embedded
      itemLabel={props.label}
      choices={props.choices}
      defaultChoice={props.defaultChoice}
      onSend={async () => {}}
      onDone={() => {}}
      onClose={() => {}}
    />
  );
  // Embedded (popup) fills its slot; otherwise keep the dialog's rounded card look.
  return (
    <Shadow
      css={PICKER_CSS + (props.embedded ? '' : '.dialog{max-height:530px}')}
      hostAttrs={props.embedded ? { embedded: '' } : {}}
      style={props.embedded ? 'height:100%' : ''}
    >
      {picker}
    </Shadow>
  );
}

function Copy(props: { title: string; text: string }) {
  return (
    <div class="copy">
      <div class="brand">
        <img src={iconUrl} alt="" />
        Notebook Sender
      </div>
      <h1>{props.title}</h1>
      <p>{props.text}</p>
    </div>
  );
}

function Titlebar(props: { title: string; withButton?: boolean; pill?: string }) {
  return (
    <div class="titlebar">
      <span class="dots">
        <i />
        <i />
        <i />
      </span>
      <span class="title">{props.title}</span>
      <span class="ghost">
        <i />
      </span>
      <span class="ghost">
        <i />
      </span>
      {props.withButton && <Button />}
      {props.pill && <span class="pill">{props.pill}</span>}
    </div>
  );
}

const Paragraphs = ({ widths }: { widths: number[] }) => (
  <>
    {widths.map((w) => (
      <div class="bar" style={`width:${w}%`} />
    ))}
  </>
);

function DocsScene() {
  return (
    <div class="scene">
      <Copy
        title="Docs, Slides and Sheets in one click"
        text="A button next to Share adds the file to Gemini Notebook as a linked Drive source, so it can stay in sync."
      />
      <div class="window">
        <Titlebar title="Q3 planning" withButton pill="Share" />
        <div class="page">
          <div class="bar h" />
          <Paragraphs widths={[92, 88, 95, 70, 0, 90, 84, 93, 60, 0, 89, 91, 78]} />
        </div>
        <div class="overlay" />
        <div class="dialog-slot">
          <PickerDialog label="Doc · Q3 planning" />
        </div>
      </div>
    </div>
  );
}

function GmailScene() {
  return (
    <div class="scene">
      <Copy
        title="Save an email, or the whole thread"
        text="Open any email and click the button in the toolbar. Choose just this message or every reply in the conversation."
      />
      <div class="window">
        <Titlebar title="Re: Launch timeline" withButton />
        <div class="page">
          <div class="bar h" />
          <div class="sender">
            <span class="avatar" />
            <div class="lines">
              <div class="bar" style="width:30%" />
              <div class="bar" style="width:18%;margin:0" />
            </div>
          </div>
          <Paragraphs widths={[90, 94, 72, 0, 88, 91, 55]} />
        </div>
        <div class="overlay" />
        <div class="dialog-slot">
          <PickerDialog
            label="Email · Re: Launch timeline"
            choices={[
              { id: 'message', label: 'This message' },
              { id: 'thread', label: 'Whole thread' },
            ]}
            defaultChoice="thread"
          />
        </div>
      </div>
    </div>
  );
}

function WebScene() {
  return (
    <div class="scene">
      <Copy
        title="Any web page or YouTube video"
        text="Click the toolbar icon to send the link, or the page text when a site needs you to be signed in."
      />
      <div class="window">
        <div class="titlebar">
          <span class="dots">
            <i />
            <i />
            <i />
          </span>
          <span class="url">example.com/articles/how-teams-plan-better</span>
          <span class="ext highlight">
            <img src={iconUrl} alt="" />
          </span>
        </div>
        <div class="page">
          <div class="video">
            <i />
          </div>
          <div class="bar h" />
          <Paragraphs widths={[90, 84, 60]} />
        </div>
        <div class="popup-slot">
          <PickerDialog
            embedded
            label="Web page · How teams plan better"
            choices={[
              { id: 'link', label: 'Link' },
              { id: 'text', label: 'Page text' },
            ]}
          />
        </div>
      </div>
    </div>
  );
}

function DoneScene() {
  return (
    <div class="scene">
      <Copy
        title="Pick a notebook. Done."
        text="Search your notebooks, see recent ones first, or create a new one. Content goes straight to your own Gemini Notebook, with nothing in between."
      />
      <div class="window">
        <Titlebar title="Customer interviews – summary" withButton pill="Share" />
        <div class="page">
          <div class="bar h" />
          <Paragraphs widths={[94, 89, 92, 66, 0, 91, 87, 95, 72, 0, 90, 85]} />
        </div>
        <div class="snack-slot">
          <Shadow
            css={TOAST_CSS + '.snackbar{position:absolute;left:32px;bottom:32px}'}
            html={`<div class="snackbar"><span class="msg">Added to “Customer interviews”</span></div>`}
          />
        </div>
      </div>
    </div>
  );
}

function Tile() {
  return (
    <div class="tile">
      <div class="row">
        <img src={iconUrl} alt="" />
        <h1>Notebook Sender</h1>
      </div>
      <p>Send Gmail, Docs, Drive files and web pages to Gemini Notebook in one click.</p>
    </div>
  );
}

const scenes: Record<string, () => preact.JSX.Element> = {
  docs: DocsScene,
  gmail: GmailScene,
  web: WebScene,
  done: DoneScene,
  tile: Tile,
  button: ButtonStates,
};

const Scene = scenes[new URLSearchParams(location.search).get('scene') ?? 'docs'] ?? DocsScene;
render(<Scene />, document.getElementById('scene')!);
