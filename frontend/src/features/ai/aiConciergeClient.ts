import type { AuthUser } from '../auth/authTypes';
import { API_BASE_URL } from '../../shared/api/baseApi';
import type {
  ConciergeDoneEvent,
  ConciergeErrorEvent,
  ConciergeHistoryMessage,
  ConciergeListingsEvent,
  ConciergeTokenEvent,
} from './aiTypes';
import { createSseStreamParser } from './aiUtils';

export interface ConciergeStreamCallbacks {
  onListings: (payload: ConciergeListingsEvent) => void;
  onToken: (payload: ConciergeTokenEvent) => void;
  onDone: (payload: ConciergeDoneEvent) => void;
  onError: (payload: ConciergeErrorEvent) => void;
}

export interface StreamConciergeParams {
  query: string;
  history: ConciergeHistoryMessage[];
  accessToken: string | null;
  signal: AbortSignal;
  callbacks: ConciergeStreamCallbacks;
  onTokenRefreshed?: (accessToken: string, user: AuthUser) => void;
  onAuthExpired?: () => void;
  fetchImpl?: typeof fetch;
}

export class ConciergeHttpError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ConciergeHttpError';
    this.status = status;
    this.code = code;
  }
}

export function isAbortError(error: unknown): boolean {
  if (error instanceof DOMException && error.name === 'AbortError') {
    return true;
  }
  return error instanceof Error && error.name === 'AbortError';
}

async function parseErrorResponse(response: Response): Promise<ConciergeHttpError> {
  try {
    const json = (await response.json()) as {
      error?: { code?: string; message?: string };
    };
    const code = json.error?.code ?? `HTTP_${response.status}`;
    const message =
      response.status === 429
        ? 'You have reached the temporary AI request limit. Please wait a few minutes and try again.'
        : json.error?.message ?? 'Unable to reach AI Concierge right now.';
    return new ConciergeHttpError(response.status, code, message);
  } catch {
    const fallbackMessage =
      response.status === 429
        ? 'You have reached the temporary AI request limit. Please wait a few minutes and try again.'
        : 'Unable to reach AI Concierge right now.';
    return new ConciergeHttpError(
      response.status,
      `HTTP_${response.status}`,
      fallbackMessage
    );
  }
}

async function executeConciergeFetch(
  fetchFn: typeof fetch,
  query: string,
  history: ConciergeHistoryMessage[],
  token: string | null,
  signal: AbortSignal
): Promise<Response> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'text/event-stream',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  return fetchFn(`${API_BASE_URL}/ai/concierge`, {
    method: 'POST',
    credentials: 'include',
    headers,
    body: JSON.stringify({ query, history }),
    signal,
  });
}

async function trySingleRefresh(
  fetchFn: typeof fetch,
  signal: AbortSignal
): Promise<{ accessToken: string; user: AuthUser } | null> {
  try {
    const res = await fetchFn(`${API_BASE_URL}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      signal,
    });
    if (!res.ok) return null;

    const json = (await res.json()) as {
      data?: { accessToken?: string; user?: AuthUser };
    };
    if (json.data?.accessToken && json.data.user) {
      return {
        accessToken: json.data.accessToken,
        user: json.data.user,
      };
    }
    return null;
  } catch {
    return null;
  }
}

function dispatchSseFrame(
  event: string,
  rawData: string,
  callbacks: ConciergeStreamCallbacks
): void {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawData);
  } catch {
    return;
  }

  if (event === 'listings') {
    callbacks.onListings(parsed as ConciergeListingsEvent);
  } else if (event === 'token') {
    callbacks.onToken(parsed as ConciergeTokenEvent);
  } else if (event === 'done') {
    callbacks.onDone(parsed as ConciergeDoneEvent);
  } else if (event === 'error') {
    callbacks.onError(parsed as ConciergeErrorEvent);
  }
}

/**
 * Streams POST /api/v1/ai/concierge over fetch ReadableStream + buffered SSE parser.
 * Handles single-retry 401 token refresh (with guest fallback) and clean AbortController stop.
 */
export async function streamConciergeRequest(
  params: StreamConciergeParams
): Promise<void> {
  const fetchFn = params.fetchImpl ?? fetch;

  let response = await executeConciergeFetch(
    fetchFn,
    params.query,
    params.history,
    params.accessToken,
    params.signal
  );

  // Single-retry token refresh on 401 for authenticated users (never loops)
  if (response.status === 401 && params.accessToken) {
    const refreshed = await trySingleRefresh(fetchFn, params.signal);
    if (refreshed) {
      params.onTokenRefreshed?.(refreshed.accessToken, refreshed.user);
      response = await executeConciergeFetch(
        fetchFn,
        params.query,
        params.history,
        refreshed.accessToken,
        params.signal
      );
    } else {
      // Refresh failed: clear expired auth and gracefully continue Concierge as guest
      params.onAuthExpired?.();
      response = await executeConciergeFetch(
        fetchFn,
        params.query,
        params.history,
        null,
        params.signal
      );
    }
  }

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  if (!response.body) {
    throw new ConciergeHttpError(
      502,
      'EMPTY_STREAM',
      'Streaming response body is unavailable in this browser.'
    );
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  const parser = createSseStreamParser();

  try {
    while (true) {
      if (params.signal.aborted) {
        await reader.cancel().catch(() => undefined);
        return;
      }

      const { value, done } = await reader.read();
      if (done) break;

      if (value) {
        const textChunk = decoder.decode(value, { stream: true });
        for (const frame of parser.push(textChunk)) {
          dispatchSseFrame(frame.event, frame.data, params.callbacks);
        }
      }
    }

    const tailText = decoder.decode();
    if (tailText) {
      for (const frame of parser.push(tailText)) {
        dispatchSseFrame(frame.event, frame.data, params.callbacks);
      }
    }

    for (const frame of parser.flush()) {
      dispatchSseFrame(frame.event, frame.data, params.callbacks);
    }
  } finally {
    reader.releaseLock();
  }
}