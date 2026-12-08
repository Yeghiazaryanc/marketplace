import {
  ChevronDown,
  Heart,
  LogOut,
  Menu,
  MessageSquare,
  Package,
  Plus,
  Receipt,
  Search,
  Settings,
  ShoppingBag,
  User as UserIcon,
  X,
  Sparkles
} from 'lucide-react';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { useLogoutMutation } from '../../features/auth/authApi';
import { NotificationBellDropdown } from '../../features/notifications/NotificationBellDropdown';
import { Avatar } from '../components/Avatar';
import { pushToast } from '../toast/toastSlice';
import { useConcierge } from '../../features/ai/ConciergeContext';

export function Navbar() {
  const user = useAppSelector((state) => state.auth.user);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [logout, { isLoading: isLoggingOut }] = useLogoutMutation();

  const [searchValue, setSearchValue] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const { openConcierge } = useConcierge();

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const handleSearchSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = searchValue.trim();
    setIsMobileOpen(false);
    if (trimmed) {
      navigate(`/discover?q=${encodeURIComponent(trimmed)}`);
    } else {
      navigate('/discover');
    }
  };

  const handleLogout = async () => {
    setIsDropdownOpen(false);
    setIsMobileOpen(false);
    await logout();
    dispatch(
      pushToast({
        variant: 'info',
        title: 'Signed out',
        description: 'You have been logged out safely.',
      })
    );
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#22242a] bg-[#0e0f11]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <Link
          to="/"
          className="flex shrink-0 items-center gap-2.5 text-[#f5f3ef] transition hover:opacity-90"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#d6b685] text-[#141414]">
            <ShoppingBag className="h-4 w-4" strokeWidth={2.2} />
          </span>
          <span className="text-lg font-semibold tracking-tight">Swaply</span>
        </Link>

        {/* Desktop Search */}
        <form
          onSubmit={handleSearchSubmit}
          className="hidden max-w-md flex-1 items-center md:flex"
        >
          <div className="relative w-full">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#8b8882]" />
            <input
              type="search"
              value={searchValue}
              onChange={(e) => setSearchValue(e.target.value)}
              placeholder="Search products, brands, or categories..."
              aria-label="Search marketplace"
              className="h-10 w-full rounded-full border border-[#26282e] bg-[#151619] pr-4 pl-10 text-sm text-[#f5f3ef] placeholder-[#8b8882] transition focus:border-[#d6b685]/60 focus:outline-none"
            />
          </div>
        </form>
        <button
          type="button"
          onClick={() => openConcierge(searchValue.trim() || undefined)}
          className="hidden h-9 shrink-0 items-center gap-1.5 rounded-full border border-[#d6b685]/45 bg-[#24201a] px-3.5 text-xs font-semibold text-[#d6b685] transition hover:border-[#d6b685] hover:bg-[#2d271f] md:inline-flex"
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>Ask AI</span>
        </button>

        {/* Desktop Navigation */}
        <nav className="hidden items-center gap-2 md:flex">
          {!user ? (
            <>
              <Link
                to="/categories"
                className="rounded-lg px-3 py-2 text-sm font-medium text-[#b6b3ac] transition hover:text-[#f5f3ef]"
              >
                Categories
              </Link>
              <Link
                to="/discover"
                className="rounded-lg px-3 py-2 text-sm font-medium text-[#b6b3ac] transition hover:text-[#f5f3ef]"
              >
                Discover
              </Link>
              <Link
                to="/sell"
                className="rounded-lg px-3 py-2 text-sm font-medium text-[#b6b3ac] transition hover:text-[#f5f3ef]"
              >
                Start selling →
              </Link>
              <Link
                to="/login"
                className="ml-2 rounded-lg px-3.5 py-2 text-sm font-medium text-[#f5f3ef] transition hover:bg-[#1c1e22]"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                className="rounded-xl bg-[#d6b685] px-4 py-2 text-sm font-semibold text-[#141414] transition hover:bg-[#e2c598]"
              >
                Sign up →
              </Link>
            </>
          ) : (
            <>
              <Link
                to="/sell"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#d6b685] px-3.5 py-2 text-sm font-semibold text-[#141414] transition hover:bg-[#e2c598]"
              >
                <Plus className="h-4 w-4" />
                <span>Start selling</span>
              </Link>

              <Link
                to="/account/favorites"
                aria-label="Favorites"
                className="flex h-10 w-10 items-center justify-center rounded-full text-[#b6b3ac] transition hover:bg-[#1c1e22] hover:text-[#f5f3ef]"
              >
                <Heart className="h-5 w-5" />
              </Link>

              <NotificationBellDropdown />

              <div ref={dropdownRef} className="relative ml-1">
                <button
                  type="button"
                  onClick={() => setIsDropdownOpen((prev) => !prev)}
                  aria-expanded={isDropdownOpen}
                  aria-haspopup="menu"
                  className="flex items-center gap-2 rounded-full border border-[#26282e] bg-[#151619] py-1 pr-2.5 pl-1 transition hover:border-[#363941]"
                >
                  <Avatar
                    src={user.avatarUrl}
                    firstName={user.firstName}
                    lastName={user.lastName}
                    username={user.username}
                    size="xs"
                  />
                  <span className="max-w-[110px] truncate text-xs font-medium text-[#f5f3ef]">
                    {user.firstName}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 text-[#8b8882]" />
                </button>

                {isDropdownOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-56 rounded-2xl border border-[#26282e] bg-[#151619] p-1.5 shadow-2xl"
                  >
                    <div className="border-b border-[#22242a] px-3 py-2.5">
                      <p className="truncate text-sm font-semibold text-[#f5f3ef]">
                        {user.firstName} {user.lastName}
                      </p>
                      <p className="truncate text-xs text-[#b6b3ac]">
                        @{user.username}
                      </p>
                      {user.isDemo && user.demoRole && (
                        <span className="mt-1.5 inline-block rounded-md bg-[#342d23] px-2 py-0.5 text-[10px] font-semibold tracking-wider text-[#d6b685] uppercase">
                          Demo {user.demoRole}
                        </span>
                      )}
                    </div>

                    <div className="py-1">
                      <Link
                        to="/account/profile"
                        onClick={() => setIsDropdownOpen(false)}
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-[#e5e2dc] transition hover:bg-[#1c1e22]"
                      >
                        <UserIcon className="h-4 w-4 text-[#b6b3ac]" />
                        My profile
                      </Link>
                      <Link
                        to="/account/listings"
                        onClick={() => setIsDropdownOpen(false)}
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-[#e5e2dc] transition hover:bg-[#1c1e22]"
                      >
                        <Package className="h-4 w-4 text-[#b6b3ac]" />
                        My listings
                      </Link>
                      <Link
                        to="/account/purchases"
                        onClick={() => setIsDropdownOpen(false)}
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-[#e5e2dc] transition hover:bg-[#1c1e22]"
                      >
                        <Receipt className="h-4 w-4 text-[#b6b3ac]" />
                        My purchases
                      </Link>
                      <Link
                        to="/account/messages"
                        onClick={() => setIsDropdownOpen(false)}
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-[#e5e2dc] transition hover:bg-[#1c1e22]"
                      >
                        <MessageSquare className="h-4 w-4 text-[#b6b3ac]" />
                        Messages
                      </Link>
                      <Link
                        to="/account/favorites"
                        onClick={() => setIsDropdownOpen(false)}
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-[#e5e2dc] transition hover:bg-[#1c1e22]"
                      >
                        <Heart className="h-4 w-4 text-[#b6b3ac]" />
                        Favorites
                      </Link>
                      <Link
                        to="/account/settings"
                        onClick={() => setIsDropdownOpen(false)}
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-[#e5e2dc] transition hover:bg-[#1c1e22]"
                      >
                        <Settings className="h-4 w-4 text-[#b6b3ac]" />
                        Settings
                      </Link>
                    </div>

                    <div className="border-t border-[#22242a] pt-1">
                      <button
                        type="button"
                        disabled={isLoggingOut}
                        onClick={() => void handleLogout()}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-rose-400 transition hover:bg-rose-500/10 disabled:opacity-50"
                      >
                        <LogOut className="h-4 w-4" />
                        Log out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </nav>

        {/* Mobile Right Controls */}
        <div className="flex items-center gap-2 md:hidden">
          <button
            type="button"
            onClick={() => openConcierge()}
            aria-label="Open AI Concierge"
            className="inline-flex h-9 items-center gap-1 rounded-full border border-[#d6b685]/45 bg-[#24201a] px-3 text-xs font-semibold text-[#d6b685]"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Ask AI</span>
          </button>
          {user && <NotificationBellDropdown />}
          <button
            type="button"
            onClick={() => setIsMobileOpen(true)}
            aria-label="Open menu"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#26282e] bg-[#151619] text-[#f5f3ef]"
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Mobile Slide-Over Drawer */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            onClick={() => setIsMobileOpen(false)}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
          />
          <div className="fixed top-0 right-0 flex h-full w-80 max-w-[85vw] flex-col border-l border-[#26282e] bg-[#121316] p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <span className="text-base font-semibold text-[#f5f3ef]">
                Menu
              </span>
              <button
                type="button"
                onClick={() => setIsMobileOpen(false)}
                aria-label="Close menu"
                className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#1c1e22] text-[#b6b3ac]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSearchSubmit} className="mt-4">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#8b8882]" />
                <input
                  type="search"
                  value={searchValue}
                  onChange={(e) => setSearchValue(e.target.value)}
                  placeholder="Search products..."
                  className="h-10 w-full rounded-xl border border-[#26282e] bg-[#181a1f] pr-3 pl-10 text-sm text-[#f5f3ef] placeholder-[#8b8882] focus:border-[#d6b685]/60 focus:outline-none"
                />
              </div>
            </form>

            {user && (
              <div className="mt-5 flex items-center gap-3 rounded-xl border border-[#26282e] bg-[#181a1f] p-3">
                <Avatar
                  src={user.avatarUrl}
                  firstName={user.firstName}
                  lastName={user.lastName}
                  username={user.username}
                  size="md"
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[#f5f3ef]">
                    {user.firstName} {user.lastName}
                  </p>
                  <p className="truncate text-xs text-[#b6b3ac]">
                    @{user.username}
                  </p>
                </div>
              </div>
            )}

            <div className="mt-5 flex flex-1 flex-col gap-1 overflow-y-auto">
              <Link
                to="/discover"
                onClick={() => setIsMobileOpen(false)}
                className="rounded-xl px-3 py-2.5 text-sm font-medium text-[#e5e2dc] hover:bg-[#1c1e22]"
              >
                Discover
              </Link>
              <Link
                to="/sell"
                onClick={() => setIsMobileOpen(false)}
                className="rounded-xl px-3 py-2.5 text-sm font-medium text-[#d6b685] hover:bg-[#1c1e22]"
              >
                Start selling →
              </Link>

              {user ? (
                <>
                  <div className="my-2 border-t border-[#22242a]" />
                  <Link
                    to="/account/profile"
                    onClick={() => setIsMobileOpen(false)}
                    className="rounded-xl px-3 py-2.5 text-sm text-[#e5e2dc] hover:bg-[#1c1e22]"
                  >
                    My profile
                  </Link>
                  <Link
                    to="/account/listings"
                    onClick={() => setIsMobileOpen(false)}
                    className="rounded-xl px-3 py-2.5 text-sm text-[#e5e2dc] hover:bg-[#1c1e22]"
                  >
                    My listings
                  </Link>
                  <Link
                    to="/account/purchases"
                    onClick={() => setIsMobileOpen(false)}
                    className="rounded-xl px-3 py-2.5 text-sm text-[#e5e2dc] hover:bg-[#1c1e22]"
                  >
                    My purchases
                  </Link>
                  <Link
                    to="/account/messages"
                    onClick={() => setIsMobileOpen(false)}
                    className="rounded-xl px-3 py-2.5 text-sm text-[#e5e2dc] hover:bg-[#1c1e22]"
                  >
                    Messages
                  </Link>
                  <Link
                    to="/account/notifications"
                    onClick={() => setIsMobileOpen(false)}
                    className="rounded-xl px-3 py-2.5 text-sm text-[#e5e2dc] hover:bg-[#1c1e22]"
                  >
                    Notifications
                  </Link>
                  <Link
                    to="/account/favorites"
                    onClick={() => setIsMobileOpen(false)}
                    className="rounded-xl px-3 py-2.5 text-sm text-[#e5e2dc] hover:bg-[#1c1e22]"
                  >
                    Favorites
                  </Link>
                  <Link
                    to="/account/settings"
                    onClick={() => setIsMobileOpen(false)}
                    className="rounded-xl px-3 py-2.5 text-sm text-[#e5e2dc] hover:bg-[#1c1e22]"
                  >
                    Settings
                  </Link>
                </>
              ) : null}
            </div>

            <div className="mt-4 border-t border-[#22242a] pt-4">
              {user ? (
                <button
                  type="button"
                  disabled={isLoggingOut}
                  onClick={() => void handleLogout()}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 py-2.5 text-sm font-medium text-rose-400"
                >
                  <LogOut className="h-4 w-4" />
                  Log out
                </button>
              ) : (
                <div className="flex flex-col gap-2.5">
                  <Link
                    to="/login"
                    onClick={() => setIsMobileOpen(false)}
                    className="rounded-xl border border-[#2c2f36] bg-[#181a1f] py-2.5 text-center text-sm font-medium text-[#f5f3ef]"
                  >
                    Sign in
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setIsMobileOpen(false)}
                    className="rounded-xl bg-[#d6b685] py-2.5 text-center text-sm font-semibold text-[#141414]"
                  >
                    Sign up →
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}