import { configureStore } from '@reduxjs/toolkit';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { Provider } from 'react-redux';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  isAbortError,
  streamConciergeRequest,
} from '../features/ai/aiConciergeClient';
import {
  AiListingDraftPanel,
  type ListingDraftFormValues,
} from '../features/ai/AiListingDraftPanel';
import type { ConciergeChatMessage } from '../features/ai/aiTypes';
import {
  buildAppliedFilterChips,
  buildConciergeHistoryPayload,
  centsToDollarInputString,
  createSseStreamParser,
  isValidCloudinaryImageUrl,
  shouldShowFallbackBadge,
} from '../features/ai/aiUtils';
import { authReducer } from '../features/auth/authSlice';
import { baseApi } from '../shared/api/baseApi';
import { toastReducer } from '../shared/toast/toastSlice';

function createTestStore() {
  return configureStore({
    reducer: {
      auth: authReducer,
      toast: toastReducer,
      [baseApi.reducerPath]: baseApi.reducer,
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().concat(baseApi.middleware),
  });
}

function createChunkedResponse(chunks: string[]): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(encoder.encode(chunk));
      }
      controller.close();
    },
  });

  return new Response(stream, {
    status: 200,
    headers: { 'Content-Type': 'text/event-stream' },
  });
}

function DraftPanelHarness({
  coverImageUrl,
}: {
  coverImageUrl?: string;
}) {
  const [values, setValues] = useState<ListingDraftFormValues>({
    title: 'Initial Title',
    description: 'Initial Description',
    category: 'OTHER',
    condition: 'GOOD',
    price: '50',
  });

  return (
    <div>
      <AiListingDraftPanel
        coverImageUrl={coverImageUrl}
        currentValues={values}
        onApplyDraft={setValues}
      />
      <output data-testid="form-title">{values.title}</output>
      <output data-testid="form-description">{values.description}</output>
      <output data-testid="form-category">{values.category}</output>
      <output data-testid="form-condition">{values.condition}</output>
      <output data-testid="form-price">{values.price}</output>
    </div>
  );
}

describe('Buffered SSE Stream Parser & Concierge Stream Client', () => {
  it('correctly parses SSE events split across arbitrary TCP chunk boundaries', () => {
    const parser = createSseStreamParser();

    const f1 = parser.push('ev');
    expect(f1).toEqual([]);

    const f2 = parser.push('ent: listings\r\nda');
    expect(f2).toEqual([]);

    const f3 = parser.push('ta: {"items":[],"mode":"fallback"}\r\n\r\nevent: tok');
    expect(f3).toEqual([
      { event: 'listings', data: '{"items":[],"mode":"fallback"}' },
    ]);

    const f4 = parser.push(
      'en\ndata: {"delta":"Hello "}\n\nevent: token\ndata: {"delta":"world"}\n\nevent: done\ndata: {"finishReason":"stop","latencyMs":42,"degraded":true}'
    );
    expect(f4).toEqual([
      { event: 'token', data: '{"delta":"Hello "}' },
      { event: 'token', data: '{"delta":"world"}' },
    ]);

    const tail = parser.flush();
    expect(tail).toEqual([
      {
        event: 'done',
        data: '{"finishReason":"stop","latencyMs":42,"degraded":true}',
      },
    ]);
  });

  it('streams listings -> tokens -> done -> error events over fetch ReadableStream', async () => {
    const onListings = vi.fn();
    const onToken = vi.fn();
    const onDone = vi.fn();
    const onError = vi.fn();

    const mockFetch: typeof fetch = vi.fn().mockResolvedValue(
      createChunkedResponse([
        'event: listings\ndata: {"items":[],"mode":"semantic","filtersApplied":{"maxPriceCents":30000,"keywords":["bike"]}}\n\n',
        'event: token\ndata: {"delta":"Great "}\n\nevent: tok',
        'en\ndata: {"delta":"choice!"}\n\n',
        'event: error\ndata: {"code":"PARTIAL","message":"minor notice"}\n\n',
        'event: done\ndata: {"finishReason":"stop","latencyMs":120,"degraded":false}\n\n',
      ])
    );

    const controller = new AbortController();
    await streamConciergeRequest({
      query: 'Bike under $300',
      history: [],
      accessToken: 'test-token',
      signal: controller.signal,
      fetchImpl: mockFetch,
      callbacks: { onListings, onToken, onDone, onError },
    });

    expect(onListings).toHaveBeenCalledTimes(1);
    expect(onToken).toHaveBeenNthCalledWith(1, { delta: 'Great ' });
    expect(onToken).toHaveBeenNthCalledWith(2, { delta: 'choice!' });
    expect(onError).toHaveBeenCalledWith({
      code: 'PARTIAL',
      message: 'minor notice',
    });
    expect(onDone).toHaveBeenCalledWith({
      finishReason: 'stop',
      latencyMs: 120,
      degraded: false,
    });
  });

  it('cleanly stops streaming when AbortController is aborted mid-stream', async () => {
    const controller = new AbortController();
    const encoder = new TextEncoder();
    const cancelSpy = vi.fn();

    let chunkIndex = 0;
    const stream = new ReadableStream<Uint8Array>({
      pull(ctrl) {
        if (chunkIndex === 0) {
          chunkIndex += 1;
          ctrl.enqueue(
            encoder.encode('event: token\ndata: {"delta":"First "}\n\n')
          );
        } else {
          ctrl.enqueue(
            encoder.encode('event: token\ndata: {"delta":"ShouldNotEmit"}\n\n')
          );
        }
      },
      cancel() {
        cancelSpy();
      },
    });

    const mockFetch: typeof fetch = vi.fn().mockResolvedValue(
      new Response(stream, {
        status: 200,
        headers: { 'Content-Type': 'text/event-stream' },
      })
    );

    const onToken = vi.fn(() => {
      controller.abort();
    });

    await streamConciergeRequest({
      query: 'headphones',
      history: [],
      accessToken: null,
      signal: controller.signal,
      fetchImpl: mockFetch,
      callbacks: {
        onListings: vi.fn(),
        onToken,
        onDone: vi.fn(),
        onError: vi.fn(),
      },
    });

    expect(onToken).toHaveBeenCalledTimes(1);
    expect(onToken).toHaveBeenCalledWith({ delta: 'First ' });
    expect(cancelSpy).toHaveBeenCalledTimes(1);
    expect(isAbortError(new DOMException('Aborted', 'AbortError'))).toBe(true);
  });
});

describe('Concierge History Window, Filter Chips & Fallback Badge Helpers', () => {
  it('caps history to the last 6 valid messages and excludes errored/empty entries', () => {
    const rawMessages: ConciergeChatMessage[] = [
      { id: '1', role: 'user', content: 'Msg 1' },
      { id: '2', role: 'assistant', content: 'Msg 2' },
      { id: '3', role: 'user', content: '   ' },
      { id: '4', role: 'assistant', content: 'Errored', errorMessage: 'fail' },
      { id: '5', role: 'user', content: 'Msg 3' },
      { id: '6', role: 'assistant', content: 'Msg 4' },
      { id: '7', role: 'user', content: 'Msg 5' },
      { id: '8', role: 'assistant', content: 'Msg 6' },
      { id: '9', role: 'user', content: 'Msg 7' },
      { id: '10', role: 'assistant', content: 'Msg 8' },
    ];

    const history = buildConciergeHistoryPayload(rawMessages);
    expect(history).toHaveLength(6);
    expect(history.map((m) => m.content)).toEqual([
      'Msg 3',
      'Msg 4',
      'Msg 5',
      'Msg 6',
      'Msg 7',
      'Msg 8',
    ]);
  });

  it('detects fallback badge state, builds filter chips, validates Cloudinary URLs, and formats cents', () => {
    expect(shouldShowFallbackBadge('fallback', false)).toBe(true);
    expect(shouldShowFallbackBadge('semantic', true)).toBe(true);
    expect(shouldShowFallbackBadge('semantic', false)).toBe(false);

    expect(
      buildAppliedFilterChips({
        category: 'ELECTRONICS',
        condition: 'LIKE_NEW',
        maxPriceCents: 30000,
        keywords: ['headphones'],
      })
    ).toEqual(['Electronics', 'Like new', 'Max $300']);

    expect(
      isValidCloudinaryImageUrl(
        'https://res.cloudinary.com/demo/image/upload/v1/item.jpg'
      )
    ).toBe(true);
    expect(isValidCloudinaryImageUrl('http://localhost:4001/a.png')).toBe(
      false
    );
    expect(centsToDollarInputString(18500)).toBe('185');
    expect(centsToDollarInputString(4999)).toBe('49.99');
  });
});

describe('AiListingDraftPanel (/sell AI Auto-Fill, Undo & 503/429 Error Handling)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows inline hint when neither photo nor notes are provided', () => {
    render(
      <Provider store={createTestStore()}>
        <DraftPanelHarness />
      </Provider>
    );

    fireEvent.click(screen.getByRole('button', { name: /AI Auto-Fill/i }));
    fireEvent.click(screen.getByRole('button', { name: /Generate Draft/i }));

    expect(
      screen.getByRole('alert')
    ).toHaveTextContent('Upload a photo or add brief notes first.');
  });

  it('applies generated draft, displays reasoning, and restores previous values on 1-click Undo', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          data: {
            draft: {
              title: 'Sony WH-1000XM4 Wireless Headphones',
              description: 'Clean noise-cancelling headphones with case.',
              category: 'ELECTRONICS',
              condition: 'LIKE_NEW',
              suggestedPriceCents: 18500,
              reasoning: 'Similar like-new units sell around $185.',
            },
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    render(
      <Provider store={createTestStore()}>
        <DraftPanelHarness coverImageUrl="https://res.cloudinary.com/demo/image/upload/v1/sony.jpg" />
      </Provider>
    );

    fireEvent.click(screen.getByRole('button', { name: /AI Auto-Fill/i }));
    fireEvent.click(screen.getByRole('button', { name: /Generate Draft/i }));

    await waitFor(() => {
      expect(screen.getByTestId('form-title')).toHaveTextContent(
        'Sony WH-1000XM4 Wireless Headphones'
      );
    });

    expect(screen.getByTestId('form-category')).toHaveTextContent('ELECTRONICS');
    expect(screen.getByTestId('form-condition')).toHaveTextContent('LIKE_NEW');
    expect(screen.getByTestId('form-price')).toHaveTextContent('185');
    expect(
      screen.getByText('Similar like-new units sell around $185.')
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Undo AI fill/i }));

    expect(screen.getByTestId('form-title')).toHaveTextContent('Initial Title');
    expect(screen.getByTestId('form-description')).toHaveTextContent(
      'Initial Description'
    );
    expect(screen.getByTestId('form-category')).toHaveTextContent('OTHER');
    expect(screen.getByTestId('form-condition')).toHaveTextContent('GOOD');
    expect(screen.getByTestId('form-price')).toHaveTextContent('50');
  });

  it('handles 503 AI_UNAVAILABLE and 429 cleanly without wiping existing form values', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    fetchSpy.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          error: { code: 'AI_UNAVAILABLE', message: 'Provider offline' },
        }),
        { status: 503, headers: { 'Content-Type': 'application/json' } }
      )
    );
    fetchSpy.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          error: { code: 'AI_RATE_LIMIT_EXCEEDED', message: 'Slow down' },
        }),
        { status: 429, headers: { 'Content-Type': 'application/json' } }
      )
    );

    render(
      <Provider store={createTestStore()}>
        <DraftPanelHarness />
      </Provider>
    );

    fireEvent.click(screen.getByRole('button', { name: /AI Auto-Fill/i }));
    fireEvent.change(screen.getByLabelText(/Brief item notes/i), {
      target: { value: 'MacBook Pro 14 M3, mint condition' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Generate Draft/i }));
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        /AI assistant is temporarily unavailable/i
      );
    });
    expect(screen.getByTestId('form-title')).toHaveTextContent('Initial Title');

    fireEvent.click(screen.getByRole('button', { name: /Generate Draft/i }));
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        /Too many AI draft requests/i
      );
    });
    expect(screen.getByTestId('form-title')).toHaveTextContent('Initial Title');
  });
});
