import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/features/auth';
import { useTheme } from '@/context';
import { useCart } from '@/features/buyer';
import { Icon } from '@/components/ui/Icon';
import { cn } from '@/lib/utils/cn';
import NotificationCenter from './NotificationCenter';
import NavUserDropdown from './NavUserDropdown';

export interface DashboardNavbarProps {
  onToggleMobileSidebar?: () => void;
  className?: string;
}

export const DashboardNavbar = ({
  onToggleMobileSidebar,
  className,
}: DashboardNavbarProps) => {
  const { user } = useAuth();
  const { isDark, toggle: toggleDark } = useTheme();
  const { itemCount } = useCart();
  const [searchQuery, setSearchQuery] = useState('');
  const navigate = useNavigate();

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/marketplace?search=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  return (
    <header
      className={cn(
        'h-[var(--size-topbar-h)] flex items-center justify-between gap-2 min-[600px]:gap-4 px-3 min-[600px]:px-4 min-[840px]:px-6 bg-background shrink-0 z-30',
        className
      )}
    >
      {/* Left: Drawer Toggle (<840px) & Google Pill Search (48px tall, max 720px) */}
      <div className="flex items-center gap-2 min-[600px]:gap-3 flex-1 min-w-0">
        <button
          type="button"
          onClick={onToggleMobileSidebar}
          aria-label="Open navigation menu"
          className="min-[840px]:hidden h-[var(--size-control-h)] w-[var(--size-control-h)] rounded-full inline-grid place-items-center text-on-surface-variant state focus-ring touch-target shrink-0 cursor-pointer"
        >
          <Icon name="menu" />
        </button>

        <form
          onSubmit={handleSearchSubmit}
          className="flex items-center gap-2 min-[600px]:gap-3 h-[var(--size-search-h)] px-3 min-[600px]:px-4 rounded-[var(--radius-search)] bg-surface-variant text-on-surface-variant flex-1 max-w-[720px] min-w-0 focus-within:outline focus-within:outline-2 focus-within:outline-primary focus-within:outline-offset-2 transition-colors"
        >
          <Icon name="search" className="text-on-surface-variant shrink-0" />
          <label htmlFor="dashboard-global-search" className="sr-only">
            Search produce and orders
          </label>
          <input
            id="dashboard-global-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search"
            aria-label="Search produce and orders"
            style={{ font: 'var(--type-body-large)' }}
            className="flex-1 min-w-0 border-0 outline-none bg-transparent text-on-surface placeholder:text-on-surface-variant"
          />
        </form>
      </div>

      {/* Right: Quick Marketplace Link, Theme Toggle, Notifications, Cart, User */}
      <div className="flex items-center gap-1 min-[600px]:gap-2 shrink-0">
        <Link
          to="/marketplace"
          title="Browse Public Marketplace"
          style={{ font: 'var(--type-label)' }}
          className="hidden min-[840px]:inline-flex items-center gap-2 h-[var(--size-control-h)] px-3 rounded-[var(--radius-button)] text-primary state focus-ring touch-target"
        >
          <Icon name="storefront" size="sm" />
          <span>Marketplace</span>
        </Link>

        <button
          type="button"
          onClick={toggleDark}
          aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
          className="h-[var(--size-control-h)] w-[var(--size-control-h)] rounded-full inline-grid place-items-center text-on-surface-variant state focus-ring touch-target cursor-pointer"
        >
          <Icon name={isDark ? 'light_mode' : 'dark_mode'} />
        </button>

        {user && (
          <>
            <NotificationCenter />

            {user.user_type === 'buyer' && (
              <Link
                to="/cart"
                aria-label={`Shopping cart with ${itemCount} items`}
                className="relative h-[var(--size-control-h)] w-[var(--size-control-h)] rounded-full inline-grid place-items-center text-on-surface-variant state focus-ring touch-target"
              >
                <Icon name="shopping_cart" />
                {itemCount > 0 && (
                  <span
                    style={{ font: 'var(--type-caption)', fontWeight: 700 }}
                    className="absolute -top-1 -right-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-error px-1 text-on-error"
                  >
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
