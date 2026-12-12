import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '@/features/auth';
import { useTheme } from '@/context';
import { useCart } from '@/features/buyer';
import { Container } from '@/components/ui';
import { AppIcon } from '@/components/icons';
import { cn } from '@/lib/utils/cn';
import { useI18n } from '@/i18n/I18nContext';
import farmketLogo from '@/assets/images/farmket_logo.png';
import farmketLogoDark from '@/assets/images/farmket_logo_dark.png';
import { LanguageSwitcher } from './LanguageSwitcher';
import NotificationCenter from './NotificationCenter';
import NavUserDropdown from './NavUserDropdown';

export interface PublicNavbarProps {
  className?: string;
}

export const PublicNavbar = ({ className }: PublicNavbarProps) => {
  const { user } = useAuth();
  const { isDark, toggle: toggleDark } = useTheme();
  const { t } = useI18n();
  const { itemCount } = useCart();
  const [isScrolled, setIsScrolled] = useState(false);
  const location = useLocation();

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 12);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const isActive = (path: string) =>
    location.pathname === path || (path !== '/' && location.pathname.startsWith(path));

  const navLinks = [
    { to: '/', label: t('nav.home') },
    { to: '/marketplace', label: t('nav.marketplace') },
    { to: '/feed', label: t('nav.social') },
    { to: '/about', label: t('nav.about') },
  ];

  return (
    <header
      className={cn(
        'sticky top-0 z-40 w-full h-[var(--size-topbar-h)] flex items-center transition-colors duration-[var(--motion-base)]',
        isScrolled
          ? 'bg-surface border-b border-outline-variant'
          : 'bg-background border-b border-transparent',
        className
      )}
    >
      <Container maxWidth="wide" className="flex h-full items-center justify-between gap-2 min-[600px]:gap-3">
        {/* Left: Brand Logo & Expanded Navigation (>=840px) */}
        <div className="flex items-center gap-4 min-[840px]:gap-6 shrink-0">
          <Link
            to="/"
            className="flex items-center py-1 px-1 rounded-[var(--radius-sm)] state focus-ring"
            aria-label="Farmket Home"
          >
            <img
              src={farmketLogo}
              alt="Farmket"
              className="h-7 min-[600px]:h-8 w-auto object-contain dark:hidden"
            />
            <img
              src={farmketLogoDark}
              alt="Farmket"
              className="h-7 min-[600px]:h-8 w-auto object-contain hidden dark:block"
            />
          </Link>

          <nav className="hidden min-[840px]:flex items-center gap-1" aria-label="Main Navigation">
            {navLinks.map(({ to, label }) => {
              const active = isActive(to);
              return (
                <Link
                  key={to}
                  to={to}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'inline-flex items-center h-[var(--size-control-h)] px-4 rounded-[var(--radius-button)] type-label transition-standard state focus-ring',
                    active
                      ? 'bg-surface-container text-on-surface font-medium'
                      : 'text-on-surface-variant hover:text-on-surface'
                  )}
                >
                  {label}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Right: Language, Theme, Notifications, Cart, Auth CTAs / User Dropdown */}
        <div className="flex items-center gap-1 min-[600px]:gap-2 shrink-0">
          <LanguageSwitcher className="hidden sm:inline-flex" />

          <button
            type="button"
            onClick={toggleDark}
            aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            className="h-[var(--size-control-h)] w-[var(--size-control-h)] rounded-full inline-grid place-items-center text-on-surface-variant hover:text-on-surface transition-standard state focus-ring touch-target cursor-pointer"
          >
            <AppIcon name={isDark ? 'sun' : 'moon'} size="nav" />
          </button>

          {user ? (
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

              <div className="pl-1 min-[600px]:pl-2 ml-1 border-l border-outline-variant">
                <NavUserDropdown />
              </div>
            </>
          ) : (
            <div className="flex items-center gap-1.5 min-[600px]:gap-2 pl-1.5 min-[600px]:pl-2 ml-0.5 min-[600px]:ml-1 border-l border-outline-variant">
                <Link
                  to="/login"
                  className="inline-flex items-center justify-center h-[var(--size-control-h)] px-2.5 min-[600px]:px-3 rounded-[var(--radius-button)] type-label text-primary state focus-ring touch-target whitespace-nowrap"
                >
                  {t('nav.signIn')}
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center justify-center h-[var(--size-control-h)] px-3.5 min-[600px]:px-6 rounded-[var(--radius-button)] type-label bg-primary text-on-primary state focus-ring touch-target whitespace-nowrap"
                >
                  <span className="min-[600px]:hidden">{t('nav.join')}</span>
                  <span className="hidden min-[600px]:inline">{t('nav.joinFarmket')}</span>
                </Link>
            </div>
          )}
        </div>
      </Container>
    </header>
  );
};

export default PublicNavbar;
