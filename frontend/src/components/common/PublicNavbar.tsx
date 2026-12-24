import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '@/features/auth';
import { useCart } from '@/features/buyer';
import { Container } from '@/components/ui';
import { AppIcon } from '@/components/icons';
import { cn } from '@/lib/utils/cn';
import { useI18n } from '@/i18n/I18nContext';
import { FarmketLogo } from './FarmketLogo';
import { LanguageSwitcher } from './LanguageSwitcher';
import NotificationCenter from './NotificationCenter';
import NavUserDropdown from './NavUserDropdown';

export interface PublicNavbarProps {
  className?: string;
}

export const PublicNavbar = ({ className }: PublicNavbarProps) => {
  const { user } = useAuth();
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
        'sticky top-0 z-40 w-full h-[var(--size-topbar-h)] flex items-center backdrop-blur-md transition-all duration-[var(--motion-base)]',
        isScrolled
          ? 'bg-surface/92 border-b border-outline-variant shadow-[0_1px_12px_rgba(15,23,42,0.05)] dark:shadow-[0_1px_14px_rgba(0,0,0,0.35)]'
          : 'bg-background/85 border-b border-outline-variant/40',
        className
      )}
    >
      <Container maxWidth="wide" className="flex h-full items-center justify-between gap-2 min-[600px]:gap-3">
        {/* Left: Brand Logo & Expanded Navigation (>=840px) */}
        <div className="flex items-center gap-4 min-[840px]:gap-7 shrink-0">
          <FarmketLogo size="md" className="p-1" />

          <nav className="hidden min-[840px]:flex items-center gap-1.5" aria-label={t('nav.mainNavigation')}>
            {navLinks.map(({ to, label }) => {
              const active = isActive(to);
              return (
                <Link
                  key={to}
                  to={to}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'relative inline-flex items-center h-[var(--size-control-h)] px-4 rounded-[var(--radius-button)] type-label transition-standard state focus-ring',
                    active
                      ? 'bg-primary-container/75 text-brand-text font-medium'
                      : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container/60'
                  )}
                >
                  <span>{label}</span>
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-1 left-4 right-4 h-[2px] rounded-full bg-primary"
                    />
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Right: Notifications, Cart, Auth CTAs / User Dropdown */}
        <div className="flex items-center gap-1 min-[600px]:gap-2 shrink-0">
          {user ? (
            <>
              <NotificationCenter />

              {user.user_type === 'buyer' && (
                <Link
                  to="/cart"
                  aria-label={t('nav.cartAria', { count: itemCount })}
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
            <>
              <LanguageSwitcher compact className="shrink-0 max-w-[116px] px-2" />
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
            </>
          )}
        </div>
      </Container>
    </header>
  );
};

export default PublicNavbar;
