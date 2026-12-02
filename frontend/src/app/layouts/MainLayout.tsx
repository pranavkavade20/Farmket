import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Navbar, Footer } from '@/components/common';
import {
  BottomNav,
  NavRail,
  type ShellNavDestination,
} from '@/components/common/AppShellNav';

const PUBLIC_DESTINATIONS: ShellNavDestination[] = [
  { to: '/', label: 'Home', icon: 'home', exact: true },
  { to: '/marketplace', label: 'Marketplace', icon: 'storefront' },
  { to: '/feed', label: 'Social', icon: 'newspaper' },
  { to: '/about', label: 'About', icon: 'info' },
];

const MainLayout = () => {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (!hash) {
      window.scrollTo({ top: 0, behavior: 'auto' });
      return;
    }

    const targetId = hash.slice(1);
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let attempts = 0;
    let timerId: number | undefined;

    const tryScrollToAnchor = () => {
      const element = document.getElementById(targetId);
      if (element) {
        const top = Math.max(0, element.getBoundingClientRect().top + window.scrollY - 72);
        window.scrollTo({
          top,
          behavior: reducedMotion ? 'auto' : 'smooth',
        });
        return;
      }
      if (attempts < 10) {
        attempts += 1;
        timerId = window.setTimeout(tryScrollToAnchor, 50);
      }
    };

    tryScrollToAnchor();
    return () => {
      if (timerId !== undefined) window.clearTimeout(timerId);
    };
  }, [pathname, hash]);

  return (
    <div className="flex flex-col min-h-[100dvh] w-full bg-background text-on-surface">
      {/* Accessibility Skip Link */}
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <Navbar />

      <div className="flex-1 min-[600px]:grid min-[600px]:grid-cols-[var(--size-rail-w)_minmax(0,1fr)] min-[840px]:block">
        {/* Medium (600-839px) Navigation Rail */}
        <NavRail destinations={PUBLIC_DESTINATIONS} ariaLabel="Primary navigation rail" />

        <div className="flex-1 min-w-0 flex flex-col pb-[calc(var(--size-navbar-h)+env(safe-area-inset-bottom))] min-[600px]:pb-0">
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
