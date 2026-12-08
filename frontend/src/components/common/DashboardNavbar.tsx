import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/features/auth';
import { useTheme } from '@/context';
import { useCart } from '@/features/buyer';
import { AppIcon } from '@/components/icons';
import { cn } from '@/lib/utils/cn';
import type { UserType } from '@/types';
import farmketLogo from '@/assets/images/farmket_logo.png';
import farmketLogoDark from '@/assets/images/farmket_logo_dark.png';
import NotificationCenter from './NotificationCenter';
import NavUserDropdown from './NavUserDropdown';

export interface DashboardNavbarProps {
  className?: string;
}

type SearchScope = 'products' | 'orders' | 'crops' | 'prebookings' | 'marketplace';

interface SearchScopeOption {
  scope: SearchScope;
  label: string;
  placeholder: string;
  path: string;
}

function getSearchScopesForRole(role?: UserType): SearchScopeOption[] {
  if (role === 'farmer') {
    return [
      { scope: 'products', label: 'My Products', placeholder: 'Search your products...', path: '/dashboard/products' },
      { scope: 'orders', label: 'Orders', placeholder: 'Search received orders...', path: '/farmer/orders' },
      { scope: 'crops', label: 'Crops', placeholder: 'Search crop cycles...', path: '/farmer/crops' },
      { scope: 'prebookings', label: 'Pre-Books', placeholder: 'Search pre-bookings...', path: '/farmer/prebookings' },
      { scope: 'marketplace', label: 'Marketplace', placeholder: 'Search public marketplace...', path: '/marketplace' },
    ];
  }
  if (role === 'buyer') {
    return [
      { scope: 'marketplace', label: 'Marketplace', placeholder: 'Search fresh produce...', path: '/marketplace' },
      { scope: 'orders', label: 'My Orders', placeholder: 'Search your orders...', path: '/dashboard/orders' },
      { scope: 'prebookings', label: 'Pre-Books', placeholder: 'Search pre-bookings...', path: '/dashboard/prebookings' },
    ];
  }
  return [
    { scope: 'marketplace', label: 'Marketplace', placeholder: 'Search public marketplace...', path: '/marketplace' },
  ];
}

function getDefaultScopeForPath(pathname: string, role?: UserType): SearchScope {
  if (pathname.startsWith('/dashboard/products')) return role === 'farmer' ? 'products' : 'marketplace';
  if (pathname.startsWith('/farmer/crops')) return role === 'farmer' ? 'crops' : 'marketplace';
  if (pathname.startsWith('/farmer/orders') || pathname.startsWith('/dashboard/orders')) {
    return role === 'farmer' || role === 'buyer' ? 'orders' : 'marketplace';
  }
  if (pathname.startsWith('/farmer/prebookings') || pathname.startsWith('/dashboard/prebookings')) {
    return role === 'farmer' || role === 'buyer' ? 'prebookings' : 'marketplace';
  }
  return role === 'farmer' ? 'products' : 'marketplace';
}

export const DashboardNavbar = ({ className }: DashboardNavbarProps) => {
  const { user } = useAuth();
  const { isDark, toggle: toggleDark } = useTheme();
  const { itemCount } = useCart();
  const [searchQuery, setSearchQuery] = useState('');
  const [manualScope, setManualScope] = useState<{ pathname: string; scope: SearchScope } | null>(null);
  const navigate = useNavigate();
  const location = useLocation();

  const scopes = useMemo(() => getSearchScopesForRole(user?.user_type), [user?.user_type]);
  const routeScope = getDefaultScopeForPath(location.pathname, user?.user_type);
  const activeScope =
    manualScope?.pathname === location.pathname &&
    scopes.some((s) => s.scope === manualScope.scope)
      ? manualScope.scope
      : routeScope;

  const activeOption =
    scopes.find((s) => s.scope === activeScope) ?? scopes[0];

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    const targetPath = activeOption.path;
    navigate(trimmed ? `${targetPath}?search=${encodeURIComponent(trimmed)}` : targetPath);
  };

  return (
    <header
      className={cn(
        'h-[var(--size-topbar-h)] flex items-center justify-between gap-2 min-[600px]:gap-4 px-[var(--space-4)] min-[600px]:px-[var(--space-6)] min-[840px]:pr-[calc(var(--space-6)+var(--space-4))] min-[1200px]:pl-[var(--space-8)] min-[1200px]:pr-[calc(var(--space-8)+var(--space-4))] bg-background shrink-0 z-30',
        className
      )}
    >
      {/* Left: Brand Mark (<840px) & Scoped Workspace Pill Search */}
      <div className="flex items-center gap-2 min-[600px]:gap-3 flex-1 min-w-0">
        <Link
          to="/"
          aria-label="Farmket Home"
          className="min-[840px]:hidden flex items-center p-1 rounded-[var(--radius-sm)] state focus-ring shrink-0"
        >
          <img
            src="/logo.png"
            alt="Farmket"
            className="h-8 w-8 rounded-[var(--radius-sm)] object-cover min-[600px]:hidden"
          />
          <span className="hidden min-[600px]:inline-flex items-center">
            <img
              src={farmketLogo}
              alt="Farmket"
              className="h-7 w-auto object-contain dark:hidden"
            />
            <img
              src={farmketLogoDark}
              alt="Farmket"
              className="h-7 w-auto object-contain hidden dark:block"
            />
          </span>
        </Link>

        <form
          onSubmit={handleSearchSubmit}
          className="group flex items-center gap-2 min-[600px]:gap-3 h-[var(--size-search-h)] px-3 min-[600px]:px-4 rounded-[var(--radius-search)] bg-surface-variant text-on-surface-variant flex-1 max-w-[720px] min-w-0 focus-within:outline focus-within:outline-2 focus-within:outline-primary focus-within:outline-offset-2 transition-standard"
        >
          {scopes.length > 1 && (
            <>
              <select
                aria-label="Search scope"
                value={activeOption.scope}
                onChange={(e) =>
                  setManualScope({
                    pathname: location.pathname,
                    scope: e.target.value as SearchScope,
                  })
                }
                className="hidden min-[600px]:block h-8 bg-transparent type-label text-on-surface focus:outline-none cursor-pointer shrink-0 pr-1"
              >
                {scopes.map((option) => (
                  <option key={option.scope} value={option.scope}>
                    {option.label}
                  </option>
                ))}
              </select>
              <span
                className="hidden min-[600px]:block h-5 w-px bg-outline-variant shrink-0"
                aria-hidden="true"
              />
            </>
          )}

          <AppIcon name="search" size="nav" className="text-on-surface-variant shrink-0 group-focus-within:text-primary" />
          <label htmlFor="dashboard-global-search" className="sr-only">
            {activeOption.placeholder}
          </label>
          <input
            id="dashboard-global-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={activeOption.placeholder}
            aria-label={activeOption.placeholder}
            className="flex-1 min-w-0 border-0 outline-none focus:outline-none focus-visible:outline-none bg-transparent type-body-large text-on-surface placeholder:text-on-surface-variant"
          />
        </form>
      </div>

      {/* Right: Quick Marketplace Link, Theme Toggle, Notifications, Cart, User */}
      <div className="flex items-center gap-1 min-[600px]:gap-2 shrink-0">
        <Link
          to="/marketplace"
          title="Browse Public Marketplace"
          className="hidden min-[840px]:inline-flex items-center gap-2 h-[var(--size-control-h)] px-3 rounded-[var(--radius-button)] type-label text-primary state focus-ring touch-target"
        >
          <AppIcon name="store" size="nav" />
          <span>Marketplace</span>
        </Link>

        <button
          type="button"
          onClick={toggleDark}
          aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
          className="h-[var(--size-control-h)] w-[var(--size-control-h)] rounded-full inline-grid place-items-center text-on-surface-variant hover:text-on-surface transition-standard state focus-ring touch-target cursor-pointer"
        >
          <AppIcon name={isDark ? 'sun' : 'moon'} size="nav" />
        </button>

        {user && (
          <>
            <NotificationCenter />

            {user.user_type === 'buyer' && (
              <Link
                to="/cart"
                aria-label={`Shopping cart with ${itemCount} items`}
                className="relative h-[var(--size-control-h)] w-[var(--size-control-h)] rounded-full inline-grid place-items-center text-on-surface-variant hover:text-on-surface transition-standard state focus-ring touch-target"
              >
                <AppIcon name="cart" size="nav" />
                {itemCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-error px-1 type-caption font-bold tabular-nums text-on-error">
                    {itemCount > 9 ? '9+' : itemCount}
                  </span>
                )}
              </Link>
            )}

            <div className="min-[600px]:pl-2 min-[600px]:ml-1 min-[600px]:border-l min-[600px]:border-outline-variant">
              <NavUserDropdown />
            </div>
          </>
        )}
      </div>
    </header>
  );
};

export default DashboardNavbar;
