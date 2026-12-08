import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { useRefreshSessionMutation } from '../../features/auth/authApi';
import { clearCredentials } from '../../features/auth/authSlice';
import { chatApi } from '../../features/chat/chatApi';
import { sortConversationsByLatest } from '../../features/chat/chatUtils';
import { notificationsApi } from '../../features/notifications/notificationsApi';
import { shouldSuppressNotificationToast } from '../../features/notifications/notificationUtils';
import { baseApi } from '../api/baseApi';
import { pushToast } from '../toast/toastSlice';
import { socketManager } from './socketManager';
import type {
  MessageNewPayload,
  MessagesReadPayload,
  NotificationNewPayload,
  TypingEventPayload,
} from './socketTypes';

const TYPING_SAFETY_TIMEOUT_MS = 4000;

type MessageNewListener = (payload: MessageNewPayload) => void;
type MessagesReadListener = (payload: MessagesReadPayload) => void;

interface RealtimeContextValue {
  isConnected: boolean;
  setActiveConversationId: (conversationId: string | null) => void;
  isPeerTyping: (conversationId: string) => boolean;
  emitTypingStart: (conversationId: string) => void;
  emitTypingStop: (conversationId: string) => void;
  subscribeMessageNew: (listener: MessageNewListener) => () => void;
  subscribeMessagesRead: (listener: MessagesReadListener) => () => void;
}

const RealtimeContext = createContext<RealtimeContextValue | null>(null);

export function RealtimeProvider({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.auth.user);
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const [refreshSession] = useRefreshSessionMutation();

  const [isConnected, setIsConnected] = useState(false);
  // Maps conversationId -> userId currently typing
  const [typingMap, setTypingMap] = useState<Record<string, string>>({});

  const activeConversationIdRef = useRef<string | null>(null);
  const messageListenersRef = useRef<Set<MessageNewListener>>(new Set());
  const readListenersRef = useRef<Set<MessagesReadListener>>(new Set());
  const typingTimersRef = useRef<Record<string, number>>({});
  const hasRetriedUnauthorizedRef = useRef(false);
  const currentUserIdRef = useRef<string | null>(null);

  currentUserIdRef.current = user?.id ?? null;

  const clearTypingForConversation = useCallback((conversationId: string) => {
    const existingTimer = typingTimersRef.current[conversationId];
    if (existingTimer !== undefined) {
      window.clearTimeout(existingTimer);
      delete typingTimersRef.current[conversationId];
    }
    setTypingMap((prev) => {
      if (!(conversationId in prev)) return prev;
      const next = { ...prev };
      delete next[conversationId];
      return next;
    });
  }, []);

  const clearAllTypingTimers = useCallback(() => {
    for (const timerId of Object.values(typingTimersRef.current)) {
      window.clearTimeout(timerId);
    }
    typingTimersRef.current = {};
    setTypingMap({});
  }, []);

  const setActiveConversationId = useCallback(
    (conversationId: string | null) => {
      activeConversationIdRef.current = conversationId;
    },
    []
  );

  const isPeerTyping = useCallback(
    (conversationId: string): boolean => {
      const typerId = typingMap[conversationId];
      return Boolean(typerId && typerId !== currentUserIdRef.current);
    },
    [typingMap]
  );

  const emitTypingStart = useCallback((conversationId: string) => {
    const socket = socketManager.getSocket();
    if (socket?.connected) {
      socket.emit('typing:start', { conversationId });
    }
  }, []);

  const emitTypingStop = useCallback((conversationId: string) => {
    const socket = socketManager.getSocket();
    if (socket?.connected) {
      socket.emit('typing:stop', { conversationId });
    }
  }, []);

  const subscribeMessageNew = useCallback((listener: MessageNewListener) => {
    messageListenersRef.current.add(listener);
    return () => {
      messageListenersRef.current.delete(listener);
    };
  }, []);

  const subscribeMessagesRead = useCallback(
    (listener: MessagesReadListener) => {
      readListenersRef.current.add(listener);
      return () => {
        readListenersRef.current.delete(listener);
      };
    },
    []
  );

  // Sync updated accessToken onto an already-open socket without tearing down listeners
  useEffect(() => {
    if (accessToken) {
      socketManager.updateAuthToken(accessToken);
      hasRetriedUnauthorizedRef.current = false;
    }
  }, [accessToken]);

  // Main Socket.IO connection lifecycle bound strictly to authenticated user session
  useEffect(() => {
    const userId = user?.id;
    if (!userId || !accessToken) {
      socketManager.disconnect();
      setIsConnected(false);
      clearAllTypingTimers();
      hasRetriedUnauthorizedRef.current = false;
      return;
    }

    const socket = socketManager.connect(accessToken);

    const handleConnect = () => {
      setIsConnected(true);
      hasRetriedUnauthorizedRef.current = false;
    };

    const handleDisconnect = () => {
      setIsConnected(false);
    };

    const handleReconnect = () => {
      // Catch up on any messages or notifications received while offline
      dispatch(
        baseApi.util.invalidateTags([
          { type: 'Conversations', id: 'LIST' },
          { type: 'Notifications', id: 'LIST' },
          { type: 'Notifications', id: 'UNREAD_COUNT' },
          ...(activeConversationIdRef.current
            ? [
                {
                  type: 'Messages' as const,
                  id: activeConversationIdRef.current,
                },
              ]
            : []),
        ])
      );
    };

    const handleConnectError = async (err: Error) => {
      if (err.message !== 'UNAUTHORIZED') {
        return;
      }

      // Guard against infinite reconnect loop on revoked sessions
      if (hasRetriedUnauthorizedRef.current) {
        socketManager.disconnect();
        setIsConnected(false);
        dispatch(clearCredentials());
        dispatch(baseApi.util.resetApiState());
        return;
      }

      hasRetriedUnauthorizedRef.current = true;
      try {
        const refreshed = await refreshSession().unwrap();
        const nextToken = refreshed.data.accessToken;
        socketManager.updateAuthToken(nextToken);
        if (!socket.connected) {
          socket.connect();
        }
      } catch {
        socketManager.disconnect();
        setIsConnected(false);
        dispatch(clearCredentials());
        dispatch(baseApi.util.resetApiState());
      }
    };

    const handleMessageNew = (payload: MessageNewPayload) => {
      clearTypingForConversation(payload.conversationId);

      // Update cached conversations list immediately (move to top + update preview/unread)
      let conversationFoundInCache = false;
      dispatch(
        chatApi.util.updateQueryData('getConversations', undefined, (draft) => {
          const target = draft.data.items.find(
            (c) => c.id === payload.conversationId
          );
          if (!target) return;

          conversationFoundInCache = true;
          const isIncoming = payload.message.senderId !== userId;
          const isAlreadyViewing =
            activeConversationIdRef.current === payload.conversationId &&
            typeof document !== 'undefined' &&
            document.visibilityState === 'visible';

          const isDuplicateLast = target.lastMessage?.id === payload.message.id;
          target.lastMessage = payload.message;
          target.updatedAt = payload.message.createdAt;

          if (isIncoming && !isAlreadyViewing && !isDuplicateLast) {
            target.unreadCount += 1;
          }

          draft.data.items = sortConversationsByLatest(draft.data.items);
        })
      );

      // If a brand-new conversation arrived that is not yet in cache, refetch list
      if (!conversationFoundInCache) {
        dispatch(
          baseApi.util.invalidateTags([{ type: 'Conversations', id: 'LIST' }])
        );
      }

      for (const listener of messageListenersRef.current) {
        listener(payload);
      }
    };

    const handleMessagesRead = (payload: MessagesReadPayload) => {
      if (payload.readByUserId === userId) {
        dispatch(
          chatApi.util.updateQueryData('getConversations', undefined, (draft) => {
            const target = draft.data.items.find(
              (c) => c.id === payload.conversationId
            );
            if (target) target.unreadCount = 0;
          })
        );
      }

      for (const listener of readListenersRef.current) {
        listener(payload);
      }
    };

    const handleNotificationNew = (payload: NotificationNewPayload) => {
      dispatch(
        notificationsApi.util.updateQueryData(
          'getUnreadNotificationCount',
          undefined,
          (draft) => {
            draft.data.unreadCount = payload.unreadCount;
          }
        )
      );

      dispatch(
        baseApi.util.invalidateTags([{ type: 'Notifications', id: 'LIST' }])
      );

      const pathname =
        typeof window !== 'undefined' ? window.location.pathname : '';
      const suppress = shouldSuppressNotificationToast(
        payload.notification,
        activeConversationIdRef.current,
        pathname
      );

      if (!suppress) {
        dispatch(
          pushToast({
            variant: 'info',
            title: payload.notification.title,
            description: payload.notification.body,
          })
        );
      }
    };

    const handleTypingStart = (payload: TypingEventPayload) => {
      if (payload.userId === userId) return;

      const existingTimer = typingTimersRef.current[payload.conversationId];
      if (existingTimer !== undefined) {
        window.clearTimeout(existingTimer);
      }

      setTypingMap((prev) => ({
        ...prev,
        [payload.conversationId]: payload.userId,
      }));

      typingTimersRef.current[payload.conversationId] = window.setTimeout(() => {
        clearTypingForConversation(payload.conversationId);
      }, TYPING_SAFETY_TIMEOUT_MS);
    };

    const handleTypingStop = (payload: TypingEventPayload) => {
      if (payload.userId === userId) return;
      clearTypingForConversation(payload.conversationId);
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('connect_error', handleConnectError);
    socket.io.on('reconnect', handleReconnect);
    socket.on('message:new', handleMessageNew);
    socket.on('messages:read', handleMessagesRead);
    socket.on('notification:new', handleNotificationNew);
    socket.on('typing:start', handleTypingStart);
    socket.on('typing:stop', handleTypingStop);

    if (socket.connected) {
      setIsConnected(true);
    }

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('connect_error', handleConnectError);
      socket.io.off('reconnect', handleReconnect);
      socket.off('message:new', handleMessageNew);
      socket.off('messages:read', handleMessagesRead);
      socket.off('notification:new', handleNotificationNew);
      socket.off('typing:start', handleTypingStart);
      socket.off('typing:stop', handleTypingStop);
      clearAllTypingTimers();
    };
    // Re-initialize listeners only when the authenticated user ID changes (not on every token refresh)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, dispatch, refreshSession, clearTypingForConversation, clearAllTypingTimers]);

  const value = useMemo<RealtimeContextValue>(
    () => ({
      isConnected,
      setActiveConversationId,
      isPeerTyping,
      emitTypingStart,
      emitTypingStop,
      subscribeMessageNew,
      subscribeMessagesRead,
    }),
    [
      isConnected,
      setActiveConversationId,
      isPeerTyping,
      emitTypingStart,
      emitTypingStop,
      subscribeMessageNew,
      subscribeMessagesRead,
    ]
  );

  return (
    <RealtimeContext.Provider value={value}>
      {children}
    </RealtimeContext.Provider>
  );
}

export function useRealtime(): RealtimeContextValue {
  const ctx = useContext(RealtimeContext);
  if (!ctx) {
    throw new Error('useRealtime must be used within a RealtimeProvider');
  }
  return ctx;
}