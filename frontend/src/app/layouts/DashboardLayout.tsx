import { lazy, Suspense, useMemo } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Navbar, Sidebar } from '@/components/common';
import {
  BottomNav,
  NavRail,
  type ShellNavDestination,
} from '@/components/common/AppShellNav';
import { useAppSelector } from '@/app/hooks';
import { useAuth } from '@/features/auth';
import { useGetReservationsQuery } from '@/features/crops/cropsApi';
import { cn } from '@/lib/utils/cn';

const CropReservationModal = lazy(
  () => import('@/features/crops/components/CropReservationModal')
);

const DashboardLayout = () => {
  const location = useLocation();
  const { user } = useAuth();
  const { isReservationModalOpen, selectedCropId } = useAppSelector((state) => state.crops);
  const isChat = location.pathname.startsWith('/messages');
  const isFarmer = user?.user_type === 'farmer';

  const { data: reservations } = useGetReservationsQuery(undefined, {
    skip: !isFarmer,
  });

  const pendingReservationCount = useMemo(
    () =>
      isFarmer
        ? reservations?.filter((r) => r.reservation_status === 'PENDING').length || 0
        : 0,
    [isFarmer, reservations]
  );

  const bottomDestinations: ShellNavDestination[] = useMemo(() => {
    if (user?.user_type === 'farmer') {
      return [
        { to: '/dashboard', label: 'Overview', icon: 'dashboard', exact: true },
        { to: '/dashboard/products', label: 'Products', icon: 'inventory_2' },
        {
          to: '/farmer/crops',
          label: 'Crops',
          icon: 'eco',
          badgeCount: pendingReservationCount,
        },
        { to: '/farmer/orders', label: 'Orders', icon: 'shopping_cart' },
        { to: '/messages', label: 'Messages', icon: 'chat' },
      ];
    }
    if (user?.user_type === 'admin') {
      return [
        { to: '/dashboard/admin/executive', label: 'Overview', icon: 'dashboard', exact: true },
        { to: '/dashboard/admin/users', label: 'Users', icon: 'people' },
        { to: '/dashboard/admin/marketplace', label: 'Market', icon: 'storefront' },
        { to: '/dashboard/admin/revenue', label: 'Revenue', icon: 'bar_chart' },
        { to: '/messages', label: 'Messages', icon: 'chat' },
      ];
    }
    return [
      { to: '/dashboard', label: 'Overview', icon: 'dashboard', exact: true },
      { to: '/marketplace', label: 'Market', icon: 'storefront' },
      { to: '/dashboard/orders', label: 'Orders', icon: 'shopping_cart' },
      { to: '/feed', label: 'Social', icon: 'newspaper' },
      { to: '/messages', label: 'Messages', icon: 'chat' },
    ];
  }, [user?.user_type, pendingReservationCount]);

  const railDestinations: ShellNavDestination[] = useMemo(() => {
    if (user?.user_type === 'farmer') {
      return [
        { to: '/dashboard', label: 'Overview', icon: 'dashboard', exact: true },
        { to: '/dashboard/products', label: 'Products', icon: 'inventory_2' },
        { to: '/farmer/crops', label: 'Crops', icon: 'eco' },
        {
          to: '/farmer/prebookings',
          label: 'Pre-Books',
          icon: 'calendar_month',
          badgeCount: pendingReservationCount,
        },
        { to: '/farmer/orders', label: 'Orders', icon: 'shopping_cart' },
        { to: '/messages', label: 'Messages', icon: 'chat' },
      ];
    }
    if (user?.user_type === 'admin') {
      return [
        { to: '/dashboard/admin/executive', label: 'Overview', icon: 'dashboard', exact: true },
        { to: '/dashboard/admin/users', label: 'Users', icon: 'people' },
        { to: '/dashboard/admin/marketplace', label: 'Market', icon: 'storefront' },
        { to: '/dashboard/admin/crops', label: 'Crops', icon: 'eco' },
        { to: '/dashboard/admin/revenue', label: 'Revenue', icon: 'bar_chart' },
        { to: '/messages', label: 'Messages', icon: 'chat' },
      ];
    }
    return [
      { to: '/dashboard', label: 'Overview', icon: 'dashboard', exact: true },
      { to: '/marketplace', label: 'Market', icon: 'storefront' },
      { to: '/dashboard/orders', label: 'Orders', icon: 'shopping_cart' },
      { to: '/dashboard/prebookings', label: 'Pre-Books', icon: 'calendar_month' },
      { to: '/feed', label: 'Social', icon: 'newspaper' },
      { to: '/messages', label: 'Messages', icon: 'chat' },
    ];
  }, [user?.user_type, pendingReservationCount]);

  return (
    <div className="flex min-h-[100dvh] h-[100dvh] w-full bg-background text-on-surface overflow-hidden">
      {/* Accessibility Skip Link */}
      <a href="#dashboard-main-content" className="skip-link">
        Skip to main content
      </a>

      {/* Expanded (>=840px) Persistent Navigation Drawer */}
      <Sidebar />

      {/* Main Workspace Frame */}
      <div className="flex flex-1 min-w-0 flex-col overflow-hidden bg-background">
        {/* Workspace Top App Bar */}
        <Navbar isDashboard />

        {/* Medium Rail + Scrollable Rounded Content Panel */}
        <div className="flex-1 min-h-0 overflow-hidden min-[600px]:grid min-[600px]:grid-cols-[var(--size-rail-w)_minmax(0,1fr)] min-[840px]:block min-[840px]:pr-[var(--space-4)] min-[840px]:pb-[var(--space-4)]">
          <NavRail
            destinations={railDestinations}
            ariaLabel="Workspace navigation rail"
            sticky={false}
          />

          <main
            id="dashboard-main-content"
            role="main"
            tabIndex={-1}
            className={cn(
              'h-full w-full focus:outline-none',
              isChat
                ? 'p-0 pb-[calc(var(--size-navbar-h)+env(safe-area-inset-bottom))] min-[600px]:p-0 overflow-hidden min-[840px]:bg-surface min-[840px]:rounded-[var(--radius-panel)]'
                : 'overflow-y-auto custom-scrollbar bg-background px-[var(--space-4)] pt-[var(--space-4)] pb-[calc(var(--size-navbar-h)+var(--space-6)+env(safe-area-inset-bottom))] min-[600px]:px-[var(--space-6)] min-[600px]:pt-[var(--space-6)] min-[600px]:pb-[var(--space-10)] min-[1200px]:px-[var(--space-8)] min-[1200px]:pt-[var(--space-8)] min-[1200px]:pb-[var(--space-12)] min-[840px]:bg-surface min-[840px]:rounded-[var(--radius-panel)]'
            )}
          >
            {isChat ? (
              <div className="h-full w-full">
                <Outlet />
              </div>
            ) : (
              <div className="w-full max-w-[var(--size-content-max)] mx-auto min-w-0 flex flex-col">
                <Outlet />
              </div>
            )}
          </main>
        </div>
      </div>

      {/* Compact (<600px) Bottom Navigation Bar */}
      <BottomNav destinations={bottomDestinations} ariaLabel="Workspace bottom navigation" />

      {/* Global Crop Pre-booking Reservation Modal (loaded on demand) */}
      {isReservationModalOpen && selectedCropId ? (
        <Suspense fallback={null}>
          <CropReservationModal />
        </Suspense>
      ) : null}
    </div>
  );
};

export default DashboardLayout;
