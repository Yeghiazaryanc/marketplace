import {
  Bell,
  Heart,
  MessageSquare,
  Package,
  Receipt,
  Settings,
  User as UserIcon,
} from 'lucide-react';
import { NavLink, Outlet } from 'react-router-dom';
import { useAppSelector } from '../../app/hooks';
import { useGetConversationsQuery } from '../../features/chat/chatApi';
import { getTotalUnreadMessagesCount } from '../../features/chat/chatUtils';
import { useGetUnreadNotificationCountQuery } from '../../features/notifications/notificationsApi';
import { formatUnreadBadge } from '../../features/notifications/notificationUtils';
import { Avatar } from '../components/Avatar';

const ACCOUNT_NAV_ITEMS = [
  { to: '/account/profile', label: 'My profile', icon: UserIcon, badgeKey: null },
  { to: '/account/listings', label: 'My listings', icon: Package, badgeKey: null },
  { to: '/account/purchases', label: 'My purchases', icon: Receipt, badgeKey: null },
  { to: '/account/favorites', label: 'Favorites', icon: Heart, badgeKey: null },
  { to: '/account/messages', label: 'Messages', icon: MessageSquare, badgeKey: 'messages' },
  { to: '/account/notifications', label: 'Notifications', icon: Bell, badgeKey: 'notifications' },
  { to: '/account/settings', label: 'Settings', icon: Settings, badgeKey: null },
] as const;

export function AccountLayout() {
  const user = useAppSelector((state) => state.auth.user);

  const { data: conversationsData } = useGetConversationsQuery(undefined, {
    skip: !user,
  });
  const { data: notifUnreadData } = useGetUnreadNotificationCountQuery(
    undefined,
    { skip: !user }
  );

  if (!user) return null;

  const unreadMessagesCount = getTotalUnreadMessagesCount(
    conversationsData?.data.items ?? []
  );
  const unreadNotificationsCount = notifUnreadData?.data.unreadCount ?? 0;

  const getBadgeForKey = (
    badgeKey: 'messages' | 'notifications' | null
  ): string | null => {
    if (badgeKey === 'messages') return formatUnreadBadge(unreadMessagesCount);
    if (badgeKey === 'notifications') {
      return formatUnreadBadge(unreadNotificationsCount);
    }
    return null;
  };

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      {/* Mobile Horizontal Scrollable Navigation (<768px) */}
      <div className="mb-5 md:hidden">
        <div className="mb-3 flex items-center gap-3 rounded-2xl border border-[#26282e] bg-[#151619] p-3.5">
          <Avatar
            src={user.avatarUrl}
            firstName={user.firstName}
            lastName={user.lastName}
            username={user.username}
            size="md"
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-[#f5f3ef]">
              {user.firstName} {user.lastName}
            </p>
            <p className="truncate text-xs text-[#b6b3ac]">@{user.username}</p>
          </div>
          {user.isDemo && user.demoRole && (
            <span className="shrink-0 rounded-md bg-[#342d23] px-2 py-0.5 text-[10px] font-semibold tracking-wider text-[#d6b685] uppercase">
              Demo {user.demoRole}
            </span>
          )}
        </div>

        <nav
          aria-label="Account sections"
          className="flex gap-2 overflow-x-auto pb-1"
        >
          {ACCOUNT_NAV_ITEMS.map(({ to, label, icon: Icon, badgeKey }) => {
            const badge = getBadgeForKey(badgeKey);
            return (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  `inline-flex shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium transition ${
                    isActive
                      ? 'border-[#d6b685]/60 bg-[#24201a] text-[#d6b685]'
                      : 'border-[#26282e] bg-[#151619] text-[#d2cfc8] hover:border-[#363941]'
                  }`
                }
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
                {badge && (
                  <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-[#d6b685] px-1 text-[10px] font-bold text-[#141414]">
                    {badge}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Desktop Fixed-Width Sidebar + Flexible Content Grid (Zero Layout Shift) */}
      <div className="grid grid-cols-1 gap-7 md:grid-cols-[260px_minmax(0,1fr)]">
        <aside className="hidden md:block">
          <div className="sticky top-24 rounded-3xl border border-[#26282e] bg-[#151619] p-5">
            <div className="flex flex-col items-center border-b border-[#22242a] pb-5 text-center">
              <Avatar
                src={user.avatarUrl}
                firstName={user.firstName}
                lastName={user.lastName}
                username={user.username}
                size="lg"
              />
              <h2 className="mt-3 max-w-full truncate text-base font-semibold text-[#f5f3ef]">
                {user.firstName} {user.lastName}
              </h2>
              <p className="max-w-full truncate text-xs text-[#b6b3ac]">
                @{user.username}
              </p>
              {user.isDemo && user.demoRole && (
                <span className="mt-2 inline-block rounded-md bg-[#342d23] px-2.5 py-0.5 text-[10px] font-semibold tracking-wider text-[#d6b685] uppercase">
                  Demo {user.demoRole}
                </span>
              )}
            </div>

            <nav aria-label="Account navigation" className="mt-4 space-y-1">
              {ACCOUNT_NAV_ITEMS.map(({ to, label, icon: Icon, badgeKey }) => {
                const badge = getBadgeForKey(badgeKey);
                return (
                  <NavLink
                    key={to}
                    to={to}
                    className={({ isActive }) =>
                      `flex items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                        isActive
                          ? 'bg-[#24201a] text-[#d6b685]'
                          : 'text-[#d2cfc8] hover:bg-[#1c1e22] hover:text-[#f5f3ef]'
                      }`
                    }
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{label}</span>
                    </span>
                    {badge && (
                      <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#d6b685] px-1.5 text-[11px] font-bold text-[#141414]">
                        {badge}
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </nav>
          </div>
        </aside>

        <div className="min-w-0">
          <Outlet />
        </div>
      </div>
    </div>
  );
}