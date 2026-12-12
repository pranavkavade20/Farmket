import { Link } from 'react-router-dom';
import { useAuth } from '@/features/auth';
import { useTheme } from '@/context';
import { useCart } from '@/features/buyer';
import { AppIcon } from '@/components/icons';
import { cn } from '@/lib/utils/cn';
import { useI18n } from '@/i18n/I18nContext';
import farmketLogo from '@/assets/images/farmket_logo.png';
import farmketLogoDark from '@/assets/images/farmket_logo_dark.png';
import { LanguageSwitcher } from './LanguageSwitcher';
import NotificationCenter from './NotificationCenter';
import NavUserDropdown from './NavUserDropdown';

export interface DashboardNavbarProps {
  className?: string;
}

export const DashboardNavbar = ({ className }: DashboardNavbarProps) => {
  const { user } = useAuth();
  const { isDark, toggle: toggleDark } = useTheme();
  const { t } = useI18n();
  const { itemCount } = useCart();

  return (
    <header
      className={cn(
        'h-[var(--size-topbar-h)] flex items-center justify-between gap-2 min-[600px]:gap-4 px-[var(--space-4)] min-[600px]:px-[var(--space-6)] min-[840px]:pr-[calc(var(--space-6)+var(--space-4))] min-[1200px]:pl-[var(--space-8)] min-[1200px]:pr-[calc(var(--space-8)+var(--space-4))] bg-background shrink-0 z-30',
        className
      )}
    >
      {/* Left: Brand Mark (<840px when Sidebar is collapsed) */}
      <div className="flex items-center min-w-0">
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
      </div>

      {/* Right: Quick Marketplace Link, Theme Toggle, Notifications, Cart, User */}
      <div className="ml-auto flex items-center gap-1 min-[600px]:gap-2 shrink-0">
        <Link
          to="/marketplace"
          title="Browse Public Marketplace"
          className="hidden min-[840px]:inline-flex items-center gap-2 h-[var(--size-control-h)] px-3 rounded-[var(--radius-button)] type-label text-primary state focus-ring touch-target"
        >
          <AppIcon name="store" size="nav" />
          <span>{t('nav.marketplace')}</span>
        </Link>

        <LanguageSwitcher className="hidden sm:inline-flex" />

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
