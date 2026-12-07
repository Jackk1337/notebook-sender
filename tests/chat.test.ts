import { beforeEach, describe, expect, it } from 'vitest';
import { findChatMessage, getChatContent, messagesIn, readMessage, threadSize } from '@/lib/extract/chat';

/**
 * A simplified Chat page: data-message-id sits on a small hidden "Name," label
 * inside each message (the bug that sent only "Name,"), plus the ⋮ button.
 */
const message = (id: string, name: string, ts: number, text: string) => `
  <div class="msg">
    <div class="head"><span data-member-id="u-${name}">${name}</span><span data-absolute-timestamp="${ts}">10:00</span></div>
    <div class="label" data-message-id="${id}">${name},</div>
    <div class="body">${text}</div>
    <div role="button" aria-label="More actions" id="more-${id}"></div>
  </div>`;

beforeEach(() => {
  document.title = 'Design team - Google Chat';
  document.body.innerHTML = `
    <div role="main">
      <div data-topic-id="t1">
        ${message('m1', 'Ana', 1764590400000, 'Can we move the review to Thursday?')}
        ${message('m2', 'Ben', 1764590460000, 'Works for me')}
      </div>
      <div data-topic-id="t2">${message('m3', 'Cy', 1764590520000, 'Unrelated update')}</div>
    </div>`;
});

const more = (id: string) => document.getElementById(`more-${id}`)!;

describe('Chat messages', () => {
  it('finds the whole message from its ⋮ button, not just the name label', () => {
    const ref = findChatMessage(more('m1'))!;
    expect(ref.container.className).toBe('msg');
    expect(ref.topic?.getAttribute('data-topic-id')).toBe('t1');
    const msg = readMessage(ref.container);
    expect(msg.sender).toBe('Ana');
    expect(msg.text).toContain('Can we move the review to Thursday?');
    expect(msg.text).not.toMatch(/^Ana,?$/m);
  });

  it('knows thread sizes and lists thread messages without leaking into other threads', () => {
    expect(threadSize(findChatMessage(more('m2'))!)).toBe(2);
    expect(threadSize(findChatMessage(more('m3'))!)).toBe(1);
    const t2 = document.querySelector<HTMLElement>('[data-topic-id="t2"]')!;
    expect(messagesIn(t2).map((el) => readMessage(el).sender)).toEqual(['Cy']);
  });

  it('formats a single message and a whole thread', () => {
    const ref = findChatMessage(more('m2'))!;
    const single = getChatContent(ref, 'message');
    expect(single.content).toMatch(/^Ben · .+\nWorks for me/);
    expect(single.content).not.toContain('Thursday');

    const thread = getChatContent(ref, 'thread');
    expect(thread.title).toContain('Thread: Can we move the review');
    expect(thread.content).toContain('Can we move the review to Thursday?');
    expect(thread.content).toContain('Works for me');
    expect(thread.content).not.toContain('Unrelated update');
  });
});
