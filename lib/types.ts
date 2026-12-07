/** A NotebookLM notebook as shown in the picker. */
export interface Notebook {
  id: string;
  title: string;
  emoji: string | null;
  sourceCount: number;
}

/** Something that can be added to a notebook as a source. */
export type SourceInput =
  | { kind: 'text'; title: string; content: string }
  | { kind: 'url'; url: string }
  | { kind: 'youtube'; url: string }
  | { kind: 'drive'; fileId: string; mimeType: string; title: string };

export type ErrorCode =
  /** Not signed in to NotebookLM (or the chosen account isn't). */
  | 'auth'
  /** NotebookLM refused the request (bad input, unsupported file, no access). */
  | 'rejected'
  /** Notebook is full or a usage limit was hit. */
  | 'limit'
  /** Network failure or an answer we couldn't understand. */
  | 'network'
  | 'unknown';

export class NlmError extends Error {
  constructor(
    public code: ErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'NlmError';
  }
}

export interface SerializedError {
  code: ErrorCode;
  message: string;
}

export type Result<T> = { ok: true; data: T } | { ok: false; error: SerializedError };

export function toSerializedError(err: unknown): SerializedError {
  if (err instanceof NlmError) return { code: err.code, message: err.message };
  if (err instanceof Error) return { code: 'unknown', message: err.message };
  return { code: 'unknown', message: String(err) };
}
