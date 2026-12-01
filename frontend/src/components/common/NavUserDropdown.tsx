import { useState, useRef, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/features/auth';
import { useTheme } from '@/context';
import { Avatar, Badge } from '@/components/ui';
import { Icon, type IconName } from '@/components/ui/Icon';
import { cn } from '@/lib/utils/cn';
import type { ThemeMode } from '@/features/theme/themeSlice';

export interface NavUserDropdownProps {
  className?: string;
}

export const NavUserDropdown = ({ className }: NavUserDropdownProps) => {
  const { user, logout } = useAuth();
  const { mode, setMode } = useTheme();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = async () => {
    setIsOpen(false);
    await logout();
    navigate('/login');
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  if (!user) return null;

  const displayName = user.first_name
    ? `${user.first_name} ${user.last_name || ''}`.trim()
    : user.username;

  const roleLabel =
    user.user_type === 'farmer'
      ? 'Farmer'
      : user.user_type === 'admin'
      ? 'Admin'
      : 'Buyer';

  const isLinkActive = (path: string) => location.pathname === path;

  const roleLinks: { to: string; label: string; icon: IconName }[] =
    user.user_type === 'admin'
      ? [
          { to: '/dashboard/admin/executive', label: 'Executive Analytics', icon: 'bar_chart' },
          { to: '/dashboard/admin/marketplace', label: 'Marketplace Analytics', icon: 'storefront' },
        ]
      : user.user_type === 'farmer'
      ? [
          { to: '/dashboard/profile', label: 'Farm Profile', icon: 'person' },
          { to: '/dashboard/products', label: 'My Products', icon: 'inventory_2' },
          { to: '/farmer/crops', label: 'Crop Tracking', icon: 'eco' },
          { to: '/farmer/orders', label: 'Received Orders', icon: 'shopping_cart' },
          { to: '/farmer/posts', label: 'My Posts', icon: 'newspaper' },
          { to: '/dashboard/analytics', label: 'Analytics', icon: 'bar_chart' },
        ]
      : [
          { to: '/dashboard/profile', label: 'Profile', icon: 'person' },
          { to: '/dashboard/orders', label: 'My Orders', icon: 'shopping_cart' },
        ];

  const themeOptions: { value: ThemeMode; label: string; icon: IconName }[] = [
    { value: 'system', label: 'System', icon: 'contrast' },
    { value: 'light', label: 'Light', icon: 'light_mode' },
    { value: 'dark', label: 'Dark', icon: 'dark_mode' },
  ];

  const renderMenuLink = (to: string, label: string, icon: IconName) => {
    const active = isLinkActive(to);
    return (
      <Link
        key={to}
        to={to}
        onClick={() => setIsOpen(false)}
        role="menuitem"
        style={{ font: 'var(--type-label)' }}
        className={cn(
          'flex items-center gap-3 min-h-[44px] px-3 rounded-[var(--radius-full)] transition-colors state focus-ring',
          active
            ? 'bg-secondary-container text-on-secondary-container'
            : 'text-on-surface hover:text-on-surface'
        )}
      >
        <Icon name={icon} filled={active} size="sm" className={active ? 'text-on-secondary-container' : 'text-on-surface-variant'} />
        <span className="truncate">{label}</span>
      </Link>
    );
  };

  return (
    <div className={cn('relative', className)} ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-label="User navigation menu"
        className={cn(
          'flex items-center gap-2 h-[var(--size-control-h)] px-1 min-[600px]:px-2 rounded-[var(--radius-full)] transition-colors state focus-ring touch-target cursor-pointer',
          isOpen && 'bg-surface-variant'
        )}
      >
        <Avatar
          src={user.profile_picture || undefined}
          alt={displayName}
          fallback={displayName.charAt(0)}
          size="sm"
        />

        <div className="hidden min-[840px]:flex flex-col items-start text-left pr-0.5">
          <span style={{ font: 'var(--type-label)' }} className="text-on-surface max-w-[120px] truncate">
            {displayName}
          </span>
        </div>

        <Icon
          name="expand_more"
          size="sm"
          className={cn(
            'hidden min-[600px]:inline-block text-on-surface-variant transition-transform duration-[var(--motion-fast)]',
            isOpen && 'rotate-180 text-primary'
          )}
        />
      </button>

      {isOpen && (
        <div
          role="menu"
          aria-orientation="vertical"
          className="absolute right-0 top-full mt-2 w-72 bg-surface-container rounded-[var(--radius-lg)] shadow-e2 border border-outline-variant overflow-hidden z-50 focus:outline-none"
        >
          {/* User Identity Header */}
          <div className="p-4 border-b border-outline-variant bg-surface">
            <div className="flex items-center justify-between gap-2 mb-1">
              <p style={{ font: 'var(--type-subtitle)' }} className="text-on-surface truncate">
                {displayName}
              </p>
              <Badge variant={user.user_type === 'farmer' ? 'brand' : 'default'} size="sm">
                {roleLabel}
              </Badge>
            </div>
            <p style={{ font: 'var(--type-caption)' }} className="text-on-surface-variant truncate">
              {user.email}
            </p>
          </div>

          {/* Menu Items */}
          <div className="p-2 flex flex-col gap-1 max-h-[calc(100dvh-220px)] overflow-y-auto custom-scrollbar">
            {renderMenuLink('/dashboard', 'Dashboard', 'dashboard')}
            {renderMenuLink('/messages', 'Messages', 'chat')}

            <div className="h-px bg-outline-variant my-1 mx-2" />

            {roleLinks.map((item) => renderMenuLink(item.to, item.label, item.icon))}

            <div className="h-px bg-outline-variant my-1 mx-2" />

            {/* Theme Mode Selector (System / Light / Dark) */}
            <div className="px-2 py-1.5">
              <p style={{ font: 'var(--type-caption)' }} className="text-on-surface-variant mb-1.5 px-1">
                Theme
              </p>
              <div className="grid grid-cols-3 gap-1" role="group" aria-label="Appearance theme">
                {themeOptions.map((opt) => {
                  const selected = mode === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setMode(opt.value)}
                      aria-pressed={selected}
                      style={{ font: 'var(--type-caption)', fontWeight: 500 }}
                      className={cn(
                        'flex items-center justify-center gap-1 h-8 px-2 rounded-[var(--radius-chip)] transition-colors state focus-ring cursor-pointer',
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

            <div className="h-px bg-outline-variant my-1 mx-2" />

            {/* Logout */}
            <button
              type="button"
              onClick={handleLogout}
              role="menuitem"
              style={{ font: 'var(--type-label)' }}
              className="flex items-center gap-3 min-h-[44px] px-3 rounded-[var(--radius-full)] text-error state focus-ring w-full text-left cursor-pointer"
            >
              <Icon name="logout" size="sm" />
              <span>Log Out</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default NavUserDropdown;
