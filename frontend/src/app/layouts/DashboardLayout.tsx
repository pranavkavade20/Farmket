import { useMemo, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Navbar, Sidebar } from '@/components/common';
import {
  BottomNav,
  NavRail,
  type ShellNavDestination,
} from '@/components/common/AppShellNav';
import { useAuth } from '@/features/auth';
import { ReservationModal } from '@/features/crops/components/ReservationModal';
import { cn } from '@/lib/utils/cn';
import '@/components/common/AppShellNav.css';

const DashboardLayout = () => {
  const location = useLocation();
  const { user } = useAuth();
  const isChat = location.pathname.startsWith('/messages');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const primaryDestinations: ShellNavDestination[] = useMemo(() => {
    if (user?.user_type === 'farmer') {
      return [
        { to: '/dashboard', label: 'Overview', icon: 'dashboard', exact: true },
        { to: '/dashboard/products', label: 'Products', icon: 'inventory_2' },
        { to: '/farmer/crops', label: 'Crops', icon: 'eco' },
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
  }, [user?.user_type]);

  return (
    <div className="fk-dash-root">
      {/* Accessibility Skip Link */}
      <a href="#dashboard-main-content" className="fk-skip-link">
        Skip to main content
      </a>

      {/* Expanded (>=840px) Navigation Drawer & Mobile Modal Drawer */}
      <Sidebar
        isMobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      {/* Main Workspace Frame */}
      <div className="fk-dash-frame">
        {/* Workspace Top App Bar */}
        <Navbar
          isDashboard
          onToggleMobileSidebar={() => setMobileSidebarOpen((prev) => !prev)}
        />

        {/* Medium Rail + Scrollable Rounded Content Panel */}
        <div className="fk-dash-workspace">
          <NavRail destinations={primaryDestinations} ariaLabel="Workspace navigation rail" />

          <main
            id="dashboard-main-content"
            role="main"
            tabIndex={-1}
            className={cn(
              'fk-dash-scroll custom-scrollbar focus:outline-none',
              isChat && 'fk-dash-scroll--chat'
            )}
          >
            {isChat ? (
              <div className="h-full w-full">
                <Outlet />
              </div>
            ) : (
              <div className="fk-dash-panel-inner">
                <Outlet />
              </div>
            )}
          </main>
        </div>
      </div>

      {/* Compact (<600px) Bottom Navigation Bar */}
      <BottomNav destinations={primaryDestinations} ariaLabel="Workspace bottom navigation" />

      {/* Global Crop Pre-booking Reservation Modal */}
      <ReservationModal />
    </div>
  );
};

export default DashboardLayout;
