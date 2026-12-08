import {
  AlertCircle,
  Compass,
  Heart,
  Loader2,
  RefreshCw,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import {
  type FormEvent,
  type KeyboardEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { clearCredentials, setCredentials } from '../auth/authSlice';
import { useToggleFavoriteMutation } from '../listings/listingsApi';
import { CONDITION_LABELS } from '../listings/listingTypes';
import { SafeImage } from '../../shared/components/SafeImage';
import { formatPriceCents } from '../../shared/utils/formatPriceCents';
import {
  ConciergeHttpError,
  isAbortError,
  streamConciergeRequest,
} from './aiConciergeClient';
import type { ConciergeChatMessage, ConciergeListingItem } from './aiTypes';
import {
  buildAppliedFilterChips,
  buildConciergeHistoryPayload,
  CONCIERGE_QUERY_MAX_LENGTH,
  shouldShowFallbackBadge,
} from './aiUtils';
import { useConcierge } from './ConciergeContext';

const STARTER_PROMPTS = [
  'Laptop or electronics under $800',
  'Like-new sneakers under $100',
  'Bike ready to ride under $300',
  'Wireless headphones in great condition',
] as const;

export function AiConciergeDrawer() {
  const { isOpen, pendingRequest, closeConcierge, consumePendingRequest } =
    useConcierge();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const user = useAppSelector((state) => state.auth.user);
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const [toggleFavorite] = useToggleFavoriteMutation();

  const [messages, setMessages] = useState<ConciergeChatMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [lastFailedQuery, setLastFailedQuery] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const messagesRef = useRef<ConciergeChatMessage[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const lastConsumedPendingIdRef = useRef<number | null>(null);

  messagesRef.current = messages;

  const stopActiveStream = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsStreaming(false);
    setMessages((prev) =>
      prev.map((msg) =>
        msg.isStreaming ? { ...msg, isStreaming: false, wasAborted: true } : msg
      )
    );
  }, []);

  const handleClose = useCallback(() => {
    stopActiveStream();
    closeConcierge();
  }, [stopActiveStream, closeConcierge]);

  // Escape key & body scroll lock when drawer is open
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        handleClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 60);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
      window.clearTimeout(focusTimer);
    };
  }, [isOpen, handleClose]);

  // Auto-scroll smoothly when messages update
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [messages, isStreaming]);

  const sendQuery = useCallback(
    async (rawQuery: string, options?: { clearInput?: boolean }) => {
      const trimmed = rawQuery.trim().slice(0, CONCIERGE_QUERY_MAX_LENGTH);
      if (!trimmed) return;

      // Abort any previous in-flight stream before starting a new request
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }

      const historyPayload = buildConciergeHistoryPayload(messagesRef.current);
      const userMsgId = `u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const assistantMsgId = `a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

      setRequestError(null);
      setLastFailedQuery(null);
      setIsStreaming(true);

      if (options?.clearInput) {
        setInputValue('');
      }

      setMessages((prev) => [
        ...prev.map((m) => (m.isStreaming ? { ...m, isStreaming: false } : m)),
        {
          id: userMsgId,
          role: 'user',
          content: trimmed,
        },
        {
          id: assistantMsgId,
          role: 'assistant',
          content: '',
          isStreaming: true,
        },
      ]);

      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        await streamConciergeRequest({
          query: trimmed,
          history: historyPayload,
          accessToken,
          signal: controller.signal,
          onTokenRefreshed: (nextToken, nextUser) => {
            dispatch(
              setCredentials({ accessToken: nextToken, user: nextUser })
            );
          },
          onAuthExpired: () => {
            dispatch(clearCredentials());
          },
          callbacks: {
            onListings: (payload) => {
              setMessages((prev) =>
                prev.map((msg) =>
                  msg.id === assistantMsgId
                    ? {
                        ...msg,
                        listings: payload.items,
                        hasReceivedListings: true,
                        filtersApplied: payload.filtersApplied,
                        mode: payload.mode,
                        degraded: payload.mode === 'fallback' ? true : msg.degraded,
                      }
                    : msg
                )
              );
            },
            onToken: (payload) => {
              setMessages((prev) =>
                prev.map((msg) =>
                  msg.id === assistantMsgId
                    ? { ...msg, content: msg.content + payload.delta }
                    : msg
                )
              );
            },
            onDone: (payload) => {
              setMessages((prev) =>
                prev.map((msg) =>
                  msg.id === assistantMsgId
                    ? {
                        ...msg,
                        isStreaming: false,
                        degraded: payload.degraded,
                      }
                    : msg
                )
              );
            },
            onError: (payload) => {
              setMessages((prev) =>
                prev.map((msg) =>
                  msg.id === assistantMsgId
                    ? {
                        ...msg,
                        isStreaming: false,
                        errorMessage: payload.message,
                      }
                    : msg
                )
              );
              setRequestError(payload.message);
              setLastFailedQuery(trimmed);
            },
          },
        });
      } catch (err: unknown) {
        if (isAbortError(err) || controller.signal.aborted) {
          // Clean user-initiated abort: never surface AbortError as a failure
          setMessages((prev) =>
            prev.map((msg) =>
              msg.id === assistantMsgId
                ? { ...msg, isStreaming: false, wasAborted: true }
                : msg
            )
          );
          return;
        }

        const friendlyMessage =
          err instanceof ConciergeHttpError
            ? err.message
            : 'Connection issue while contacting AI Concierge. Please try again.';

        // Preserve user's input text on error so they don't lose their query
        setInputValue((prev) => (prev.trim().length === 0 ? trimmed : prev));
        setRequestError(friendlyMessage);
        setLastFailedQuery(trimmed);

        setMessages((prev) =>
          prev.filter((msg) => msg.id !== assistantMsgId && msg.id !== userMsgId)
        );
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
        setIsStreaming(false);
        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === assistantMsgId && msg.isStreaming
              ? { ...msg, isStreaming: false }
              : msg
          )
        );
      }
    },
    [accessToken, dispatch]
  );

  // Auto-submit query passed from Hero search bar or Discover header
  useEffect(() => {
    if (!isOpen || !pendingRequest) return;
    if (lastConsumedPendingIdRef.current === pendingRequest.id) return;

    lastConsumedPendingIdRef.current = pendingRequest.id;
    consumePendingRequest();
    void sendQuery(pendingRequest.query);
  }, [isOpen, pendingRequest, consumePendingRequest, sendQuery]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isStreaming) return;
    void sendQuery(inputValue, { clearInput: true });
  };

  const handleInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      if (!isStreaming) {
        void sendQuery(inputValue, { clearInput: true });
      }
    }
  };

  const handleClearConversation = () => {
    stopActiveStream();
    setMessages([]);
    setRequestError(null);
    setLastFailedQuery(null);
    setInputValue('');
    inputRef.current?.focus();
  };

  const handleCardFavoriteToggle = async (
    messageId: string,
    item: ConciergeListingItem
  ) => {
    if (!user) {
      handleClose();
      navigate('/login', {
        state: { from: `${location.pathname}${location.search}` },
      });
      return;
    }

    const nextFavorited = !item.isFavorited;

    // Optimistically update the Concierge card UI immediately
    setMessages((prev) =>
      prev.map((msg) => {
        if (msg.id !== messageId || !msg.listings) return msg;
        return {
          ...msg,
          listings: msg.listings.map((l) =>
            l.id === item.id ? { ...l, isFavorited: nextFavorited } : l
          ),
        };
      })
    );

    try {
      await toggleFavorite({
        listingId: item.id,
        nextFavorited,
      }).unwrap();
    } catch {
      // Revert optimistic toggle on failure
      setMessages((prev) =>
        prev.map((msg) => {
          if (msg.id !== messageId || !msg.listings) return msg;
          return {
            ...msg,
            listings: msg.listings.map((l) =>
              l.id === item.id ? { ...l, isFavorited: item.isFavorited } : l
            ),
          };
        })
      );
    }
  };

  if (!isOpen) return null;

  const trimmedLength = inputValue.trim().length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-concierge-title"
      className="fixed inset-0 z-50 flex justify-end"
    >
      {/* Backdrop */}
      <div
        onClick={handleClose}
        className="fixed inset-0 bg-black/70 backdrop-blur-sm"
      />

      {/* Slide-Over Panel (Full screen on mobile, 520px right drawer on desktop) */}
      <div className="relative z-10 flex h-full w-full max-w-xl flex-col border-l border-[#26282e] bg-[#121316] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#22242a] bg-[#151619] px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#d6b685]/40 bg-[#24201a] text-[#d6b685]">
              <Sparkles className="h-5 w-5" />
            </span>
            <div>
              <h2
                id="ai-concierge-title"
                className="text-base font-bold tracking-tight text-[#f5f3ef]"
              >
                Ask AI Concierge
              </h2>
              <p className="text-xs text-[#b6b3ac]">
                Instant recommendations from live available listings
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={handleClearConversation}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#2c2f36] bg-[#181a1f] px-3 text-xs font-medium text-[#d2cfc8] transition hover:border-[#d6b685]/60 hover:text-[#f5f3ef]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Clear</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close AI Concierge"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#2c2f36] bg-[#181a1f] text-[#b6b3ac] transition hover:border-[#363941] hover:text-[#f5f3ef]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Stream Content */}
        <div
          ref={scrollRef}
          className="flex-1 space-y-5 overflow-y-auto px-4 py-5 sm:px-5"
        >
          {messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#d6b685]/35 bg-[#24201a] text-[#d6b685]">
                <Sparkles className="h-7 w-7" />
              </span>
              <h3 className="mt-4 text-lg font-bold text-[#f5f3ef]">
                What are you shopping for today?
              </h3>
              <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-[#b6b3ac]">
                Describe your budget, item, or condition in plain English. I
                only recommend real, currently available listings on Swaply.
              </p>

              <div className="mt-6 grid w-full max-w-md grid-cols-1 gap-2.5 sm:grid-cols-2">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendQuery(prompt)}
                    className="rounded-2xl border border-[#26282e] bg-[#151619] px-4 py-3 text-left text-xs font-medium text-[#e5e2dc] transition hover:border-[#d6b685]/60 hover:bg-[#1b1916] hover:text-[#d6b685]"
                  >
                    “{prompt}”
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              if (msg.role === 'user') {
                return (
                  <div key={msg.id} className="flex justify-end">
                    <div className="max-w-[85%] rounded-2xl rounded-br-md bg-[#d6b685] px-4 py-2.5 text-sm font-medium text-[#141414]">
                      {msg.content}
                    </div>
                  </div>
                );
              }

              const filterChips = buildAppliedFilterChips(msg.filtersApplied);
              const showFallback = shouldShowFallbackBadge(
                msg.mode,
                msg.degraded
              );

              return (
                <div key={msg.id} className="space-y-3">
                  {/* Applied Filters + Fallback Mode Badge */}
                  {(filterChips.length > 0 || showFallback) && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {showFallback && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#d6b685]/40 bg-[#24201a] px-2.5 py-0.5 text-[11px] font-medium text-[#d6b685]">
                          <Compass className="h-3 w-3" />
                          <span>Instant catalog search</span>
                        </span>
                      )}
                      {filterChips.map((chip) => (
                        <span
                          key={chip}
                          className="rounded-full border border-[#2c2f36] bg-[#181a1f] px-2.5 py-0.5 text-[11px] font-medium text-[#d2cfc8]"
                        >
                          {chip}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Retrieved Real Listings Cards */}
                  {msg.hasReceivedListings && (
                    <div>
                      {msg.listings && msg.listings.length > 0 ? (
                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                          {msg.listings.map((item) => (
                            <div
                              key={item.id}
                              className="group relative flex overflow-hidden rounded-2xl border border-[#26282e] bg-[#151619] transition hover:border-[#d6b685]/60"
                            >
                              <Link
                                to={`/listings/${item.id}`}
                                onClick={handleClose}
                                className="flex min-w-0 flex-1 items-center gap-3 p-2.5"
                              >
                                <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-[#f4efe6]">
                                  <SafeImage
                                    src={item.images[0] ?? null}
                                    alt={item.title}
                                    className="h-full w-full object-cover"
                                  />
                                </div>
                                <div className="min-w-0 flex-1 pr-6">
                                  <p className="truncate text-xs font-semibold text-[#f5f3ef] group-hover:text-[#d6b685]">
                                    {item.title}
                                  </p>
                                  <p className="mt-0.5 text-sm font-bold text-[#d6b685]">
                                    {formatPriceCents(item.priceCents)}
                                  </p>
                                  <p className="mt-0.5 truncate text-[11px] text-[#9c9992]">
                                    {CONDITION_LABELS[item.condition]}
                                  </p>
                                </div>
                              </Link>

                              <button
                                type="button"
                                aria-label={
                                  item.isFavorited
                                    ? `Remove ${item.title} from favorites`
                                    : `Save ${item.title} to favorites`
                                }
                                aria-pressed={item.isFavorited}
                                onClick={() =>
                                  void handleCardFavoriteToggle(msg.id, item)
                                }
                                className="absolute top-2 right-2 flex h-7 w-7 items-center justify-center rounded-full border border-[#2c2f36] bg-[#181a1f]/90 text-[#d2cfc8] transition hover:border-[#d6b685]/60 hover:text-[#d6b685]"
                              >
                                <Heart
                                  className={`h-3.5 w-3.5 ${
                                    item.isFavorited
                                      ? 'fill-[#d6b685] text-[#d6b685]'
                                      : ''
                                  }`}
                                />
                              </button>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#26282e] bg-[#151619] px-4 py-3 text-xs text-[#b6b3ac]">
                          <span>No matching available items found.</span>
                          <Link
                            to="/discover"
                            onClick={handleClose}
                            className="shrink-0 font-semibold text-[#d6b685] hover:underline"
                          >
                            Browse Discover →
                          </Link>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Assistant Text Bubble */}
                  <div className="rounded-2xl rounded-bl-md border border-[#26282e] bg-[#151619] px-4 py-3 text-sm leading-relaxed text-[#f5f3ef]">
                    {msg.content ? (
                      <p className="whitespace-pre-wrap">
                        {msg.content}
                        {msg.isStreaming && (
                          <span
                            aria-hidden="true"
                            className="ml-0.5 inline-block h-4 w-1.5 animate-pulse bg-[#d6b685] align-middle"
                          />
                        )}
                      </p>
                    ) : msg.isStreaming ? (
                      <div className="flex items-center gap-2 text-xs text-[#b6b3ac]">
                        <Loader2 className="h-4 w-4 animate-spin text-[#d6b685]" />
                        <span>Searching catalog &amp; preparing recommendations...</span>
                      </div>
                    ) : msg.wasAborted ? (
                      <p className="text-xs text-[#8b8882]">
                        Generation stopped.
                      </p>
                    ) : null}

                    {msg.errorMessage && (
                      <p className="mt-2 text-xs text-rose-300">
                        {msg.errorMessage}
                      </p>
                    )}
                  </div>
                </div>
              );
            })
          )}

          {/* Friendly Error Alert with Retry */}
          {requestError && (
            <div
              role="alert"
              className="flex flex-col gap-3 rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 text-xs text-amber-200 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                <span>{requestError}</span>
              </div>
              {lastFailedQuery && (
                <button
                  type="button"
                  onClick={() => void sendQuery(lastFailedQuery)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#d6b685] px-3 py-1.5 text-xs font-semibold text-[#141414]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Retry</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Footer Composer */}
        <form
          onSubmit={handleSubmit}
          className="border-t border-[#22242a] bg-[#151619] p-4"
        >
          {isStreaming && (
            <div className="mb-3 flex justify-center">
              <button
                type="button"
                onClick={stopActiveStream}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#363941] bg-[#1c1e22] px-4 py-1.5 text-xs font-semibold text-[#f5f3ef] transition hover:border-[#d6b685]/60 hover:text-[#d6b685]"
              >
                <Square className="h-3 w-3 fill-current" />
                <span>Stop generating</span>
              </button>
            </div>
          )}

          <div className="flex items-center gap-2">
            <input
              ref={inputRef}
              type="text"
              maxLength={CONCIERGE_QUERY_MAX_LENGTH}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleInputKeyDown}
              disabled={isStreaming}
              placeholder="Ask e.g. 'Wireless headphones under $200'..."
              aria-label="Ask AI Concierge"
              className="h-11 flex-1 rounded-xl border border-[#2c2f36] bg-[#1b1d22] px-4 text-sm text-[#f5f3ef] placeholder-[#7e7b75] focus:border-[#d6b685] focus:outline-none disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={isStreaming || trimmedLength === 0}
              aria-label="Send AI search query"
              className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#d6b685] px-4 text-sm font-semibold text-[#141414] transition hover:bg-[#e2c598] disabled:cursor-not-allowed disabled:bg-[#26282e] disabled:text-[#8b8882]"
            >
              <Send className="h-4 w-4" />
              <span className="hidden sm:inline">Ask</span>
            </button>
          </div>

          <div className="mt-1.5 flex items-center justify-between px-1 text-[11px] text-[#8b8882]">
            <span>Grounded only in live available Swaply listings</span>
            <span>
              {trimmedLength}/{CONCIERGE_QUERY_MAX_LENGTH}
            </span>
          </div>
        </form>
      </div>
    </div>
  );
}