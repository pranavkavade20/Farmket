import React, { useEffect } from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/features/auth';
import { Avatar, Badge } from '@/components/ui';
import { Icon, type IconName } from '@/components/ui/Icon';
import { cn } from '@/lib/utils/cn';
import { useGetReservationsQuery } from '@/features/crops/cropsApi';
import farmketLogo from '@/assets/images/farmket_logo.png';
import farmketLogoDark from '@/assets/images/farmket_logo_dark.png';
import './AppShellNav.css';

export interface SidebarProps {
  isMobileOpen?: boolean;
  onCloseMobile?: () => void;
  className?: string;
}

interface NavItem {
  to: string;
  label: string;
  icon: IconName;
  exact?: boolean;
  badge?: string;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

export const Sidebar: React.FC<SidebarProps> = ({
  isMobileOpen = false,
  onCloseMobile,
  className,
}) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const isFarmer = user?.user_type === 'farmer';
  const isAdmin = user?.user_type === 'admin';
  const isBuyer = user?.user_type === 'buyer';

  const { data: reservations } = useGetReservationsQuery(undefined, { skip: !user });
  const pendingReservationCount = isFarmer
    ? reservations?.filter((r) => r.reservation_status === 'PENDING').length || 0
    : 0;

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && isMobileOpen && onCloseMobile) {
        onCloseMobile();
      }
    };
    if (isMobileOpen) {
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isMobileOpen, onCloseMobile]);

  const handleLogout = async () => {
    if (onCloseMobile) onCloseMobile();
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
                icon: 'inventory_2' as IconName,
                exact: true,
              },
              {
                to: '/dashboard/products/new',
                label: 'Add Product',
                icon: 'add' as IconName,
              },
              {
                to: '/farmer/crops',
                label: 'Crop Lifecycle',
                icon: 'eco' as IconName,
              },
              {
                to: '/farmer/prebookings',
                label: 'Pre-Bookings',
                icon: 'calendar_month' as IconName,
                badge: pendingReservationCount > 0 ? String(pendingReservationCount) : undefined,
              },
              {
                to: '/farmer/orders',
                label: 'Received Orders',
                icon: 'shopping_cart' as IconName,
              },
            ],
          },
          {
            title: 'Growth & Reach',
            items: [
              {
                to: '/dashboard/analytics',
                label: 'Sales Analytics',
                icon: 'bar_chart' as IconName,
              },
              {
                to: '/farmer/posts',
                label: 'Community Posts',
                icon: 'newspaper' as IconName,
              },
              {
                to: '/dashboard/profile',
                label: 'Farm Profile',
                icon: 'person' as IconName,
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
                icon: 'storefront' as IconName,
              },
              {
                to: '/dashboard/orders',
                label: 'My Orders',
                icon: 'shopping_cart' as IconName,
              },
              {
                to: '/dashboard/prebookings',
                label: 'My Pre-Bookings',
                icon: 'calendar_month' as IconName,
              },
              {
                to: '/feed',
                label: 'Farmer Community',
                icon: 'newspaper' as IconName,
              },
              {
                to: '/dashboard/profile',
                label: 'Buyer Profile',
                icon: 'person' as IconName,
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
                icon: 'people' as IconName,
              },
              {
                to: '/dashboard/admin/marketplace',
                label: 'Marketplace Analytics',
                icon: 'storefront' as IconName,
              },
              {
                to: '/dashboard/admin/crops',
                label: 'Crop Intelligence',
                icon: 'eco' as IconName,
              },
              {
                to: '/dashboard/admin/revenue',
                label: 'Revenue Analytics',
                icon: 'bar_chart' as IconName,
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
      onClick={onCloseMobile}
      className="fk-drawer-row state focus-ring touch-target"
    >
      {({ isActive }) => (
        <>
          <Icon name={item.icon} filled={isActive} />
          <span className="truncate flex-1">{item.label}</span>
          {item.badge && <span className="fk-drawer-badge">{item.badge}</span>}
        </>
      )}
    </NavLink>
  );

  const sidebarContent = (
    <div className="fk-drawer-surface">
      {/* Brand Header (height matches topbarH 64px) */}
      <div className="h-[var(--size-topbar-h)] flex items-center justify-between px-4 shrink-0">
        <Link
          to="/"
          onClick={onCloseMobile}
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

        <div className="flex items-center gap-1.5">
          <Badge
            variant={isFarmer ? 'brand' : isAdmin ? 'warning' : 'default'}
            size="sm"
          >
            {roleLabel}
          </Badge>

          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              className="min-[840px]:hidden h-[var(--size-control-h)] w-[var(--size-control-h)] inline-grid place-items-center rounded-full text-on-surface-variant state focus-ring touch-target cursor-pointer"
              aria-label="Close navigation drawer"
            >
              <Icon name="close" />
            </button>
          )}
        </div>
      </div>

      {/* Grouped Navigation Links */}
      <nav
        className="flex-1 overflow-y-auto custom-scrollbar px-3 py-2 flex flex-col gap-4"
        aria-label="Sidebar Navigation"
      >
        {navigationGroups.map((group) => (
          <div key={group.title} className="flex flex-col gap-1">
            <p className="fk-drawer-section-label">{group.title}</p>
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
              onClick={onCloseMobile}
              className="flex items-center gap-2.5 min-w-0 flex-1 p-1 rounded-[var(--radius-full)] state focus-ring"
              title="View profile"
            >
              <Avatar
                src={user.profile_picture || undefined}
                alt={displayName}
                fallback={displayName.charAt(0)}
                size="sm"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-on-surface" style={{ font: 'var(--type-label)' }}>
                  {displayName}
                </p>
                <p className="truncate text-on-surface-variant" style={{ font: 'var(--type-caption)' }}>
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
              <Icon name="logout" />
            </button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Expanded (>=840px) Persistent Google Navigation Drawer (256px) */}
      <aside className={cn('fk-drawer-desktop', className)}>{sidebarContent}</aside>

      {/* Compact/Medium (<840px) Modal Drawer Overlay */}
      {isMobileOpen && (
        <div
          className="fk-drawer-modal"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation drawer"
        >
          <div className="fk-drawer-scrim" onClick={onCloseMobile} aria-hidden="true" />
          <div className="fk-drawer-sheet">{sidebarContent}</div>
        </div>
      )}
    </>
  );
};

export default Sidebar;
