import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '@/features/auth';
import { useTheme } from '@/context';
import { useCart } from '@/features/buyer';
import { Container } from '@/components/ui';
import { Icon } from '@/components/ui/Icon';
import { cn } from '@/lib/utils/cn';
import farmketLogo from '@/assets/images/farmket_logo.png';
import farmketLogoDark from '@/assets/images/farmket_logo_dark.png';
import NotificationCenter from './NotificationCenter';
import NavUserDropdown from './NavUserDropdown';
import NavMobileMenu from './NavMobileMenu';

export interface PublicNavbarProps {
  className?: string;
}

export const PublicNavbar = ({ className }: PublicNavbarProps) => {
  const { user } = useAuth();
  const { isDark, toggle: toggleDark } = useTheme();
  const { itemCount } = useCart();
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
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
    { to: '/', label: 'Home' },
    { to: '/marketplace', label: 'Marketplace' },
    { to: '/feed', label: 'Social' },
    { to: '/about', label: 'About' },
  ];

  return (
    <header
      className={cn(
        'sticky top-0 z-40 w-full h-[var(--size-topbar-h)] flex items-center transition-colors duration-[var(--motion-base)]',
        isScrolled
          ? 'bg-surface-container border-b border-outline-variant'
          : 'bg-background border-b border-transparent',
        className
      )}
    >
      <Container maxWidth="wide" className="flex h-full items-center justify-between gap-3">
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
              className="h-8 w-auto object-contain dark:hidden"
            />
            <img
              src={farmketLogoDark}
              alt="Farmket"
              className="h-8 w-auto object-contain hidden dark:block"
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
                  style={{ font: 'var(--type-label)' }}
                  className={cn(
                    'inline-flex items-center h-[var(--size-control-h)] px-4 rounded-[var(--radius-button)] transition-colors state focus-ring',
                    active
                      ? 'bg-secondary-container text-on-secondary-container'
                      : 'text-on-surface-variant hover:text-on-surface'
                  )}
                >
                  {label}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Right: Theme, Notifications, Cart, Auth / User Dropdown, Secondary Menu (<840px) */}
        <div className="flex items-center gap-1 min-[600px]:gap-2 shrink-0">
          <button
            type="button"
            onClick={toggleDark}
            aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            className="h-[var(--size-control-h)] w-[var(--size-control-h)] rounded-full inline-grid place-items-center text-on-surface-variant state focus-ring touch-target cursor-pointer"
          >
            <Icon name={isDark ? 'light_mode' : 'dark_mode'} />
          </button>

          {user ? (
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

              <div className="pl-1 min-[600px]:pl-2 ml-1 border-l border-outline-variant">
                <NavUserDropdown />
              </div>
            </>
          ) : (
            <div className="hidden min-[600px]:flex items-center gap-2 pl-2 ml-1 border-l border-outline-variant">
              <Link
                to="/login"
                style={{ font: 'var(--type-label)' }}
                className="inline-flex items-center justify-center h-[var(--size-control-h)] px-3 rounded-[var(--radius-button)] text-primary state focus-ring touch-target whitespace-nowrap"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                style={{ font: 'var(--type-label)' }}
                className="inline-flex items-center justify-center h-[var(--size-control-h)] px-6 rounded-[var(--radius-button)] bg-primary text-on-primary state focus-ring touch-target whitespace-nowrap"
              >
                Join Farmket
              </Link>
            </div>
          )}

          {/* Secondary menu drawer toggle for <840px (auth, theme mode, workspace shortcuts) */}
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen((prev) => !prev)}
            aria-expanded={isMobileMenuOpen}
            aria-label="Toggle account and quick navigation menu"
            className="min-[840px]:hidden h-[var(--size-control-h)] w-[var(--size-control-h)] rounded-full inline-grid place-items-center text-on-surface-variant state focus-ring touch-target cursor-pointer"
          >
            <Icon name={isMobileMenuOpen ? 'close' : 'menu'} />
          </button>
        </div>
      </Container>

      <NavMobileMenu
        isOpen={isMobileMenuOpen}
        onClose={() => setIsMobileMenuOpen(false)}
      />
    </header>
  );
};

export default PublicNavbar;
