import { useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/features/auth';
import { useTheme } from '@/context';
import { Avatar, Badge } from '@/components/ui';
import { Icon, type IconName } from '@/components/ui/Icon';
import { cn } from '@/lib/utils/cn';
import type { ThemeMode } from '@/features/theme/themeSlice';

export interface NavMobileMenuProps {
  isOpen: boolean;
  onClose: () => void;
}

export const NavMobileMenu = ({ isOpen, onClose }: NavMobileMenuProps) => {
  const { user, logout } = useAuth();
  const { mode, setMode } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleLogout = async () => {
    onClose();
    await logout();
    navigate('/login');
  };

  const isActive = (path: string) =>
    location.pathname === path || (path !== '/' && location.pathname.startsWith(path));

  const publicLinks: { to: string; label: string; icon: IconName }[] = [
    { to: '/', label: 'Home', icon: 'home' },
    { to: '/marketplace', label: 'Marketplace', icon: 'storefront' },
    { to: '/feed', label: 'Social Feed', icon: 'newspaper' },
    { to: '/about', label: 'About', icon: 'info' },
  ];

  const workspaceLinks: { to: string; label: string; icon: IconName }[] = !user
    ? []
    : user.user_type === 'farmer'
      ? [
        { to: '/dashboard', label: 'Dashboard', icon: 'dashboard' },
        { to: '/messages', label: 'Messages', icon: 'chat' },
        { to: '/dashboard/profile', label: 'Farm Profile', icon: 'person' },
        { to: '/dashboard/products', label: 'My Products', icon: 'inventory_2' },
        { to: '/farmer/crops', label: 'Crop Tracking', icon: 'eco' },
        { to: '/farmer/orders', label: 'Received Orders', icon: 'shopping_cart' },
        { to: '/farmer/posts', label: 'My Posts', icon: 'newspaper' },
        { to: '/dashboard/analytics', label: 'Sales Analytics', icon: 'bar_chart' },
      ]
      : user.user_type === 'admin'
        ? [
          { to: '/dashboard', label: 'Dashboard', icon: 'dashboard' },
          { to: '/messages', label: 'Messages', icon: 'chat' },
          { to: '/dashboard/admin/executive', label: 'Executive Analytics', icon: 'bar_chart' },
          { to: '/dashboard/admin/marketplace', label: 'Marketplace Analytics', icon: 'storefront' },
        ]
        : [
          { to: '/dashboard', label: 'Dashboard', icon: 'dashboard' },
          { to: '/messages', label: 'Messages', icon: 'chat' },
          { to: '/dashboard/profile', label: 'Profile', icon: 'person' },
          { to: '/dashboard/orders', label: 'My Orders', icon: 'shopping_cart' },
        ];

  const displayName = user
    ? user.first_name
      ? `${user.first_name} ${user.last_name || ''}`.trim()
      : user.username
    : '';

  const roleLabel =
    user?.user_type === 'farmer'
      ? 'Farmer'
      : user?.user_type === 'admin'
        ? 'Admin'
        : 'Buyer';

  const themeOptions: { value: ThemeMode; label: string; icon: IconName }[] = [
    { value: 'system', label: 'System', icon: 'contrast' },
    { value: 'light', label: 'Light', icon: 'light_mode' },
    { value: 'dark', label: 'Dark', icon: 'dark_mode' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 min-[840px]:hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Account and navigation menu"
    >
      {/* Scrim */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-scrim"
        aria-hidden="true"
      />

      {/* Material 3 Surface Container Sheet */}
      <div className="relative z-10 w-full bg-surface-container border-b border-outline-variant rounded-b-[var(--radius-sheet)] shadow-e3 max-h-[85dvh] overflow-y-auto custom-scrollbar">
        <div className="p-4 flex flex-col gap-4">
          <div className="flex items-center justify-between pb-2 border-b border-outline-variant">
            <span style={{ font: 'var(--type-subtitle)' }} className="text-on-surface">
              Menu
            </span>
            <button
              type="button"
              onClick={onClose}
              className="h-[var(--size-control-h)] w-[var(--size-control-h)] rounded-full inline-grid place-items-center text-on-surface-variant state focus-ring touch-target cursor-pointer"
              aria-label="Close menu"
            >
              <Icon name="close" />
            </button>
          </div>

          {user && (
            <div className="p-3 bg-surface border border-outline-variant rounded-[var(--radius-card)] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <Avatar
                  src={user.profile_picture || undefined}
                  alt={displayName}
                  fallback={displayName.charAt(0)}
                  size="md"
                />
                <div className="min-w-0">
                  <p style={{ font: 'var(--type-label)' }} className="text-on-surface truncate">
                    {displayName}
                  </p>
                  <p style={{ font: 'var(--type-caption)' }} className="text-on-surface-variant truncate">
                    {user.email}
                  </p>
                </div>
              </div>
              <Badge variant={user.user_type === 'farmer' ? 'brand' : 'default'} size="sm">
                {roleLabel}
              </Badge>
            </div>
          )}

          {/* Explore Links */}
          <div className="flex flex-col gap-1">
            <span style={{ font: 'var(--type-caption)' }} className="text-on-surface-variant px-3 py-1">
              Explore
            </span>
            {publicLinks.map(({ to, label, icon }) => {
              const active = isActive(to);
              return (
                <Link
                  key={to}
                  to={to}
                  onClick={onClose}
                  style={{ font: 'var(--type-label)' }}
                  className={cn(
                    'flex items-center gap-3 h-[var(--size-list-row)] px-4 rounded-[var(--radius-full)] transition-colors state focus-ring',
                    active
                      ? 'bg-secondary-container text-on-secondary-container'
                      : 'text-on-surface-variant hover:text-on-surface'
                  )}
                >
                  <Icon name={icon} filled={active} />
                  <span>{label}</span>
                </Link>
              );
            })}
          </div>

          {/* Authenticated Workspace Links */}
          {user && workspaceLinks.length > 0 && (
            <div className="flex flex-col gap-1 pt-2 border-t border-outline-variant">
              <span style={{ font: 'var(--type-caption)' }} className="text-on-surface-variant px-3 py-1">
                Your Workspace
              </span>
              {workspaceLinks.map(({ to, label, icon }) => {
                const active = isActive(to);
                return (
                  <Link
                    key={to}
                    to={to}
                    onClick={onClose}
                    style={{ font: 'var(--type-label)' }}
                    className={cn(
                      'flex items-center gap-3 h-[var(--size-list-row)] px-4 rounded-[var(--radius-full)] transition-colors state focus-ring',
                      active
                        ? 'bg-secondary-container text-on-secondary-container'
                        : 'text-on-surface-variant hover:text-on-surface'
                    )}
                  >
                    <Icon name={icon} filled={active} />
                    <span>{label}</span>
                  </Link>
                );
              })}
            </div>
          )}

          {/* Theme Mode & Auth Actions */}
          <div className="pt-2 border-t border-outline-variant flex flex-col gap-3">
            <div>
              <span style={{ font: 'var(--type-caption)' }} className="text-on-surface-variant block mb-2 px-1">
                Appearance
              </span>
              <div className="grid grid-cols-3 gap-2" role="group" aria-label="Appearance theme">
                {themeOptions.map((opt) => {
                  const selected = mode === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setMode(opt.value)}
                      aria-pressed={selected}
                      style={{ font: 'var(--type-label)' }}
                      className={cn(
                        'flex items-center justify-center gap-1.5 h-[var(--size-chip-h)] px-3 rounded-[var(--radius-chip)] transition-colors state focus-ring touch-target cursor-pointer',
                        selected
                          ? 'bg-secondary-container text-on-secondary-container'
                          : 'border border-outline text-on-surface-variant'
                      )}
                    >
                      <Icon name={opt.icon} size="sm" />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {user ? (
              <button
                type="button"
                onClick={handleLogout}
                style={{ font: 'var(--type-label)' }}
                className="flex items-center gap-3 h-[var(--size-list-row)] px-4 rounded-[var(--radius-full)] text-error state focus-ring w-full text-left cursor-pointer"
              >
                <Icon name="logout" />
                <span>Log Out</span>
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    navigate('/login');
                  }}
                  style={{ font: 'var(--type-label)' }}
                  className="h-[var(--size-control-h)] px-6 rounded-[var(--radius-button)] border border-outline text-primary state focus-ring touch-target cursor-pointer"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    navigate('/register');
                  }}
                  style={{ font: 'var(--type-label)' }}
                  className="h-[var(--size-control-h)] px-6 rounded-[var(--radius-button)] bg-primary text-on-primary state focus-ring touch-target cursor-pointer"
                >
                  Sign Up
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default NavMobileMenu;
