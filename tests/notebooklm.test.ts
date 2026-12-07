import { describe, expect, it } from 'vitest';
import { extractWizField } from '@/lib/notebooklm/auth';
import { buildRequestBody, extractRpcResult, parseFrames } from '@/lib/notebooklm/batchexecute';
import { parseProjectRow } from '@/lib/notebooklm/client';
import { params, RPC } from '@/lib/notebooklm/rpc-ids';

/** Build a response the way Google does: )]}' prefix, then length/payload line pairs. */
function chunked(...frames: unknown[][]): string {
  const lines = [")]}'", ''];
  for (const frame of frames) {
    const payload = JSON.stringify([frame]);
    lines.push(String(payload.length), payload);
  }
  return lines.join('\n');
}

describe('buildRequestBody', () => {
  it('triple-nests the request and JSON-encodes params as a string', () => {
    const body = buildRequestBody('wXbhsf', [null, 1, null, [2]], 'AF1_QpN-tok');
    const form = new URLSearchParams(body);
    expect(JSON.parse(form.get('f.req')!)).toEqual([[['wXbhsf', '[null,1,null,[2]]', null, 'generic']]]);
    expect(form.get('at')).toBe('AF1_QpN-tok');
    expect(body.endsWith('&')).toBe(true);
  });
});

describe('parseFrames / extractRpcResult', () => {
  it('decodes a successful wrb.fr frame', () => {
    const data = [[['My notebook', null, 'nb-123', '📚']]];
    const text = chunked(['wrb.fr', 'wXbhsf', JSON.stringify(data), null, null, null, 'generic'], ['di', 42]);
    expect(extractRpcResult(parseFrames(text), 'wXbhsf')).toEqual({ kind: 'result', data });
  });

  it('reports the status code of a failed call', () => {
    const text = chunked(['wrb.fr', 'izAoDd', null, null, null, [8], 'generic']);
    expect(extractRpcResult(parseFrames(text), 'izAoDd')).toEqual({ kind: 'error', status: 8 });
  });

  it('reports missing when the rpc id is absent', () => {
    expect(extractRpcResult(parseFrames(chunked(['di', 1])), 'CCqFvf')).toEqual({ kind: 'missing' });
  });

  it('tolerates junk lines', () => {
    const text = `)]}'\n\n12\nnot json\n${JSON.stringify([['wrb.fr', 'x', '[1]']])}\n`;
    expect(extractRpcResult(parseFrames(text), 'x')).toEqual({ kind: 'result', data: [1] });
  });
});

describe('extractWizField', () => {
  it('reads tokens from WIZ_global_data', () => {
    const html = `<script>window.WIZ_global_data = {"FdrFJe":"-123456789","SNlM0e":"AF1_QpN-abc:1700000000000","qwAQke":"x"};</script>`;
    expect(extractWizField(html, 'SNlM0e')).toBe('AF1_QpN-abc:1700000000000');
    expect(extractWizField(html, 'FdrFJe')).toBe('-123456789');
  });

  it('unescapes JSON escapes and handles missing keys', () => {
    expect(extractWizField(`{"SNlM0e":"a\\u003db"}`, 'SNlM0e')).toBe('a=b');
    expect(extractWizField('<html></html>', 'SNlM0e')).toBeNull();
  });
});

describe('parseProjectRow', () => {
  it('maps title, sources, id and emoji', () => {
    expect(parseProjectRow(['Research', [[1], [2]], 'abc-def', '🧪'])).toEqual({
      id: 'abc-def',
      title: 'Research',
      emoji: '🧪',
      sourceCount: 2,
    });
  });

  it('rejects rows without an id and defaults blank titles', () => {
    expect(parseProjectRow(['x', null, null])).toBeNull();
    expect(parseProjectRow(['', null, 'id1', ''])).toMatchObject({ title: 'Untitled notebook', emoji: null, sourceCount: 0 });
  });
});

describe('request layouts', () => {
  it('puts each source kind in the slot NotebookLM expects', () => {
    expect((params.addText('nb', 'T', 'C')[0] as unknown[][])[0]![1]).toEqual(['T', 'C']);
    expect((params.addUrl('nb', 'https://a.b')[0] as unknown[][])[0]![2]).toEqual(['https://a.b']);
    expect((params.addYouTube('nb', 'https://youtu.be/x')[0] as unknown[][])[0]![7]).toEqual(['https://youtu.be/x']);
    const [legacy, modern] = params.addDriveVariants('nb', 'file1', 'application/pdf', 'Doc');
    expect((legacy![0] as unknown[][])[0]![0]).toEqual(['file1', 'application/pdf', 1, 'Doc']);
    expect(legacy).toHaveLength(4);
    expect(modern).toHaveLength(3);
    expect(RPC.addSource).toBe('izAoDd');
  });
});
