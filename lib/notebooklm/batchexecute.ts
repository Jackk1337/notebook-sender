/**
 * Encoding and decoding for Google's "batchexecute" RPC transport.
 *
 * Request body:  f.req=[[[rpcId, JSON.stringify(params), null, "generic"]]]&at=<csrf>&
 * Response (rt=c): ")]}'" prefix, then alternating lines of <length> and a JSON
 * array of frames. Each frame looks like ["wrb.fr", rpcId, "<json result>", …, <error at 5>].
 */

export function buildRequestBody(rpcId: string, params: unknown, csrfToken: string): string {
  const fReq = JSON.stringify([[[rpcId, JSON.stringify(params), null, 'generic']]]);
  return `f.req=${encodeURIComponent(fReq)}&at=${encodeURIComponent(csrfToken)}&`;
}

/** Split a chunked response into its frames (the inner arrays). */
export function parseFrames(text: string): unknown[][] {
  let body = text;
  if (body.startsWith(")]}'")) body = body.slice(body.indexOf('\n') + 1);

  const frames: unknown[][] = [];
  for (const raw of body.split('\n')) {
    const line = raw.trim();
    if (!line || /^\d+$/.test(line)) continue; // blank or a length line
    let parsed: unknown;
    try {
      parsed = JSON.parse(line);
    } catch {
      continue;
    }
    if (!Array.isArray(parsed)) continue;
    for (const frame of parsed) if (Array.isArray(frame)) frames.push(frame);
  }
  return frames;
}

export type RpcOutcome =
  | { kind: 'result'; data: unknown }
  | { kind: 'error'; status: number | null }
  | { kind: 'missing' };

/** Find the answer for `rpcId` among the frames. */
export function extractRpcResult(frames: unknown[][], rpcId: string): RpcOutcome {
  for (const frame of frames) {
    if (frame[1] !== rpcId) continue;
    if (frame[0] === 'wrb.fr') {
      const payload = frame[2];
      if (typeof payload === 'string') {
        try {
          return { kind: 'result', data: JSON.parse(payload) };
        } catch {
          return { kind: 'error', status: null };
        }
      }
      return { kind: 'error', status: firstNumber(frame[5]) };
    }
    if (frame[0] === 'er') return { kind: 'error', status: firstNumber(frame[2] ?? frame[5]) };
  }
  return { kind: 'missing' };
}

/** google.rpc.Status codes are the first number in the error block, often nested or JSON-encoded. */
function firstNumber(value: unknown): number | null {
  if (typeof value === 'number') return value;
  if (typeof value === 'string') {
    try {
      return firstNumber(JSON.parse(value));
    } catch {
      return null;
    }
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      const n = firstNumber(item);
      if (n !== null) return n;
    }
  }
  return null;
}
