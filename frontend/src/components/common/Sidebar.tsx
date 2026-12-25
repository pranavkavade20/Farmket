import React from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/features/auth';
import { useCart } from '@/features/buyer';
import { Avatar, Badge } from '@/components/ui';
import { AppIcon, type AppIconName } from '@/components/icons';
import { cn } from '@/lib/utils/cn';
import { resolveMediaUrl } from '@/lib/utils/media';
import { useGetReservationsQuery } from '@/features/crops/cropsApi';
import { useI18n } from '@/i18n/I18nContext';
import { FarmketLogo } from './FarmketLogo';

export interface SidebarProps {
  className?: string;
}

interface NavItem {
  to: string;
  label: string;
  icon: AppIconName;
  exact?: boolean;
  badge?: string;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

export const Sidebar: React.FC<SidebarProps> = ({ className }) => {
  const { user, logout } = useAuth();
  const { itemCount } = useCart();
  const { t } = useI18n();
  const navigate = useNavigate();

  const isFarmer = user?.user_type === 'farmer';
  const isAdmin = user?.user_type === 'admin';
  const isBuyer = user?.user_type === 'buyer';

  const { data: reservations } = useGetReservationsQuery(undefined, { skip: !isFarmer });
  const pendingReservationCount = isFarmer
    ? reservations?.filter((r) => r.reservation_status === 'PENDING').length || 0
    : 0;

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const displayName = user
    ? user.first_name
      ? `${user.first_name} ${user.last_name || ''}`.trim()
      : user.username
    : '';

  const roleLabel = isFarmer
    ? t('roles.farmer')
    : isAdmin
    ? t('roles.admin')
    : isBuyer
    ? t('roles.buyer')
    : t('common.member');

  const avatarSrc = resolveMediaUrl(user?.profile_picture) || undefined;

  const navigationGroups: NavGroup[] = [
    {
      title: t('nav.workspace'),
      items: [
        {
          to: isAdmin ? '/dashboard/admin/executive' : '/dashboard',
          label: isAdmin ? t('nav.executiveOverview') : t('nav.dashboardOverview'),
          icon: 'dashboard',
          exact: true,
        },
        {
          to: '/messages',
          label: t('nav.messages'),
          icon: 'chat',
        },
      ],
    },

    ...(isFarmer
      ? [
          {
            title: t('nav.farmOperations'),
            items: [
              {
                to: '/dashboard/products',
                label: t('nav.myProducts'),
                icon: 'package' as AppIconName,
                exact: true,
              },
              {
                to: '/dashboard/products/new',
                label: t('nav.addProduct'),
                icon: 'plus' as AppIconName,
              },
              {
                to: '/farmer/crops',
                label: t('nav.cropLifecycles'),
                icon: 'leaf' as AppIconName,
              },
              {
                to: '/farmer/prebookings',
                label: t('nav.preBookings'),
                icon: 'calendar' as AppIconName,
                badge: pendingReservationCount > 0 ? String(pendingReservationCount) : undefined,
              },
              {
                to: '/farmer/orders',
                label: t('nav.receivedOrders'),
                icon: 'cart' as AppIconName,
              },
            ],
          },
          {
            title: t('nav.growthAndReach'),
            items: [
              {
                to: '/dashboard/analytics',
                label: t('nav.salesAnalytics'),
                icon: 'chart-bar' as AppIconName,
              },
              {
                to: '/farmer/payouts',
                label: t('nav.farmerPayouts'),
                icon: 'rupee' as AppIconName,
              },
              {
                to: '/farmer/posts',
                label: t('nav.communityPosts'),
                icon: 'feed' as AppIconName,
              },
              {
                to: '/dashboard/profile',
                label: t('nav.farmProfile'),
                icon: 'user' as AppIconName,
              },
            ],
          },
        ]
      : []),

    ...(isBuyer
      ? [
          {
            title: t('nav.marketplace'),
            items: [
              {
                to: '/marketplace',
                label: t('nav.exploreMarketplace'),
                icon: 'store' as AppIconName,
              },
              {
                to: '/cart',
                label: t('nav.harvestBasket'),
                icon: 'bag' as AppIconName,
                badge: itemCount > 0 ? String(itemCount) : undefined,
              },
              {
                to: '/dashboard/orders',
                label: t('nav.myOrders'),
                icon: 'cart' as AppIconName,
              },
              {
                to: '/dashboard/saved',
                label: t('nav.savedFarmsProduce'),
                icon: 'bookmark' as AppIconName,
              },
              {
                to: '/dashboard/prebookings',
                label: t('nav.myPreBookings'),
                icon: 'calendar' as AppIconName,
              },
              {
                to: '/buyer/analytics',
                label: t('nav.spendAnalytics'),
                icon: 'chart-bar' as AppIconName,
              },
              {
                to: '/feed',
                label: t('nav.farmerCommunity'),
                icon: 'feed' as AppIconName,
              },
              {
                to: '/dashboard/profile',
                label: t('nav.buyerProfile'),
                icon: 'user' as AppIconName,
              },
            ],
          },
        ]
      : []),

    ...(isAdmin
      ? [
          {
            title: t('nav.managementAndAnalytics'),
            items: [
              {
                to: '/dashboard/admin/users',
                label: t('nav.userManagement'),
                icon: 'users' as AppIconName,
              },
              {
                to: '/dashboard/admin/marketplace',
                label: t('nav.marketplaceAnalytics'),
                icon: 'store' as AppIconName,
              },
              {
                to: '/dashboard/admin/crops',
                label: t('nav.cropIntelligence'),
                icon: 'leaf' as AppIconName,
              },
              {
                to: '/dashboard/admin/revenue',
                label: t('nav.revenueAnalytics'),
                icon: 'chart-bar' as AppIconName,
              },
              {
                to: '/dashboard/admin/payouts',
                label: t('nav.adminPayouts'),
                icon: 'rupee' as AppIconName,
              },
              {
                to: '/dashboard/admin/orders',
                label: t('nav.ordersRefunds'),
                icon: 'bag' as AppIconName,
              },
              {
                to: '/dashboard/admin/delivery-slots',
                label: t('nav.adminDeliverySlots'),
                icon: 'calendar' as AppIconName,
              },
              {
                to: '/dashboard/admin/governance',
                label: t('nav.governanceVerification'),
                icon: 'shield-check' as AppIconName,
              },
              {
                to: '/dashboard/admin/moderation',
                label: t('nav.catalogModeration'),
                icon: 'layers' as AppIconName,
              },
            ],
          },
        ]
      : []),
  ];

  const renderNavLink = (item: NavItem) => (
    <NavLink
      key={item.to}
      to={item.to}
      end={item.exact}
      className={({ isActive }) =>
        cn(
          'relative flex items-center gap-[var(--space-3)] h-[var(--size-list-row)] px-[var(--space-4)] rounded-[var(--radius-full)] type-label no-underline state focus-ring touch-target transition-standard',
          isActive
            ? 'bg-secondary-container text-on-secondary-container'
            : 'text-on-surface-variant hover:text-on-surface'
        )
      }
    >
      {({ isActive }) => (
        <>
          <AppIcon name={item.icon} size="nav" active={isActive} />
          <span className="truncate flex-1">{item.label}</span>
          {item.badge && (
            <span className="min-w-[18px] h-[18px] px-[var(--space-1)] rounded-[var(--radius-full)] bg-error text-on-error type-caption font-bold tabular-nums inline-flex items-center justify-center">
              {item.badge}
            </span>
          )}
        </>
      )}
    </NavLink>
  );

  return (
    <aside
      className={cn(
        'hidden min-[840px]:flex flex-col w-[var(--size-drawer-w)] h-full shrink-0 bg-background text-on-surface select-none',
        className
      )}
    >
      {/* Brand Header (height matches topbarH 64px) */}
      <div className="h-[var(--size-topbar-h)] flex items-center justify-between px-4 shrink-0">
        <FarmketLogo size="sm" className="p-1" />

        <Badge
          variant={isFarmer ? 'brand' : isAdmin ? 'warning' : 'default'}
          size="sm"
        >
          {roleLabel}
        </Badge>
      </div>

      {/* Grouped Navigation Links */}
      <nav
        className="flex-1 overflow-y-auto scrollbar-none px-3 py-2 flex flex-col gap-4"
        aria-label={t('nav.sidebarNavigation')}
      >
        {navigationGroups.map((group) => (
          <div key={group.title} className="flex flex-col gap-1">
            <p className="px-[var(--space-4)] pt-[var(--space-2)] pb-[var(--space-1)] type-caption font-medium text-on-surface-variant">
              {group.title}
            </p>
            <div className="flex flex-col gap-1">{group.items.map(renderNavLink)}</div>
          </div>
        ))}
      </nav>

      {/* User Footer Profile & Logout */}
      {user && (
        <div className="p-3 border-t border-outline-variant shrink-0">
          <div className="flex items-center justify-between gap-2 p-1.5 rounded-[var(--radius-md)]">
            <Link
              to="/dashboard/profile"
              className="flex items-center gap-2.5 min-w-0 flex-1 p-1 rounded-[var(--radius-full)] state focus-ring"
              title={t('common.viewProfile')}
            >
              <Avatar
                src={avatarSrc}
                alt={displayName}
                fallback={displayName.charAt(0)}
                size="sm"
              />
              <div className="min-w-0 flex-1">
                <p className="type-label font-medium text-on-surface truncate">
                  {displayName}
                </p>
                <p className="type-caption text-on-surface-variant truncate">
                  {t('nav.roleWorkspace', { role: roleLabel })}
                </p>
              </div>
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              className="h-[var(--size-control-h)] w-[var(--size-control-h)] inline-grid place-items-center rounded-full text-on-surface-variant hover:text-error state focus-ring touch-target cursor-pointer shrink-0"
              aria-label={t('common.logOut')}
              title={t('common.logOut')}
            >
              <AppIcon name="logout" size="nav" />
            </button>
          </div>
        </div>
      )}
    </aside>
  );
};

export default Sidebar;
