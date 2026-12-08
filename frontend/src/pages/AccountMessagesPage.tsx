import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  CheckCheck,
  Compass,
  Loader2,
  MessageSquare,
  RefreshCw,
  Send,
} from 'lucide-react';
import {
  type FormEvent,
  type KeyboardEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import {
  chatApi,
  useGetConversationMessagesQuery,
  useGetConversationsQuery,
  useLazyGetConversationMessagesQuery,
  useMarkConversationReadMutation,
  useSendMessageMutation,
} from '../features/chat/chatApi';
import type { ChatMessage } from '../features/chat/chatTypes';
import {
  applyReadReceiptToMessages,
  formatChatTimestamp,
  getLastReadOwnMessageId,
  mergeUniqueMessages,
  MESSAGE_MAX_LENGTH,
  shouldSubmitComposerKey,
  sortConversationsByLatest,
  validateMessageDraft,
} from '../features/chat/chatUtils';
import { STATUS_LABELS } from '../features/listings/listingTypes';
import { Avatar } from '../shared/components/Avatar';
import { SafeImage } from '../shared/components/SafeImage';
import { useRealtime } from '../shared/socket/RealtimeProvider';
import { pushToast } from '../shared/toast/toastSlice';
import { parseApiError } from '../shared/utils/apiError';
import { formatPriceCents } from '../shared/utils/formatPriceCents';

const TYPING_THROTTLE_MS = 1200;
const TYPING_STOP_IDLE_MS = 1800;
const NEAR_BOTTOM_THRESHOLD_PX = 90;

export function AccountMessagesPage() {
  const user = useAppSelector((state) => state.auth.user);
  const dispatch = useAppDispatch();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeConversationId = searchParams.get('conversationId')?.trim() || null;

  const {
    setActiveConversationId,
    isPeerTyping,
    emitTypingStart,
    emitTypingStop,
    subscribeMessageNew,
    subscribeMessagesRead,
  } = useRealtime();

  const {
    data: convListData,
    isLoading: isLoadingConvs,
    isError: isConvsError,
    isFetching: isFetchingConvs,
    refetch: refetchConvs,
  } = useGetConversationsQuery();

  const conversations = convListData?.data.items ?? [];
  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConversationId) ?? null,
    [conversations, activeConversationId]
  );

  const {
    data: initialMessagesData,
    isLoading: isLoadingMessages,
    isError: isMessagesError,
    refetch: refetchMessages,
  } = useGetConversationMessagesQuery(
    { conversationId: activeConversationId ?? '', limit: 30 },
    { skip: !activeConversationId }
  );

  const [fetchOlderMessages, { isFetching: isLoadingOlder }] =
    useLazyGetConversationMessagesQuery();
  const [sendMessage, { isLoading: isSending }] = useSendMessageMutation();
  const [markConversationRead] = useMarkConversationReadMutation();

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [composerError, setComposerError] = useState<string | null>(null);
  const [showNewMessagesPill, setShowNewMessagesPill] = useState(false);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const pendingScrollAdjustRef = useRef<{
    prevHeight: number;
    prevTop: number;
  } | null>(null);
  const shouldScrollToBottomRef = useRef(false);
  const lastReadCallSignatureRef = useRef<string>('');
  const isTypingActiveRef = useRef(false);
  const lastTypingEmitAtRef = useRef(0);
  const typingIdleTimerRef = useRef<number | null>(null);

  const isNearBottom = useCallback((): boolean => {
    const el = scrollContainerRef.current;
    if (!el) return true;
    return el.scrollHeight - el.scrollTop - el.clientHeight <= NEAR_BOTTOM_THRESHOLD_PX;
  }, []);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    const el = scrollContainerRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior });
    setShowNewMessagesPill(false);
  }, []);

  const stopTypingNow = useCallback(
    (convId: string | null) => {
      if (typingIdleTimerRef.current !== null) {
        window.clearTimeout(typingIdleTimerRef.current);
        typingIdleTimerRef.current = null;
      }
      if (isTypingActiveRef.current && convId) {
        emitTypingStop(convId);
      }
      isTypingActiveRef.current = false;
    },
    [emitTypingStop]
  );

  // Sync active conversation ID into RealtimeProvider (for toast suppression & unread sync)
  useEffect(() => {
    setActiveConversationId(activeConversationId);
    return () => {
      setActiveConversationId(null);
    };
  }, [activeConversationId, setActiveConversationId]);

  // Reset stream state when switching conversations
  useEffect(() => {
    setMessages([]);
    setNextCursor(null);
    setComposerError(null);
    setShowNewMessagesPill(false);
    lastReadCallSignatureRef.current = '';
    shouldScrollToBottomRef.current = true;

    return () => {
      stopTypingNow(activeConversationId);
    };
  }, [activeConversationId, stopTypingNow]);

  // Hydrate messages from initial query without wiping out fresher socket messages
  useEffect(() => {
    if (!activeConversationId || !initialMessagesData) return;
    setMessages((prev) =>
      mergeUniqueMessages(prev, initialMessagesData.data.items)
    );
    setNextCursor((prev) =>
      prev === null ? initialMessagesData.data.nextCursor : prev
    );
  }, [activeConversationId, initialMessagesData]);

  // Preserve scroll position on prepend OR auto-scroll on initial load / own send
  useLayoutEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    if (pendingScrollAdjustRef.current) {
      const { prevHeight, prevTop } = pendingScrollAdjustRef.current;
      el.scrollTop = el.scrollHeight - prevHeight + prevTop;
      pendingScrollAdjustRef.current = null;
      return;
    }

    if (shouldScrollToBottomRef.current && messages.length > 0) {
      el.scrollTop = el.scrollHeight;
      shouldScrollToBottomRef.current = false;
      setShowNewMessagesPill(false);
    }
  }, [messages]);

  // Auto-read when opening an active conversation with unread messages or returning to visible tab
  const triggerReadIfNeeded = useCallback(() => {
    if (!activeConversationId || !user) return;
    if (
      typeof document !== 'undefined' &&
      document.visibilityState !== 'visible'
    ) {
      return;
    }

    const hasUnreadInList = (activeConversation?.unreadCount ?? 0) > 0;
    const latestUnreadIncoming = [...messages]
      .reverse()
      .find((m) => m.senderId !== user.id && m.readAt === null);

    if (!hasUnreadInList && !latestUnreadIncoming) return;

    const sig = `${activeConversationId}:${latestUnreadIncoming?.id ?? 'list'}:${activeConversation?.unreadCount ?? 0}`;
    if (lastReadCallSignatureRef.current === sig) return;
    lastReadCallSignatureRef.current = sig;

    void markConversationRead(activeConversationId);
  }, [
    activeConversationId,
    activeConversation?.unreadCount,
    messages,
    user,
    markConversationRead,
  ]);

  useEffect(() => {
    triggerReadIfNeeded();
  }, [triggerReadIfNeeded]);

  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        triggerReadIfNeeded();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () =>
      document.removeEventListener('visibilitychange', handleVisibility);
  }, [triggerReadIfNeeded]);

  // Subscribe to real-time message:new and messages:read for active conversation
  useEffect(() => {
    if (!activeConversationId || !user) return;

    const unsubMessage = subscribeMessageNew((payload) => {
      if (payload.conversationId !== activeConversationId) return;

      const wasAtBottom = isNearBottom();
      const isOwn = payload.message.senderId === user.id;

      setMessages((prev) => mergeUniqueMessages(prev, [payload.message]));

      if (isOwn || wasAtBottom) {
        shouldScrollToBottomRef.current = true;
      } else {
        setShowNewMessagesPill(true);
      }

      if (
        !isOwn &&
        typeof document !== 'undefined' &&
        document.visibilityState === 'visible'
      ) {
        void markConversationRead(activeConversationId);
      }
    });

    const unsubRead = subscribeMessagesRead((payload) => {
      if (payload.conversationId !== activeConversationId) return;
      setMessages((prev) =>
        applyReadReceiptToMessages(prev, payload.readByUserId, payload.readAt)
      );
    });

    return () => {
      unsubMessage();
      unsubRead();
    };
  }, [
    activeConversationId,
    user,
    subscribeMessageNew,
    subscribeMessagesRead,
    isNearBottom,
    markConversationRead,
  ]);

  const handleSelectConversation = (conversationId: string) => {
    setSearchParams({ conversationId });
  };

  const handleBackToList = () => {
    setSearchParams({});
  };

  const handleLoadOlder = async () => {
    if (!activeConversationId || !nextCursor || isLoadingOlder) return;
    const el = scrollContainerRef.current;
    const prevHeight = el?.scrollHeight ?? 0;
    const prevTop = el?.scrollTop ?? 0;

    try {
      const res = await fetchOlderMessages(
        { conversationId: activeConversationId, before: nextCursor, limit: 30 },
        false
      ).unwrap();

      pendingScrollAdjustRef.current = { prevHeight, prevTop };
      setMessages((prev) => mergeUniqueMessages(res.data.items, prev));
      setNextCursor(res.data.nextCursor);
    } catch (err: unknown) {
      const parsed = parseApiError(err, 'Could not load older messages.');
      dispatch(
        pushToast({
          variant: 'error',
          title: 'Failed to load history',
          description: parsed.message,
        })
      );
    }
  };

  const handleDraftChange = (value: string) => {
    setDraft(value);
    if (composerError) setComposerError(null);

    if (!activeConversationId) return;

    if (value.trim().length === 0) {
      stopTypingNow(activeConversationId);
      return;
    }

    const now = Date.now();
    if (
      !isTypingActiveRef.current ||
      now - lastTypingEmitAtRef.current >= TYPING_THROTTLE_MS
    ) {
      emitTypingStart(activeConversationId);
      isTypingActiveRef.current = true;
      lastTypingEmitAtRef.current = now;
    }

    if (typingIdleTimerRef.current !== null) {
      window.clearTimeout(typingIdleTimerRef.current);
    }
    typingIdleTimerRef.current = window.setTimeout(() => {
      stopTypingNow(activeConversationId);
    }, TYPING_STOP_IDLE_MS);
  };

  const submitDraft = async () => {
    if (!activeConversationId || isSending) return;
    setComposerError(null);

    const validation = validateMessageDraft(draft);
    if (!validation.valid) {
      if (draft.length > 0) {
        setComposerError(validation.error ?? 'Invalid message');
      }
      return;
    }

    stopTypingNow(activeConversationId);

    try {
      const res = await sendMessage({
        conversationId: activeConversationId,
        content: validation.trimmed,
      }).unwrap();

      const sent = res.data.message;
      setDraft('');
      shouldScrollToBottomRef.current = true;
      setMessages((prev) => mergeUniqueMessages(prev, [sent]));

      // Optimistically keep conversation list sorted & updated immediately
      dispatch(
        chatApi.util.updateQueryData('getConversations', undefined, (listDraft) => {
          const target = listDraft.data.items.find(
            (c) => c.id === activeConversationId
          );
          if (target) {
            target.lastMessage = sent;
            target.updatedAt = sent.createdAt;
            listDraft.data.items = sortConversationsByLatest(
              listDraft.data.items
            );
          }
        })
      );
    } catch (err: unknown) {
      // Keep user's typed text intact on 429 or network error
      const parsed = parseApiError(
        err,
        'Could not send message. Please try again.'
      );
      setComposerError(parsed.message);
      dispatch(
        pushToast({
          variant: 'error',
          title:
            parsed.status === 429
              ? 'Sending too fast'
              : 'Message failed to send',
          description: parsed.message,
        })
      );
    }
  };

  const handleFormSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void submitDraft();
  };

  const handleComposerKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (
      shouldSubmitComposerKey({
        key: event.key,
        shiftKey: event.shiftKey,
        isComposing: event.nativeEvent.isComposing,
      })
    ) {
      event.preventDefault();
      void submitDraft();
    }
  };

  const lastReadOwnMessageId = useMemo(
    () => (user ? getLastReadOwnMessageId(messages, user.id) : null),
    [messages, user]
  );

  const peerIsTyping = activeConversationId
    ? isPeerTyping(activeConversationId)
    : false;
  const trimmedDraftLength = draft.trim().length;

  return (
    <div className="overflow-hidden rounded-3xl border border-[#26282e] bg-[#151619]">
      <div className="grid h-[72vh] min-h-[540px] max-h-[780px] grid-cols-1 md:grid-cols-[310px_minmax(0,1fr)]">
        {/* Left Pane: Conversations List */}
        <section
          aria-label="Conversations"
          className={`flex min-h-0 flex-col border-r border-[#22242a] ${
            activeConversationId ? 'hidden md:flex' : 'flex'
          }`}
        >
          <div className="border-b border-[#22242a] px-5 py-4">
            <h1 className="text-lg font-bold tracking-tight text-[#f5f3ef]">
              Messages
            </h1>
            <p className="mt-0.5 text-xs text-[#b6b3ac]">
              {conversations.length}{' '}
              {conversations.length === 1 ? 'conversation' : 'conversations'}
            </p>
          </div>

          <div className="flex-1 overflow-y-auto">
            {isLoadingConvs ? (
              <div className="space-y-2 p-3">
                {Array.from({ length: 5 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-20 animate-pulse rounded-2xl bg-[#181a1f]"
                  />
                ))}
              </div>
            ) : isConvsError ? (
              <div className="p-6 text-center">
                <AlertCircle className="mx-auto h-7 w-7 text-rose-400" />
                <p className="mt-2 text-sm font-medium text-[#f5f3ef]">
                  Failed to load chats
                </p>
                <button
                  type="button"
                  disabled={isFetchingConvs}
                  onClick={() => void refetchConvs()}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#d6b685] px-3.5 py-2 text-xs font-semibold text-[#141414]"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${isFetchingConvs ? 'animate-spin' : ''}`}
                  />
                  <span>Retry</span>
                </button>
              </div>
            ) : conversations.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center p-6 text-center">
                <MessageSquare className="h-8 w-8 text-[#d6b685]" />
                <p className="mt-3 text-sm font-semibold text-[#f5f3ef]">
                  No conversations yet
                </p>
                <p className="mt-1 text-xs text-[#b6b3ac]">
                  Message a seller from any listing page to start chatting.
                </p>
                <Link
                  to="/discover"
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#d6b685] px-4 py-2 text-xs font-semibold text-[#141414]"
                >
                  <Compass className="h-3.5 w-3.5" />
                  <span>Explore Discover</span>
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-[#22242a]">
                {conversations.map((conv) => {
                  const isSelected = conv.id === activeConversationId;
                  const peerName =
                    `${conv.peer.firstName} ${conv.peer.lastName}`.trim() ||
                    `@${conv.peer.username}`;

                  return (
                    <button
                      key={conv.id}
                      type="button"
                      onClick={() => handleSelectConversation(conv.id)}
                      className={`flex w-full items-start gap-3 px-4 py-3.5 text-left transition ${
                        isSelected
                          ? 'bg-[#24201a] ring-1 ring-inset ring-[#d6b685]/40'
                          : 'hover:bg-[#1c1e22]'
                      }`}
                    >
                      <Avatar
                        src={conv.peer.avatarUrl}
                        firstName={conv.peer.firstName}
                        lastName={conv.peer.lastName}
                        username={conv.peer.username}
                        size="md"
                      />

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-sm font-semibold text-[#f5f3ef]">
                            {peerName}
                          </p>
                          <span className="shrink-0 text-[11px] text-[#8b8882]">
                            {formatChatTimestamp(
                              conv.lastMessage?.createdAt ?? conv.updatedAt
                            )}
                          </span>
                        </div>

                        {/* Mini Listing Context Row */}
                        <div className="mt-1 flex items-center gap-1.5">
                          <span className="h-4 w-4 shrink-0 overflow-hidden rounded bg-[#f4efe6]">
                            <SafeImage
                              src={conv.listing.coverImage}
                              alt={conv.listing.title}
                              className="h-full w-full object-cover"
                            />
                          </span>
                          <span className="truncate text-[11px] font-medium text-[#d2cfc8]">
                            {conv.listing.title}
                          </span>
                          <span className="shrink-0 rounded bg-[#181a1f] px-1.5 py-0.5 text-[10px] text-[#b6b3ac]">
                            {STATUS_LABELS[conv.listing.status]}
                          </span>
                        </div>

                        <div className="mt-1.5 flex items-center justify-between gap-2">
                          <p className="truncate text-xs text-[#b6b3ac]">
                            {isPeerTyping(conv.id) ? (
                              <span className="font-medium text-[#d6b685]">
                                Typing...
                              </span>
                            ) : conv.lastMessage ? (
                              conv.lastMessage.content
                            ) : (
                              'No messages yet'
                            )}
                          </p>

                          {conv.unreadCount > 0 && (
                            <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[#d6b685] px-1.5 text-[11px] font-bold text-[#141414]">
                              {conv.unreadCount > 99 ? '99+' : conv.unreadCount}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Right Pane: Active Chat Window */}
        <section
          aria-label="Active conversation"
          className={`relative flex min-h-0 flex-col bg-[#121316] ${
            activeConversationId ? 'flex' : 'hidden md:flex'
          }`}
        >
          {!activeConversationId ? (
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#24201a] text-[#d6b685]">
                <MessageSquare className="h-6 w-6" />
              </span>
              <h2 className="mt-4 text-base font-semibold text-[#f5f3ef]">
                Select a conversation to start messaging
              </h2>
              <p className="mt-1 max-w-xs text-xs text-[#b6b3ac]">
                Choose a chat from the left panel to view message history and
                reply in real time.
              </p>
            </div>
          ) : (
            <>
              {/* Chat Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#22242a] bg-[#151619] px-4 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  <button
                    type="button"
                    onClick={handleBackToList}
                    aria-label="Back to conversations"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#2c2f36] bg-[#181a1f] text-[#f5f3ef] md:hidden"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>

                  {activeConversation ? (
                    <Link
                      to={`/users/${activeConversation.peer.username}`}
                      className="flex min-w-0 items-center gap-2.5 hover:opacity-90"
                    >
                      <Avatar
                        src={activeConversation.peer.avatarUrl}
                        firstName={activeConversation.peer.firstName}
                        lastName={activeConversation.peer.lastName}
                        username={activeConversation.peer.username}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#f5f3ef]">
                          {activeConversation.peer.firstName}{' '}
                          {activeConversation.peer.lastName}
                        </p>
                        <p className="truncate text-xs text-[#b6b3ac]">
                          {peerIsTyping ? (
                            <span className="font-medium text-[#d6b685]">
                              Typing...
                            </span>
                          ) : (
                            `@${activeConversation.peer.username}`
                          )}
                        </p>
                      </div>
                    </Link>
                  ) : (
                    <div className="h-9 w-36 animate-pulse rounded-xl bg-[#1c1e22]" />
                  )}
                </div>

                {/* Compact Listing Context Pill */}
                {activeConversation && (
                  <Link
                    to={`/listings/${activeConversation.listing.id}`}
                    className="flex max-w-full items-center gap-2.5 rounded-xl border border-[#26282e] bg-[#181a1f] px-2.5 py-1.5 transition hover:border-[#d6b685]/60 sm:max-w-[260px]"
                  >
                    <span className="h-9 w-9 shrink-0 overflow-hidden rounded-lg bg-[#f4efe6]">
                      <SafeImage
                        src={activeConversation.listing.coverImage}
                        alt={activeConversation.listing.title}
                        className="h-full w-full object-cover"
                      />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[#f5f3ef]">
                        {activeConversation.listing.title}
                      </p>
                      <p className="text-[11px] text-[#d6b685]">
                        {formatPriceCents(activeConversation.listing.priceCents)}{' '}
                        ·{' '}
                        <span className="text-[#b6b3ac]">
                          {STATUS_LABELS[activeConversation.listing.status]}
                        </span>
                      </p>
                    </div>
                  </Link>
                )}
              </div>

              {/* Messages Stream */}
              <div
                ref={scrollContainerRef}
                onScroll={() => {
                  if (showNewMessagesPill && isNearBottom()) {
                    setShowNewMessagesPill(false);
                  }
                }}
                className="relative flex-1 overflow-y-auto px-4 py-4 sm:px-5"
              >
                {nextCursor && (
                  <div className="mb-4 flex justify-center">
                    <button
                      type="button"
                      disabled={isLoadingOlder}
                      onClick={() => void handleLoadOlder()}
                      className="inline-flex items-center gap-2 rounded-full border border-[#2c2f36] bg-[#181a1f] px-4 py-1.5 text-xs font-medium text-[#d2cfc8] transition hover:border-[#d6b685]/60 hover:text-[#f5f3ef] disabled:opacity-50"
                    >
                      {isLoadingOlder && (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-[#d6b685]" />
                      )}
                      <span>
                        {isLoadingOlder ? 'Loading...' : 'Load older messages'}
                      </span>
                    </button>
                  </div>
                )}

                {isLoadingMessages && messages.length === 0 ? (
                  <div className="space-y-3">
                    {Array.from({ length: 4 }).map((_, idx) => (
                      <div
                        key={idx}
                        className={`h-14 w-2/3 animate-pulse rounded-2xl bg-[#181a1f] ${
                          idx % 2 === 1 ? 'ml-auto' : ''
                        }`}
                      />
                    ))}
                  </div>
                ) : isMessagesError && messages.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center text-center">
                    <AlertCircle className="h-7 w-7 text-rose-400" />
                    <p className="mt-2 text-sm font-medium text-[#f5f3ef]">
                      Could not load messages
                    </p>
                    <button
                      type="button"
                      onClick={() => void refetchMessages()}
                      className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#d6b685] px-4 py-2 text-xs font-semibold text-[#141414]"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Retry</span>
                    </button>
                  </div>
                ) : messages.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center text-center">
                    <p className="text-sm font-medium text-[#f5f3ef]">
                      Start the conversation
                    </p>
                    <p className="mt-1 text-xs text-[#b6b3ac]">
                      Ask about item condition, shipping, or availability.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {messages.map((msg) => {
                      const isOwn = msg.senderId === user?.id;
                      const showSeen = isOwn && msg.id === lastReadOwnMessageId;

                      return (
                        <div
                          key={msg.id}
                          className={`flex flex-col ${
                            isOwn ? 'items-end' : 'items-start'
                          }`}
                        >
                          <div
                            className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed break-words whitespace-pre-wrap sm:max-w-[72%] ${
                              isOwn
                                ? 'rounded-br-md bg-[#d6b685] text-[#141414]'
                                : 'rounded-bl-md border border-[#26282e] bg-[#181a1f] text-[#f5f3ef]'
                            }`}
                          >
                            {msg.content}
                          </div>

                          <div className="mt-1 flex items-center gap-1.5 px-1 text-[11px] text-[#8b8882]">
                            <span>{formatChatTimestamp(msg.createdAt)}</span>
                            {showSeen && (
                              <span className="inline-flex items-center gap-0.5 font-medium text-[#d6b685]">
                                <CheckCheck className="h-3.5 w-3.5" />
                                <span>Seen</span>
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}

                    {peerIsTyping && (
                      <div className="flex items-start">
                        <div className="rounded-2xl rounded-bl-md border border-[#26282e] bg-[#181a1f] px-3.5 py-2 text-xs font-medium text-[#d6b685]">
                          Typing...
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Floating "New messages ↓" pill when scrolled up */}
              {showNewMessagesPill && (
                <div className="pointer-events-none absolute right-0 bottom-24 left-0 flex justify-center">
                  <button
                    type="button"
                    onClick={() => scrollToBottom('smooth')}
                    className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full bg-[#d6b685] px-4 py-1.5 text-xs font-semibold text-[#141414] shadow-lg transition hover:bg-[#e2c598]"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                    <span>New messages</span>
                  </button>
                </div>
              )}

              {/* Message Composer */}
              <form
                onSubmit={handleFormSubmit}
                className="border-t border-[#22242a] bg-[#151619] p-3 sm:p-4"
              >
                {composerError && (
                  <p role="alert" className="mb-2 text-xs text-rose-400">
                    {composerError}
                  </p>
                )}

                <div className="flex items-end gap-2.5">
                  <div className="flex-1">
                    <textarea
                      rows={2}
                      value={draft}
                      onChange={(e) => handleDraftChange(e.target.value)}
                      onKeyDown={handleComposerKeyDown}
                      placeholder="Write a message... (Enter to send, Shift+Enter for new line)"
                      aria-label="Message input"
                      disabled={isSending}
                      className="max-h-32 w-full resize-none rounded-xl border border-[#2c2f36] bg-[#1b1d22] px-3.5 py-2.5 text-sm text-[#f5f3ef] placeholder-[#7e7b75] focus:border-[#d6b685] focus:outline-none disabled:opacity-60"
                    />
                    <div className="mt-1 flex items-center justify-between px-1 text-[11px] text-[#8b8882]">
                      <span>Shift+Enter for new line</span>
                      <span
                        className={
                          trimmedDraftLength > MESSAGE_MAX_LENGTH
                            ? 'font-semibold text-rose-400'
                            : ''
                        }
                      >
                        {trimmedDraftLength}/{MESSAGE_MAX_LENGTH}
                      </span>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={
                      isSending ||
                      trimmedDraftLength === 0 ||
                      trimmedDraftLength > MESSAGE_MAX_LENGTH
                    }
                    aria-label="Send message"
                    className="mb-5 inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#d6b685] px-4 text-sm font-semibold text-[#141414] transition hover:bg-[#e2c598] disabled:cursor-not-allowed disabled:bg-[#26282e] disabled:text-[#8b8882]"
                  >
                    {isSending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                    <span className="hidden sm:inline">Send</span>
                  </button>
                </div>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
}