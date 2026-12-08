import React from 'react';
import { NavLink } from 'react-router-dom';
import { AppIcon, type AppIconName } from '@/components/icons';
import { cn } from '@/lib/utils/cn';

export interface ShellNavDestination {
  to: string;
  label: string;
  icon: AppIconName;
  exact?: boolean;
  badgeCount?: number;
}

interface NavGroupProps {
  destinations: ShellNavDestination[];
  ariaLabel?: string;
  className?: string;
}

interface NavRailProps extends NavGroupProps {
  sticky?: boolean;
}

const renderNavIcon = (
  item: ShellNavDestination,
  isActive: boolean,
  pillWidthClass: string
) => (
  <span
    className={cn(
      pillWidthClass,
      'h-[var(--space-8)] rounded-[var(--radius-full)] grid place-items-center transition-standard',
      isActive && 'bg-secondary-container text-on-secondary-container'
    )}
  >
    <span className="relative inline-flex">
      <AppIcon name={item.icon} size="nav" active={isActive} />
      {item.badgeCount && item.badgeCount > 0 ? (
        <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-[var(--space-1)] rounded-[var(--radius-full)] bg-error text-on-error type-caption font-bold tabular-nums inline-flex items-center justify-center">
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
  <nav
    className={cn(
      'fixed inset-x-0 bottom-0 z-40 h-[calc(var(--size-navbar-h)+env(safe-area-inset-bottom))] px-[var(--space-2)] pb-[env(safe-area-inset-bottom)] flex items-stretch justify-around bg-surface-container border-t border-outline-variant min-[600px]:hidden',
      className
    )}
    aria-label={ariaLabel}
  >
    {destinations.map((item) => (
      <NavLink
        key={item.to}
        to={item.to}
        end={item.exact}
        className={({ isActive }) =>
          cn(
            'flex-1 min-w-0 flex flex-col items-center justify-center gap-[var(--space-1)] py-[var(--space-2)] px-[var(--space-1)] type-caption font-medium no-underline rounded-[var(--radius-xs)] transition-standard state focus-ring touch-target',
            isActive ? 'text-on-secondary-container' : 'text-on-surface-variant'
          )
        }
      >
        {({ isActive }) => (
          <>
            {renderNavIcon(item, isActive, 'w-[var(--space-16)]')}
            <span className="max-w-full overflow-hidden text-ellipsis whitespace-nowrap">
              {item.label}
            </span>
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
export const NavRail: React.FC<NavRailProps> = ({
  destinations,
  ariaLabel = 'Primary navigation',
  sticky = true,
  className,
}) => (
  <nav
    className={cn(
      'hidden min-[600px]:flex min-[840px]:hidden flex-col items-center gap-[var(--space-3)] w-[var(--size-rail-w)] py-[var(--space-3)] bg-background shrink-0 overflow-y-auto scrollbar-none',
      sticky ? 'sticky top-[var(--size-topbar-h)] h-[calc(100dvh-var(--size-topbar-h))]' : 'h-full',
      className
    )}
    aria-label={ariaLabel}
  >
    {destinations.map((item) => (
      <NavLink
        key={item.to}
        to={item.to}
        end={item.exact}
        className={({ isActive }) =>
          cn(
            'flex flex-col items-center justify-center gap-[var(--space-1)] w-[var(--size-rail-w)] p-[var(--space-1)] type-caption font-medium no-underline rounded-[var(--radius-xs)] transition-standard state focus-ring touch-target',
            isActive ? 'text-on-secondary-container' : 'text-on-surface-variant'
          )
        }
      >
        {({ isActive }) => (
          <>
            {renderNavIcon(item, isActive, 'w-14')}
            <span className="max-w-full overflow-hidden text-ellipsis whitespace-nowrap">
              {item.label}
            </span>
          </>
        )}
      </NavLink>
    ))}
  </nav>
);
