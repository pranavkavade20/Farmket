import { Outlet } from 'react-router-dom';
import { Navbar, Footer } from '@/components/common';
import {
  BottomNav,
  NavRail,
  type ShellNavDestination,
} from '@/components/common/AppShellNav';
import '@/components/common/AppShellNav.css';

const PUBLIC_DESTINATIONS: ShellNavDestination[] = [
  { to: '/', label: 'Home', icon: 'home', exact: true },
  { to: '/marketplace', label: 'Marketplace', icon: 'storefront' },
  { to: '/feed', label: 'Social', icon: 'newspaper' },
  { to: '/about', label: 'About', icon: 'info' },
];

const MainLayout = () => {
  return (
    <div className="fk-shell-main-root">
      {/* Accessibility Skip Link */}
      <a href="#main-content" className="fk-skip-link">
        Skip to main content
      </a>

      <Navbar />

      <div className="fk-shell-main-body">
        {/* Medium (600-839px) Navigation Rail */}
        <NavRail destinations={PUBLIC_DESTINATIONS} ariaLabel="Primary navigation rail" />

        <div className="fk-shell-main-content">
          <main id="main-content" role="main" tabIndex={-1} className="flex-1 flex flex-col focus:outline-none">
            <Outlet />
          </main>

          <Footer />
        </div>
      </div>

      {/* Compact (<600px) Bottom Navigation Bar */}
      <BottomNav destinations={PUBLIC_DESTINATIONS} ariaLabel="Primary bottom navigation" />
    </div>
  );
};

export default MainLayout;
