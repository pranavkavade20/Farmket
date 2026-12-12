import React from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/features/auth';
import { useCart } from '@/features/buyer';
import { Avatar, Badge } from '@/components/ui';
import { AppIcon, type AppIconName } from '@/components/icons';
import { cn } from '@/lib/utils/cn';
import { resolveMediaUrl } from '@/lib/utils/media';
import { useGetReservationsQuery } from '@/features/crops/cropsApi';
import farmketLogo from '@/assets/images/farmket_logo.png';
import farmketLogoDark from '@/assets/images/farmket_logo_dark.png';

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
    ? 'Farmer'
    : isAdmin
    ? 'Admin'
    : isBuyer
    ? 'Buyer'
    : 'Member';

  const avatarSrc = resolveMediaUrl(user?.profile_picture) || undefined;

  const navigationGroups: NavGroup[] = [
    {
      title: 'Workspace',
      items: [
        {
          to: isAdmin ? '/dashboard/admin/executive' : '/dashboard',
          label: isAdmin ? 'Executive Overview' : 'Dashboard Overview',
          icon: 'dashboard',
          exact: true,
        },
        {
          to: '/messages',
          label: 'Messages',
          icon: 'chat',
        },
      ],
    },

    ...(isFarmer
      ? [
          {
            title: 'Farm Operations',
            items: [
              {
                to: '/dashboard/products',
                label: 'My Products',
                icon: 'package' as AppIconName,
                exact: true,
              },
              {
                to: '/dashboard/products/new',
                label: 'Add Product',
                icon: 'plus' as AppIconName,
              },
              {
                to: '/farmer/crops',
                label: 'Crop Lifecycle',
                icon: 'leaf' as AppIconName,
              },
              {
                to: '/farmer/prebookings',
                label: 'Pre-Bookings',
                icon: 'calendar' as AppIconName,
                badge: pendingReservationCount > 0 ? String(pendingReservationCount) : undefined,
              },
              {
                to: '/farmer/orders',
                label: 'Received Orders',
                icon: 'cart' as AppIconName,
              },
            ],
          },
          {
            title: 'Growth & Reach',
            items: [
              {
                to: '/dashboard/analytics',
                label: 'Sales Analytics',
                icon: 'chart-bar' as AppIconName,
              },
              {
                to: '/farmer/posts',
                label: 'Community Posts',
                icon: 'feed' as AppIconName,
              },
              {
                to: '/dashboard/profile',
                label: 'Farm Profile',
                icon: 'user' as AppIconName,
              },
            ],
          },
        ]
      : []),

    ...(isBuyer
      ? [
          {
            title: 'Marketplace',
            items: [
              {
                to: '/marketplace',
                label: 'Explore Marketplace',
                icon: 'store' as AppIconName,
              },
              {
                to: '/cart',
                label: 'Harvest Basket',
                icon: 'bag' as AppIconName,
                badge: itemCount > 0 ? String(itemCount) : undefined,
              },
              {
                to: '/dashboard/orders',
                label: 'My Orders',
                icon: 'cart' as AppIconName,
              },
              {
                to: '/dashboard/saved',
                label: 'Saved Farms & Produce',
                icon: 'bookmark' as AppIconName,
              },
              {
                to: '/dashboard/prebookings',
                label: 'My Pre-Bookings',
                icon: 'calendar' as AppIconName,
              },
              {
                to: '/buyer/analytics',
                label: 'Spend Analytics',
                icon: 'chart-bar' as AppIconName,
              },
              {
                to: '/feed',
                label: 'Farmer Community',
                icon: 'feed' as AppIconName,
              },
              {
                to: '/dashboard/profile',
                label: 'Buyer Profile',
                icon: 'user' as AppIconName,
              },
            ],
          },
        ]
      : []),

    ...(isAdmin
      ? [
          {
            title: 'Management & Analytics',
            items: [
              {
                to: '/dashboard/admin/users',
                label: 'User Management',
                icon: 'users' as AppIconName,
              },
              {
                to: '/dashboard/admin/marketplace',
                label: 'Marketplace Analytics',
                icon: 'store' as AppIconName,
              },
              {
                to: '/dashboard/admin/crops',
                label: 'Crop Intelligence',
                icon: 'leaf' as AppIconName,
              },
              {
                to: '/dashboard/admin/revenue',
                label: 'Revenue Analytics',
                icon: 'chart-bar' as AppIconName,
              },
              {
                to: '/dashboard/admin/orders',
                label: 'Orders & Refunds',
                icon: 'bag' as AppIconName,
              },
              {
                to: '/dashboard/admin/governance',
                label: 'Governance & Verification',
                icon: 'shield-check' as AppIconName,
              },
              {
                to: '/dashboard/admin/moderation',
                label: 'Catalog & Moderation',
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
        <Link
          to="/"
          className="flex items-center gap-2 py-1 focus-ring rounded-[var(--radius-sm)]"
          aria-label="Farmket Home"
        >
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
        </Link>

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
        aria-label="Sidebar Navigation"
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
              title="View profile"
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
                  {roleLabel} Workspace
                </p>
              </div>
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              className="h-[var(--size-control-h)] w-[var(--size-control-h)] inline-grid place-items-center rounded-full text-on-surface-variant hover:text-error state focus-ring touch-target cursor-pointer shrink-0"
              aria-label="Log Out"
              title="Log Out"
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
