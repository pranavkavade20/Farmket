import React from 'react';
import { NavLink } from 'react-router-dom';
import { Icon, type IconName } from '@/components/ui/Icon';
import { cn } from '@/lib/utils/cn';
import './AppShellNav.css';

export interface ShellNavDestination {
  to: string;
  label: string;
  icon: IconName;
  exact?: boolean;
  badgeCount?: number;
}

interface NavGroupProps {
  destinations: ShellNavDestination[];
  ariaLabel?: string;
  className?: string;
}

const renderNavIcon = (item: ShellNavDestination, isActive: boolean) => (
  <span className="fk-nav-pill">
    <span className="relative inline-flex">
      <Icon name={item.icon} filled={isActive} />
      {item.badgeCount && item.badgeCount > 0 ? (
        <span className="fk-drawer-badge absolute -top-1 -right-1">
          {item.badgeCount > 9 ? '9+' : item.badgeCount}
        </span>
      ) : null}
    </span>
  </span>
);

/**
 * Compact (<600px) bottom navigation bar per Google Material 3 contract:
 * height 80px + safe area, surfaceContainer fill, 64x32 active pill, caption labels always visible.
 */
export const BottomNav: React.FC<NavGroupProps> = ({
  destinations,
  ariaLabel = 'Primary navigation',
  className,
}) => (
  <nav className={cn('fk-bottom-nav', className)} aria-label={ariaLabel}>
    {destinations.map((item) => (
      <NavLink
        key={item.to}
        to={item.to}
        end={item.exact}
        className="fk-nav-item state focus-ring touch-target"
      >
        {({ isActive }) => (
          <>
            {renderNavIcon(item, isActive)}
            <span className="fk-nav-label">{item.label}</span>
          </>
        )}
      </NavLink>
    ))}
  </nav>
);

/**
 * Medium (600-839px) navigation rail per Google Material 3 contract:
 * 80px wide, 56x32 active pill, caption label below.
 */
export const NavRail: React.FC<NavGroupProps> = ({
  destinations,
  ariaLabel = 'Primary navigation',
  className,
}) => (
  <nav className={cn('fk-nav-rail', className)} aria-label={ariaLabel}>
    {destinations.map((item) => (
      <NavLink
        key={item.to}
        to={item.to}
        end={item.exact}
        className="fk-nav-item state focus-ring touch-target"
      >
        {({ isActive }) => (
          <>
            {renderNavIcon(item, isActive)}
            <span className="fk-nav-label">{item.label}</span>
          </>
        )}
      </NavLink>
    ))}
  </nav>
);
