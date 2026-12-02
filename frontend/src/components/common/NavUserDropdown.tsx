import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/features/auth';
import { useTheme } from '@/context';
import {
  Avatar,
  Badge,
  Menu,
  MenuTrigger,
  MenuContent,
  MenuItem,
  MenuSeparator,
} from '@/components/ui';
import { Icon, type IconName } from '@/components/ui/Icon';
import { cn } from '@/lib/utils/cn';
import { resolveMediaUrl } from '@/lib/utils/media';
import { useGetReservationsQuery } from '@/features/crops/cropsApi';
import type { ThemeMode } from '@/features/theme/themeSlice';

export interface NavUserDropdownProps {
  className?: string;
}

interface DropdownDestination {
  to: string;
  label: string;
  icon: IconName;
  trailing?: string;
}

export const NavUserDropdown = ({ className }: NavUserDropdownProps) => {
  const { user, logout } = useAuth();
  const { mode, setMode } = useTheme();
  const [isOpen, setIsOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const isFarmer = user?.user_type === 'farmer';
  const { data: reservations } = useGetReservationsQuery(undefined, { skip: !isFarmer });
  const pendingReservationCount = isFarmer
    ? reservations?.filter((r) => r.reservation_status === 'PENDING').length || 0
    : 0;

  if (!user) return null;

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const displayName = user.first_name
    ? `${user.first_name} ${user.last_name || ''}`.trim()
    : user.username;

  const roleLabel =
    user.user_type === 'farmer'
      ? 'Farmer'
      : user.user_type === 'admin'
      ? 'Admin'
      : 'Buyer';

  const avatarSrc = resolveMediaUrl(user.profile_picture) || undefined;
  const isLinkActive = (path: string) => location.pathname === path;

  const dashboardHome =
    user.user_type === 'admin' ? '/dashboard/admin/executive' : '/dashboard';

  const roleLinks: DropdownDestination[] =
    user.user_type === 'admin'
      ? [
          { to: '/dashboard/admin/users', label: 'User Management', icon: 'people' },
          { to: '/dashboard/admin/marketplace', label: 'Marketplace Analytics', icon: 'storefront' },
          { to: '/dashboard/admin/crops', label: 'Crop Intelligence', icon: 'eco' },
          { to: '/dashboard/admin/revenue', label: 'Revenue Analytics', icon: 'bar_chart' },
        ]
      : user.user_type === 'farmer'
      ? [
          { to: '/dashboard/profile', label: 'Farm Profile', icon: 'person' },
          { to: '/dashboard/products', label: 'My Products', icon: 'inventory_2' },
          { to: '/farmer/crops', label: 'Crop Tracking', icon: 'eco' },
          {
            to: '/farmer/prebookings',
            label: 'Pre-Bookings',
            icon: 'calendar_month',
            trailing: pendingReservationCount > 0 ? String(pendingReservationCount) : undefined,
          },
          { to: '/farmer/orders', label: 'Received Orders', icon: 'shopping_cart' },
          { to: '/farmer/posts', label: 'My Posts', icon: 'newspaper' },
          { to: '/dashboard/analytics', label: 'Sales Analytics', icon: 'bar_chart' },
        ]
      : [
          { to: '/dashboard/profile', label: 'Profile', icon: 'person' },
          { to: '/dashboard/orders', label: 'My Orders', icon: 'shopping_cart' },
          { to: '/dashboard/prebookings', label: 'My Pre-Bookings', icon: 'calendar_month' },
          { to: '/cart', label: 'Harvest Basket', icon: 'shopping_bag' },
        ];

  const themeOptions: { value: ThemeMode; label: string; icon: IconName }[] = [
    { value: 'system', label: 'System', icon: 'contrast' },
    { value: 'light', label: 'Light', icon: 'light_mode' },
    { value: 'dark', label: 'Dark', icon: 'dark_mode' },
  ];

  const renderMenuLink = ({ to, label, icon, trailing }: DropdownDestination) => {
    const active = isLinkActive(to);
    return (
      <MenuItem
        key={to}
        icon={icon}
        selected={active}
        trailing={trailing}
        onClick={() => navigate(to)}
        className="min-h-[44px] px-3 rounded-[var(--radius-full)]"
      >
        {label}
      </MenuItem>
    );
  };

  return (
    <Menu open={isOpen} onOpenChange={setIsOpen} className={className}>
      <MenuTrigger>
        <button
          type="button"
          aria-label="User navigation menu"
          className={cn(
            'flex items-center gap-2 h-[var(--size-control-h)] px-1 min-[600px]:px-2 rounded-[var(--radius-full)] transition-standard state focus-ring touch-target cursor-pointer',
            isOpen && 'bg-surface-variant'
          )}
        >
          <Avatar
            src={avatarSrc}
            alt={displayName}
            fallback={displayName.charAt(0)}
            size="sm"
          />

          <div className="hidden min-[840px]:flex flex-col items-start text-left pr-0.5">
            <span className="type-label text-on-surface max-w-[120px] truncate">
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
      </MenuTrigger>

      <MenuContent
        align="end"
        className="w-[280px] p-0 overflow-hidden max-h-[calc(100dvh-120px)] flex flex-col"
      >
        {/* User Identity Header */}
        <div className="p-4 border-b border-outline-variant bg-surface shrink-0">
          <div className="flex items-center justify-between gap-2 mb-1">
            <p className="type-subtitle text-on-surface truncate">
              {displayName}
            </p>
            <Badge
              variant={
                user.user_type === 'farmer'
                  ? 'brand'
                  : user.user_type === 'admin'
                  ? 'warning'
                  : 'default'
              }
              size="sm"
            >
              {roleLabel}
            </Badge>
          </div>
          <p className="type-caption text-on-surface-variant truncate">
            {user.email}
          </p>
        </div>

        {/* Scrollable Menu Items */}
        <div className="p-2 flex flex-col gap-0.5 overflow-y-auto custom-scrollbar">
          {renderMenuLink({ to: dashboardHome, label: 'Dashboard', icon: 'dashboard' })}
          {renderMenuLink({ to: '/messages', label: 'Messages', icon: 'chat' })}

          <MenuSeparator className="mx-2" />

          {roleLinks.map(renderMenuLink)}

          <MenuSeparator className="mx-2" />

          {/* Theme Mode Selector (System / Light / Dark) */}
          <div className="px-2 py-1.5">
            <p className="type-caption text-on-surface-variant mb-1.5 px-1">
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
                    className={cn(
                      'flex items-center justify-center gap-1 h-8 px-2 rounded-[var(--radius-chip)] type-caption font-medium transition-standard state focus-ring cursor-pointer',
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

          <MenuSeparator className="mx-2" />

          {/* Logout */}
          <MenuItem
            icon="logout"
            destructive
            onClick={handleLogout}
            className="min-h-[44px] px-3 rounded-[var(--radius-full)]"
          >
            Log Out
          </MenuItem>
        </div>
      </MenuContent>
    </Menu>
  );
};

export default NavUserDropdown;
