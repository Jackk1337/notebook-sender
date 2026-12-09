import { NlmError, type Notebook, type SourceInput } from '../types';
import { fetchTokens, type Tokens } from './auth';
import { buildRequestBody, extractRpcResult, parseFrames } from './batchexecute';
import { BATCHEXECUTE_PATH, PROJECT_ROW, RPC, params } from './rpc-ids';

/** google.rpc.Status codes → our error categories. */
function errorForStatus(status: number | null, action: string): NlmError {
  switch (status) {
    case 16: // UNAUTHENTICATED
      return new NlmError('auth', 'Sign in to Gemini Notebook to continue.');
    case 7: // PERMISSION_DENIED
      return new NlmError('rejected', `Gemini Notebook couldn't access this item (${action}).`);
    case 8: // RESOURCE_EXHAUSTED
      return new NlmError('limit', 'This notebook is full, or you have reached a Gemini Notebook limit.');
    default:
      return new NlmError('rejected', `Gemini Notebook rejected the request (${action}${status ? `, code ${status}` : ''}).`);
  }
}

/** Talks to Gemini Notebook on behalf of one Google account (`account` is the authuser index). */
export class NotebookLMClient {
  private tokens: Tokens | null = null;
  private reqId = 100000 + Math.floor(Math.random() * 900000);

  constructor(readonly account: string) {}

  private async rpc(rpcId: string, payload: unknown, sourcePath = '/', retryAuth = true): Promise<unknown> {
    this.tokens ??= await fetchTokens(this.account);

    this.reqId += 100000;
    const query = new URLSearchParams({
      rpcids: rpcId,
      'source-path': sourcePath,
      'f.sid': this.tokens.sessionId,
      hl: 'en',
      _reqid: String(this.reqId),
      rt: 'c',
      authuser: this.account,
    });

    let res: Response;
    try {
      res = await fetch(`${this.tokens.origin}${BATCHEXECUTE_PATH}?${query}`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
          'X-Same-Domain': '1',
        },
        body: buildRequestBody(rpcId, payload, this.tokens.csrf),
      });
    } catch (err) {
      console.warn('[send-to-notebooklm] request failed', rpcId, err);
      this.tokens = null;
      throw new NlmError('network', "Couldn't reach Gemini Notebook. Check your connection.");
    }

    // Expired tokens: fetch fresh ones and try once more.
    if ((res.status === 400 || res.status === 401 || res.status === 403) && retryAuth) {
      this.tokens = null;
      return this.rpc(rpcId, payload, sourcePath, false);
    }
    if (res.status === 401 || res.status === 403) throw new NlmError('auth', 'Sign in to Gemini Notebook to continue.');
    if (res.status === 429) throw new NlmError('limit', 'Gemini Notebook is rate-limiting requests. Try again in a minute.');
    if (!res.ok) throw new NlmError('network', `Gemini Notebook returned HTTP ${res.status}.`);

    const outcome = extractRpcResult(parseFrames(await res.text()), rpcId);
    if (outcome.kind === 'result') return outcome.data;
    if (outcome.kind === 'error') throw errorForStatus(outcome.status, rpcId);
    throw new NlmError('network', 'Gemini Notebook sent an answer this extension does not understand.');
  }

  async listNotebooks(): Promise<Notebook[]> {
    const data = await this.rpc(RPC.listNotebooks, params.listNotebooks());
    const rows = Array.isArray(data) && Array.isArray(data[0]) ? data[0] : [];
    return rows.map(parseProjectRow).filter((nb): nb is Notebook => nb !== null);
  }

  async createNotebook(title: string): Promise<Notebook> {
    const data = await this.rpc(RPC.createNotebook, params.createNotebook(title));
    const nb = parseProjectRow(data);
    if (!nb) throw new NlmError('network', 'Gemini Notebook created the notebook but sent back an unexpected answer.');
    return { ...nb, title: nb.title || title };
  }

  async addSource(notebookId: string, source: SourceInput): Promise<void> {
    const path = `/notebook/${notebookId}`;
    switch (source.kind) {
      case 'text':
        await this.rpc(RPC.addSource, params.addText(notebookId, source.title, source.content), path);
        return;
      case 'url':
        await this.rpc(RPC.addSource, params.addUrl(notebookId, source.url), path);
        return;
      case 'youtube':
        await this.rpc(RPC.addSource, params.addYouTube(notebookId, source.url), path);
        return;
      case 'drive': {
        const variants = params.addDriveVariants(notebookId, source.fileId, source.mimeType, source.title);
        let lastError: unknown;
        for (const variant of variants) {
          try {
            await this.rpc(RPC.addSource, variant, path);
            return;
          } catch (err) {
            if (err instanceof NlmError && err.code !== 'rejected') throw err;
            lastError = err;
          }
        }
        throw lastError;
      }
    }
  }
}

export function parseProjectRow(row: unknown): Notebook | null {
  if (!Array.isArray(row)) return null;
  const id = row[PROJECT_ROW.id];
  if (typeof id !== 'string' || !id) return null;
  const title = typeof row[PROJECT_ROW.title] === 'string' ? row[PROJECT_ROW.title].trim() : '';
  const emoji = typeof row[PROJECT_ROW.emoji] === 'string' && row[PROJECT_ROW.emoji] ? row[PROJECT_ROW.emoji] : null;
  const sources = row[PROJECT_ROW.sources];
  return { id, title: title || 'Untitled notebook', emoji, sourceCount: Array.isArray(sources) ? sources.length : 0 };
}

const clients = new Map<string, NotebookLMClient>();

export function getClient(account: string): NotebookLMClient {
  let client = clients.get(account);
  if (!client) {
    client = new NotebookLMClient(account);
    clients.set(account, client);
  }
  return client;
}
