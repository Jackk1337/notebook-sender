import { htmlToText, tidy } from './html-to-text';

/**
 * Google Chat page structure. Chat's markup is heavily obfuscated, so this leans on
 * the few semantic attributes it exposes. `data-message-id` can sit on several small
 * elements of one message (e.g. a hidden "Name," label), so a message's container is
 * the largest ancestor that holds only that one message id.
 */
export const CHAT_SELECTORS = {
  main: '[role="main"]',
  messageId: '[data-message-id]',
  /** A thread ("topic") in a Space, holding the first message and its replies. */
  topic: '[data-topic-id]',
  sender: '[data-hovercard-id], [data-member-id]',
  /** Message time as epoch milliseconds. */
  timestamp: '[data-absolute-timestamp]',
  heading: '[role="heading"]',
} as const;

export interface ChatMessageRef {
  container: HTMLElement;
  /** The thread it belongs to, when the Space uses threads. */
  topic: HTMLElement | null;
}

function messageIds(el: Element): Set<string> {
  const ids = new Set<string>();
  const own = el.getAttribute('data-message-id');
  if (own) ids.add(own);
  for (const child of el.querySelectorAll(CHAT_SELECTORS.messageId)) ids.add(child.getAttribute('data-message-id')!);
  return ids;
}

/** Climb from an element to the largest ancestor that still holds just one message (never above `limit`). */
function climbToContainer(start: HTMLElement, limit: Element = document.body): HTMLElement {
  let container = start;
  while (
    container !== limit &&
    container.parentElement &&
    container.parentElement !== document.body &&
    messageIds(container.parentElement).size <= 1
  ) {
    container = container.parentElement;
  }
  return container;
}

/** Find the message a ⋮ button belongs to. */
export function findChatMessage(trigger: Element): ChatMessageRef | null {
  let node: HTMLElement | null = trigger instanceof HTMLElement ? trigger : trigger.parentElement;
  while (node && node !== document.body) {
    const size = messageIds(node).size;
    if (size > 1) return null; // climbed past the message without finding it
    if (size === 1) {
      const container = climbToContainer(node);
      return { container, topic: container.closest<HTMLElement>(CHAT_SELECTORS.topic) };
    }
    node = node.parentElement;
  }
  return null;
}

/** All messages loaded inside `root`, in page order, one container each. */
export function messagesIn(root: Element): HTMLElement[] {
  const seen = new Set<string>();
  const containers: HTMLElement[] = [];
  for (const el of root.querySelectorAll<HTMLElement>(CHAT_SELECTORS.messageId)) {
    const id = el.getAttribute('data-message-id')!;
    if (seen.has(id)) continue;
    seen.add(id);
    // Bounded by root, so a one-message thread doesn't climb into the whole conversation.
    containers.push(climbToContainer(el, root));
  }
  return containers;
}

export interface ChatMessage {
  sender: string | null;
  time: string | null;
  text: string;
}

export function readMessage(container: HTMLElement): ChatMessage {
  // Sender and time may be on the message or on its thread/group wrapper.
  const scope = container.closest(CHAT_SELECTORS.topic) ?? container;
  const sender =
    (container.querySelector(CHAT_SELECTORS.sender) ?? scope.querySelector(CHAT_SELECTORS.sender))?.textContent?.trim() || null;
  const ts = (container.querySelector(CHAT_SELECTORS.timestamp) ?? scope.querySelector(CHAT_SELECTORS.timestamp))?.getAttribute(
    'data-absolute-timestamp',
  );
  const time = ts && /^\d+$/.test(ts) ? new Date(Number(ts)).toLocaleString() : null;

  // Read a copy without the name/time elements (they're in the header already),
  // then drop leftover screen-reader labels such as "Name,".
  const copy = container.cloneNode(true) as HTMLElement;
  copy.querySelectorAll(`${CHAT_SELECTORS.sender}, ${CHAT_SELECTORS.timestamp}, [role="button"], button`).forEach((el) => el.remove());
  const drop = new Set([sender, sender && `${sender},`].filter(Boolean));
  const lines = htmlToText(copy)
    .split('\n')
    .filter((line) => !drop.has(line) && !/^[,·•]$/.test(line));
  return { sender, time, text: tidy(lines.join('\n')) };
}

export function formatMessages(messages: ChatMessage[]): string {
  let lastSender: string | null = null;
  const out: string[] = [];
  for (const msg of messages) {
    if (!msg.text) continue;
    const sender: string | null = msg.sender ?? lastSender;
    const header = [sender, msg.time].filter(Boolean).join(' · ');
    out.push(header ? `${header}\n${msg.text}` : msg.text);
    lastSender = sender;
  }
  return out.join('\n\n');
}

export function conversationTitle(): string {
  const main = document.querySelector(CHAT_SELECTORS.main);
  const heading = main?.querySelector(CHAT_SELECTORS.heading)?.textContent?.trim();
  if (heading) return heading;
  return document.title.replace(/\s*[-–]\s*Google Chat$/i, '').replace(/^Chat\s*[-–]\s*/i, '').trim() || 'Google Chat';
}

/** Content for "This message" or "Whole thread". */
export function getChatContent(ref: ChatMessageRef, scope: 'message' | 'thread'): { title: string; content: string } {
  const space = conversationTitle();
  if (scope === 'thread' && ref.topic) {
    const messages = messagesIn(ref.topic).map(readMessage);
    const content = formatMessages(messages);
    if (!content) throw new Error("Couldn't read this thread.");
    const first = messages.find((m) => m.text)?.text.split('\n')[0] ?? '';
    return { title: `${space} · Thread: ${first.slice(0, 60)}`, content };
  }
  const msg = readMessage(ref.container);
  if (!msg.text) throw new Error("Couldn't read this message.");
  return {
    title: `${space} · ${msg.sender ?? 'Message'}${msg.time ? ` · ${msg.time}` : ''}`,
    content: formatMessages([msg]),
  };
}

/** Number of messages in the message's thread (1 when it isn't in one). */
export function threadSize(ref: ChatMessageRef): number {
  return ref.topic ? messageIds(ref.topic).size : 1;
}
