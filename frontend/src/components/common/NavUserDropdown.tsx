import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/features/auth';
import { useCart } from '@/features/buyer';
import { useTheme } from '@/context';
import {
  Avatar,
  Badge,
  Menu,
  MenuTrigger,
  MenuContent,
  MenuItem,
  MenuLabel,
  MenuSeparator,
} from '@/components/ui';
import { AppIcon, type AppIconName } from '@/components/icons';
import { cn } from '@/lib/utils/cn';
import { resolveMediaUrl } from '@/lib/utils/media';
import { useGetReservationsQuery } from '@/features/crops/cropsApi';
import { useI18n } from '@/i18n/I18nContext';
import { LanguageSwitcher } from './LanguageSwitcher';
import type { ThemeMode } from '@/features/theme/themeSlice';

export interface NavUserDropdownProps {
  className?: string;
}

interface DropdownDestination {
  to: string;
  label: string;
  icon: AppIconName;
  trailing?: string;
}

export const NavUserDropdown = ({ className }: NavUserDropdownProps) => {
  const { user, logout } = useAuth();
  const { itemCount } = useCart();
  const { mode, setMode } = useTheme();
  const { t } = useI18n();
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
      ? t('roles.farmer')
      : user.user_type === 'admin'
      ? t('roles.admin')
      : t('roles.buyer');

  const avatarSrc = resolveMediaUrl(user.profile_picture) || undefined;
  const isLinkActive = (path: string) => location.pathname === path;

  const dashboardHome =
    user.user_type === 'admin' ? '/dashboard/admin/executive' : '/dashboard';

  const accountLinks: DropdownDestination[] = [
    {
      to: dashboardHome,
      label: user.user_type === 'admin' ? t('nav.executiveOverview') : t('nav.dashboard'),
      icon: 'dashboard',
    },
    {
      to: '/dashboard/profile',
      label: t('nav.accountSettings'),
      icon: 'user',
    },
  ];

  const quickActions: DropdownDestination[] =
    user.user_type === 'admin'
      ? [
          { to: '/dashboard/admin/users', label: t('nav.manageUsers'), icon: 'users' },
          { to: '/dashboard/admin/marketplace', label: t('nav.marketplaceHealth'), icon: 'store' },
          { to: '/dashboard/admin/revenue', label: t('nav.revenueOverview'), icon: 'chart-bar' },
          { to: '/dashboard/admin/orders', label: t('nav.ordersRefunds'), icon: 'bag' },
        ]
      : user.user_type === 'farmer'
      ? [
          { to: '/dashboard/products/new', label: t('nav.addProduct'), icon: 'plus-circle' },
          {
            to: '/farmer/prebookings',
            label: t('nav.preBookings'),
            icon: 'calendar',
            trailing: pendingReservationCount > 0 ? String(pendingReservationCount) : undefined,
          },
          { to: '/messages', label: t('nav.messages'), icon: 'chat' },
        ]
      : [
          {
            to: '/cart',
            label: t('nav.harvestBasket'),
            icon: 'bag',
            trailing: itemCount > 0 ? String(itemCount) : undefined,
          },
          { to: '/dashboard/orders', label: t('nav.trackOrders'), icon: 'cart' },
          { to: '/dashboard/saved', label: t('nav.savedItems'), icon: 'bookmark' },
          { to: '/messages', label: t('nav.messages'), icon: 'chat' },
        ];

  const themeOptions: { value: ThemeMode; label: string; icon: AppIconName }[] = [
    { value: 'system', label: t('nav.themeSystem'), icon: 'theme-system' },
    { value: 'light', label: t('nav.themeLight'), icon: 'sun' },
    { value: 'dark', label: t('nav.themeDark'), icon: 'moon' },
  ];

  const renderMenuLink = ({ to, label, icon, trailing }: DropdownDestination) => {
    const active = isLinkActive(to);
    return (
      <MenuItem
        key={to}
        icon={
          <span
            className={cn(
              'w-8 h-8 rounded-full inline-flex items-center justify-center transition-standard',
              active
                ? 'bg-primary text-on-primary'
                : 'bg-surface-container text-on-surface-variant'
            )}
          >
            <AppIcon name={icon} size="sm" active={active} />
          </span>
        }
        selected={active}
        trailing={
          trailing ? (
            <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-error text-on-error type-caption font-bold tabular-nums inline-flex items-center justify-center">
              {trailing}
            </span>
          ) : undefined
        }
        onClick={() => navigate(to)}
        className="min-h-[44px] px-2.5 py-1.5 rounded-xl"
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
          aria-label={t('nav.userMenu')}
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

          <AppIcon
            name="chevron-down"
            size="sm"
            className={cn(
              'hidden min-[600px]:inline-block text-on-surface-variant transition-transform duration-[var(--motion-fast)] motion-reduce:transition-none',
              isOpen && 'rotate-180 text-primary'
            )}
          />
        </button>
      </MenuTrigger>

      <MenuContent
        align="end"
        className="w-[300px] p-0 overflow-hidden max-h-[calc(100dvh-100px)] flex flex-col bg-surface border border-outline-variant shadow-e3 rounded-2xl"
      >
        {/* Meta / Instagram-style Account Identity Header */}
        <div className="p-3.5 border-b border-outline-variant bg-surface-container-low/50 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <Avatar
              src={avatarSrc}
              alt={displayName}
              fallback={displayName.charAt(0)}
              size="md"
              className="shrink-0 ring-2 ring-primary/15"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 min-w-0">
                <p className="type-subtitle font-semibold text-on-surface m-0 truncate">
                  {displayName}
                </p>
                {user.is_verified && (
                  <AppIcon
                    name="verified"
                    size="sm"
                    filled
                    className="text-primary shrink-0"
                    aria-label={t('nav.emailVerified')}
                  />
                )}
              </div>
              <p className="type-caption text-on-surface-variant m-0 truncate">
                {user.email}
              </p>
            </div>
            <Badge
              variant={
                user.user_type === 'farmer'
                  ? 'brand'
                  : user.user_type === 'admin'
                  ? 'warning'
                  : 'default'
              }
              size="sm"
              className="shrink-0"
            >
              {roleLabel}
            </Badge>
          </div>
        </div>

        {/* Scrollable Menu Body (scrollbar hidden, scroll preserved) */}
        <div className="p-2 flex flex-col gap-0.5 overflow-y-auto scrollbar-none">
          {accountLinks.map(renderMenuLink)}

          <MenuSeparator className="mx-2 my-1.5" />

          <MenuLabel className="px-2.5 pt-1 pb-1 type-overline text-on-surface-variant">
            {t('nav.quickActions')}
          </MenuLabel>
          {quickActions.map(renderMenuLink)}

          <MenuSeparator className="mx-2 my-1.5" />

          {/* Appearance Segmented Control */}
          <div className="px-2 py-1.5">
            <div className="flex items-center justify-between px-1 mb-1.5">
              <span className="type-caption font-medium text-on-surface-variant">
                {t('nav.appearance')}
              </span>
            </div>
            <div
              className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-surface-container border border-outline-variant/60"
              role="group"
              aria-label={t('nav.appearance')}
            >
              {themeOptions.map((opt) => {
                const selected = mode === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setMode(opt.value)}
                    aria-pressed={selected}
                    className={cn(
                      'flex items-center justify-center gap-1.5 h-8 px-2 rounded-lg type-caption font-medium transition-standard focus-ring cursor-pointer',
                      selected
                        ? 'bg-secondary-container text-on-secondary-container font-semibold shadow-e1'
                        : 'text-on-surface-variant hover:text-on-surface'
                    )}
                  >
                    <AppIcon name={opt.icon} size="xs" active={selected} />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Language Switcher */}
          <div className="px-2 py-1.5">
            <div className="flex items-center justify-between px-1 mb-1.5">
              <span className="type-caption font-medium text-on-surface-variant">
                {t('common.language')}
              </span>
            </div>
            <LanguageSwitcher
              compact={false}
              className="w-full h-9 rounded-xl bg-surface-container border-outline-variant/60 px-2.5"
            />
          </div>

          <MenuSeparator className="mx-2 my-1.5" />

          {/* Logout */}
          <MenuItem
            icon={
              <span className="w-8 h-8 rounded-full bg-error-container/70 text-on-error-container inline-flex items-center justify-center">
                <AppIcon name="logout" size="sm" />
              </span>
            }
            destructive
            onClick={handleLogout}
            className="min-h-[44px] px-2.5 py-1.5 rounded-xl"
          >
            {t('common.logOut')}
          </MenuItem>
        </div>
      </MenuContent>
    </Menu>
  );
};

export default NavUserDropdown;
