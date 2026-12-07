import { describe, expect, it } from 'vitest';
import { exportUrl, parseDocsUrl, stripDocsSuffix } from '@/lib/extract/docs';
import { getSelectedDriveFiles, isSupportedDriveFile } from '@/lib/extract/drive';
import { parsePrintView } from '@/lib/extract/gmail';
import { htmlToText } from '@/lib/extract/html-to-text';
import { classifyUrl, youtubeVideoUrl } from '@/lib/extract/page';
import { accountHintFromUrl } from '@/lib/storage';

const parse = (html: string) => new DOMParser().parseFromString(html, 'text/html');

describe('parseDocsUrl', () => {
  it('handles Docs, Slides and Sheets URLs with accounts and tabs', () => {
    expect(parseDocsUrl('https://docs.google.com/document/d/1AbCdEfGhIjKlMnOp/edit')).toMatchObject({
      kind: 'document',
      fileId: '1AbCdEfGhIjKlMnOp',
      mimeType: 'application/vnd.google-apps.document',
    });
    expect(parseDocsUrl('https://docs.google.com/presentation/u/1/d/1AbCdEfGhIjKlMnOp/edit#slide=id.p')).toMatchObject({
      kind: 'presentation',
      account: '1',
    });
    expect(parseDocsUrl('https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOp/edit#gid=12345')).toMatchObject({
      kind: 'spreadsheets',
      gid: '12345',
    });
    expect(parseDocsUrl('https://docs.google.com/forms/d/1AbCdEfGhIjKlMnOp/edit')).toBeNull();
  });

  it('builds same-origin export URLs', () => {
    const sheet = parseDocsUrl('https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOp/edit?authuser=2#gid=7')!;
    expect(exportUrl(sheet)).toBe('https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOp/gviz/tq?tqx=out:csv&gid=7&authuser=2');
    const doc = parseDocsUrl('https://docs.google.com/document/d/1AbCdEfGhIjKlMnOp/edit')!;
    expect(exportUrl(doc)).toBe('https://docs.google.com/document/d/1AbCdEfGhIjKlMnOp/export?format=txt');
  });

  it('strips the app suffix from titles', () => {
    expect(stripDocsSuffix('Q3 plan - Google Docs')).toBe('Q3 plan');
    expect(stripDocsSuffix('')).toBe('Untitled');
  });
});

describe('accountHintFromUrl', () => {
  it('reads /u/N/ and authuser=', () => {
    expect(accountHintFromUrl('https://mail.google.com/mail/u/2/#inbox')).toBe('2');
    expect(accountHintFromUrl('https://drive.google.com/drive/u/1/my-drive')).toBe('1');
    expect(accountHintFromUrl('https://docs.google.com/document/d/x/edit?authuser=3')).toBe('3');
    expect(accountHintFromUrl('https://example.com/user/5')).toBeUndefined();
  });
});

describe('youtube + classifyUrl', () => {
  it('normalises video links', () => {
    expect(youtubeVideoUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42s')).toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    expect(youtubeVideoUrl('https://youtu.be/dQw4w9WgXcQ?si=abc')).toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    expect(youtubeVideoUrl('https://m.youtube.com/shorts/dQw4w9WgXcQ')).toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    expect(youtubeVideoUrl('https://www.youtube.com/feed/subscriptions')).toBeNull();
  });

  it('classifies pages', () => {
    expect(classifyUrl('https://youtu.be/dQw4w9WgXcQ')).toBe('youtube');
    expect(classifyUrl('https://en.wikipedia.org/wiki/Notebook')).toBe('web');
    expect(classifyUrl('http://localhost:3000/')).toBe('private');
    expect(classifyUrl('http://192.168.1.10/admin')).toBe('private');
    expect(classifyUrl('chrome://extensions')).toBe('unsupported');
  });
});

describe('htmlToText', () => {
  it('keeps block structure and drops scripts', () => {
    const doc = parse('<div><h1>Title</h1><p>One <b>two</b></p><script>bad()</script><ul><li>a</li><li>b</li></ul></div>');
    expect(htmlToText(doc.body)).toBe('Title\n\nOne two\n\n• a\n\n• b');
  });
});

describe('parsePrintView', () => {
  it('extracts the main content of a Gmail print page', () => {
    const doc = parse(`<body><div class="bodycontainer"><table><tr><td>Gmail</td><td>me@example.com</td></tr></table>
      <div class="maincontent"><table><tr><td><b>Lunch on Friday?</b></td></tr></table>
      <table class="message"><tr><td><b>Ana</b> &lt;ana@example.com&gt;</td><td>Mon, 1 Dec</td></tr>
      <tr><td colspan="2"><div>Shall we try the new place on Friday at noon?</div></td></tr></table></div></div></body>`);
    const text = parsePrintView(doc)!;
    expect(text).toContain('Lunch on Friday?');
    expect(text).toContain('Shall we try the new place');
    expect(text).not.toContain('me@example.com');
  });

  it('rejects login pages', () => {
    expect(parsePrintView(parse('<form><input type="password"></form>'))).toBeNull();
  });
});

describe('Drive selection', () => {
  it('reads selected rows, their MIME types from icons, and tidy titles', () => {
    const doc = parse(`
      <div role="row" data-id="doc1" aria-selected="true" aria-label="Budget Google Sheets Shared">
        <img src="https://drive-thirdparty.googleusercontent.com/16/type/application/vnd.google-apps.spreadsheet">
      </div>
      <div role="row" data-id="pdf1" aria-selected="true"><div data-tooltip="Report.pdf"></div>
        <img src="https://drive-thirdparty.googleusercontent.com/16/type/application/pdf"></div>
      <div role="row" data-id="zip1" aria-selected="true" aria-label="archive.zip">
        <img src="https://drive-thirdparty.googleusercontent.com/16/type/application/zip"></div>
      <div role="row" data-id="other" aria-selected="false"></div>`);
    const files = getSelectedDriveFiles(doc);
    expect(files.map((f) => [f.fileId, f.mimeType, f.title])).toEqual([
      ['doc1', 'application/vnd.google-apps.spreadsheet', 'Budget'],
      ['pdf1', 'application/pdf', 'Report.pdf'],
      ['zip1', 'application/zip', 'archive.zip'],
    ]);
    expect(files.filter(isSupportedDriveFile).map((f) => f.fileId)).toEqual(['doc1', 'pdf1']);
  });
});
