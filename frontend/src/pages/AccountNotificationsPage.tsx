import {
  AlertCircle,
  Bell,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Loader2,
  MessageSquare,
  RefreshCw,
  ShoppingBag,
  Star,
} from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppDispatch } from '../app/hooks';
import { formatRelativeDate } from '../features/listings/listingUtils';
import {
  useGetNotificationsQuery,
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
} from '../features/notifications/notificationsApi';
import type {
  NotificationItem,
  NotificationType,
} from '../features/notifications/notificationTypes';
import { getNotificationTargetRoute } from '../features/notifications/notificationUtils';
import { pushToast } from '../shared/toast/toastSlice';
import { parseApiError } from '../shared/utils/apiError';

type NotificationFilterTab = 'all' | 'unread';

function NotificationIcon({ type }: { type: NotificationType }) {
  switch (type) {
    case 'NEW_MESSAGE':
      return <MessageSquare className="h-4 w-4 text-[#d6b685]" />;
    case 'ORDER_PAID':
    case 'ORDER_RESERVED':
      return <ShoppingBag className="h-4 w-4 text-emerald-400" />;
    case 'NEW_REVIEW':
      return <Star className="h-4 w-4 fill-[#d6b685] text-[#d6b685]" />;
    default:
      return <Bell className="h-4 w-4 text-[#d6b685]" />;
  }
}

export function AccountNotificationsPage() {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();

  const [tab, setTab] = useState<NotificationFilterTab>('all');
  const [page, setPage] = useState(1);

  const { data, isLoading, isError, isFetching, refetch } =
    useGetNotificationsQuery({
      page,
      limit: 15,
      unreadOnly: tab === 'unread',
    });

  const [markRead] = useMarkNotificationReadMutation();
  const [markAllRead, { isLoading: isMarkingAll }] =
    useMarkAllNotificationsReadMutation();

  const items = data?.data.items ?? [];
  const unreadCount = data?.data.unreadCount ?? 0;
  const meta = data?.data.meta;

  const handleTabChange = (nextTab: NotificationFilterTab) => {
    if (nextTab === tab) return;
    setTab(nextTab);
    setPage(1);
  };

  const handleNotificationClick = async (item: NotificationItem) => {
    if (!item.isRead) {
      try {
        await markRead(item.id).unwrap();
      } catch {
        // Non-blocking: still navigate user
      }
    }
    navigate(getNotificationTargetRoute(item));
  };

  const handleMarkAllRead = async () => {
    if (unreadCount === 0 || isMarkingAll) return;
    try {
      await markAllRead().unwrap();
      dispatch(
        pushToast({
          variant: 'success',
          title: 'All notifications marked as read',
        })
      );
    } catch (err: unknown) {
      const parsed = parseApiError(
        err,
        'Could not mark notifications as read.'
      );
      dispatch(
        pushToast({
          variant: 'error',
          title: 'Update failed',
          description: parsed.message,
        })
      );
    }
  };

  return (
    <div className="rounded-3xl border border-[#26282e] bg-[#151619] p-6 sm:p-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#22242a] pb-6 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#f5f3ef]">
            Notifications
          </h1>
          <p className="mt-1 text-sm text-[#b6b3ac]">
            {unreadCount > 0
              ? `You have ${unreadCount} unread ${unreadCount === 1 ? 'notification' : 'notifications'}.`
              : 'You are completely caught up.'}
          </p>
        </div>

        <button
          type="button"
          disabled={unreadCount === 0 || isMarkingAll}
          onClick={() => void handleMarkAllRead()}
          className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-[#363941] bg-[#1c1e22] px-4 text-xs font-semibold text-[#f5f3ef] transition hover:border-[#d6b685]/60 hover:text-[#d6b685] disabled:cursor-not-allowed disabled:opacity-45"
        >
          {isMarkingAll ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <CheckCheck className="h-4 w-4 text-[#d6b685]" />
          )}
          <span>Mark all as read</span>
        </button>
      </div>

      {/* Filter Tabs */}
      <div
        role="tablist"
        aria-label="Filter notifications"
        className="mt-5 flex flex-wrap gap-2"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'all'}
          onClick={() => handleTabChange('all')}
          className={`rounded-xl border px-4 py-2 text-xs font-semibold transition ${
            tab === 'all'
              ? 'border-[#d6b685]/60 bg-[#24201a] text-[#d6b685]'
              : 'border-[#26282e] bg-[#181a1f] text-[#d2cfc8] hover:border-[#363941]'
          }`}
        >
          All
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={tab === 'unread'}
          onClick={() => handleTabChange('unread')}
          className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition ${
            tab === 'unread'
              ? 'border-[#d6b685]/60 bg-[#24201a] text-[#d6b685]'
              : 'border-[#26282e] bg-[#181a1f] text-[#d2cfc8] hover:border-[#363941]'
          }`}
        >
          <span>Unread</span>
          {unreadCount > 0 && (
            <span className="rounded-md bg-[#d6b685] px-1.5 py-0.5 text-[10px] font-bold text-[#141414]">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </button>
      </div>

      {/* Content */}
      <div className="mt-6">
        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, idx) => (
              <div
                key={idx}
                className="h-20 animate-pulse rounded-2xl border border-[#22242a] bg-[#181a1f]"
              />
            ))}
          </div>
        ) : isError ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-[#2c2f36] bg-[#181a1f] px-6 py-12 text-center">
            <AlertCircle className="h-8 w-8 text-rose-400" />
            <h2 className="mt-3 text-base font-semibold text-[#f5f3ef]">
              Unable to load notifications
            </h2>
            <button
              type="button"
              disabled={isFetching}
              onClick={() => void refetch()}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#d6b685] px-4 py-2 text-sm font-semibold text-[#141414]"
            >
              <RefreshCw
                className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`}
              />
              <span>Retry</span>
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-[#22242a] bg-[#181a1f] px-6 py-14 text-center">
            <Bell className="h-8 w-8 text-[#d6b685]" />
            <h2 className="mt-3 text-base font-semibold text-[#f5f3ef]">
              {tab === 'unread'
                ? 'No unread notifications'
                : 'No notifications yet'}
            </h2>
            <p className="mt-1 max-w-sm text-sm text-[#b6b3ac]">
              {tab === 'unread'
                ? 'Everything has been read.'
                : 'Live alerts for messages, sales, and reviews will appear here.'}
            </p>
            {tab === 'unread' && (
              <button
                type="button"
                onClick={() => handleTabChange('all')}
                className="mt-4 text-xs font-semibold text-[#d6b685] hover:underline"
              >
                View all notifications
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="space-y-2.5">
              {items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => void handleNotificationClick(item)}
                  className={`flex w-full items-start gap-3.5 rounded-2xl border p-4 text-left transition ${
                    item.isRead
                      ? 'border-[#22242a] bg-[#181a1f] opacity-85 hover:border-[#363941]'
                      : 'border-[#d6b685]/40 bg-[#24201a] hover:border-[#d6b685]'
                  }`}
                >
                  <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#2c2f36] bg-[#151619]">
                    <NotificationIcon type={item.type} />
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-sm font-semibold text-[#f5f3ef]">
                        {item.title}
                      </p>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="text-xs text-[#8b8882]">
                          {formatRelativeDate(item.createdAt)}
                        </span>
                        {!item.isRead && (
                          <span
                            aria-label="Unread"
                            className="h-2.5 w-2.5 rounded-full bg-[#d6b685]"
                          />
                        )}
                      </div>
                    </div>
                    <p className="mt-1 text-sm text-[#d2cfc8]">{item.body}</p>
                  </div>
                </button>
              ))}
            </div>

            {meta && meta.totalPages > 1 && (
              <nav
                aria-label="Notifications pagination"
                className="mt-8 flex items-center justify-between border-t border-[#22242a] pt-5"
              >
                <button
                  type="button"
                  disabled={meta.page <= 1 || isFetching}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#2c2f36] bg-[#181a1f] px-3.5 text-xs font-medium text-[#f5f3ef] disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span>Previous</span>
                </button>
                <span className="text-xs font-medium text-[#b6b3ac]">
                  Page {meta.page} of {meta.totalPages}
                </span>
                <button
                  type="button"
                  disabled={meta.page >= meta.totalPages || isFetching}
                  onClick={() => setPage((p) => p + 1)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#2c2f36] bg-[#181a1f] px-3.5 text-xs font-medium text-[#f5f3ef] disabled:opacity-40"
                >
                  <span>Next</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </nav>
            )}
          </>
        )}
      </div>
    </div>
  );
}