import {
  Bell,
  CheckCheck,
  Loader2,
  MessageSquare,
  ShoppingBag,
  Star,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAppDispatch } from '../../app/hooks';
import { pushToast } from '../../shared/toast/toastSlice';
import { parseApiError } from '../../shared/utils/apiError';
import { formatRelativeDate } from '../listings/listingUtils';
import {
  useGetNotificationsQuery,
  useGetUnreadNotificationCountQuery,
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
} from './notificationsApi';
import type { NotificationItem, NotificationType } from './notificationTypes';
import {
  formatUnreadBadge,
  getNotificationTargetRoute,
} from './notificationUtils';

function NotificationTypeIcon({ type }: { type: NotificationType }) {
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

export function NotificationBellDropdown() {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const { data: unreadData } = useGetUnreadNotificationCountQuery();
  const { data: listData, isLoading } = useGetNotificationsQuery(
    { page: 1, limit: 6 },
    { skip: !isOpen }
  );
  const [markRead] = useMarkNotificationReadMutation();
  const [markAllRead, { isLoading: isMarkingAll }] =
    useMarkAllNotificationsReadMutation();

  const unreadCount = unreadData?.data.unreadCount ?? 0;
  const badgeText = formatUnreadBadge(unreadCount);
  const recentItems = listData?.data.items ?? [];

  useEffect(() => {
    if (!isOpen) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleNotificationClick = async (item: NotificationItem) => {
    setIsOpen(false);
    if (!item.isRead) {
      try {
        await markRead(item.id).unwrap();
      } catch {
        // Non-blocking: still navigate user to the target route
      }
    }
    navigate(getNotificationTargetRoute(item));
  };

  const handleMarkAllRead = async () => {
    if (unreadCount === 0 || isMarkingAll) return;
    try {
      await markAllRead().unwrap();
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
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label={
          unreadCount > 0
            ? `Notifications (${unreadCount} unread)`
            : 'Notifications'
        }
        aria-expanded={isOpen}
        aria-haspopup="menu"
        className="relative flex h-10 w-10 items-center justify-center rounded-full text-[#b6b3ac] transition hover:bg-[#1c1e22] hover:text-[#f5f3ef]"
      >
        <Bell className="h-5 w-5" />
        {badgeText && (
          <span className="absolute -top-0.5 -right-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#d6b685] px-1 text-[10px] font-bold text-[#141414] ring-2 ring-[#0e0f11]">
            {badgeText}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-80 max-w-[90vw] overflow-hidden rounded-2xl border border-[#26282e] bg-[#151619] shadow-2xl sm:w-96"
        >
          <div className="flex items-center justify-between border-b border-[#22242a] px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-[#f5f3ef]">
                Notifications
              </span>
              {badgeText && (
                <span className="rounded-full bg-[#24201a] px-2 py-0.5 text-[11px] font-semibold text-[#d6b685]">
                  {badgeText} new
                </span>
              )}
            </div>

            <button
              type="button"
              disabled={unreadCount === 0 || isMarkingAll}
              onClick={() => void handleMarkAllRead()}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#d6b685] transition hover:underline disabled:cursor-not-allowed disabled:opacity-40"
            >
              {isMarkingAll ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <CheckCheck className="h-3.5 w-3.5" />
              )}
              <span>Mark all as read</span>
            </button>
          </div>

          <div className="max-h-96 overflow-y-auto divide-y divide-[#22242a]">
            {isLoading ? (
              <div className="space-y-2 p-3">
                {Array.from({ length: 3 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-14 animate-pulse rounded-xl bg-[#181a1f]"
                  />
                ))}
              </div>
            ) : recentItems.length === 0 ? (
              <div className="px-4 py-10 text-center">
                <Bell className="mx-auto h-6 w-6 text-[#8b8882]" />
                <p className="mt-2 text-sm font-medium text-[#f5f3ef]">
                  All caught up
                </p>
                <p className="mt-0.5 text-xs text-[#b6b3ac]">
                  No notifications yet.
                </p>
              </div>
            ) : (
              recentItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => void handleNotificationClick(item)}
                  className={`flex w-full items-start gap-3 px-4 py-3 text-left transition hover:bg-[#1c1e22] ${
                    item.isRead ? 'opacity-80' : 'bg-[#1c1a16]/60'
                  }`}
                >
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#2c2f36] bg-[#181a1f]">
                    <NotificationTypeIcon type={item.type} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="truncate text-xs font-semibold text-[#f5f3ef]">
                        {item.title}
                      </p>
                      {!item.isRead && (
                        <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#d6b685]" />
                      )}
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-xs text-[#b6b3ac]">
                      {item.body}
                    </p>
                    <p className="mt-1 text-[11px] text-[#8b8882]">
                      {formatRelativeDate(item.createdAt)}
                    </p>
                  </div>
                </button>
              ))
            )}
          </div>

          <div className="border-t border-[#22242a] bg-[#181a1f] px-4 py-2.5 text-center">
            <Link
              to="/account/notifications"
              onClick={() => setIsOpen(false)}
              className="text-xs font-semibold text-[#d6b685] hover:underline"
            >
              View all notifications →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}