import React from 'react';
import { NavLink } from 'react-router-dom';
import { cn } from '@/lib/utils/cn';
import { AppIcon, type AppIconName } from '@/components/ui';

interface AdminAnalyticsNavProps {
  className?: string;
}

const navItems: Array<{
  to: string;
  label: string;
  icon: AppIconName;
  exact?: boolean;
}> = [
  {
    to: '/dashboard/admin/executive',
    label: 'Overview',
    icon: 'dashboard',
    exact: true,
  },
  {
    to: '/dashboard/admin/users',
    label: 'Users & Demographics',
    icon: 'users',
  },
  {
    to: '/dashboard/admin/marketplace',
    label: 'Marketplace & Orders',
    icon: 'bag',
  },
  {
    to: '/dashboard/admin/crops',
    label: 'Crop Intelligence',
    icon: 'leaf',
  },
  {
    to: '/dashboard/admin/revenue',
    label: 'Revenue & Finance',
    icon: 'trending-up',
  },
  {
    to: '/dashboard/admin/orders',
    label: 'Orders & Refunds',
    icon: 'cart',
  },
  {
    to: '/dashboard/admin/governance',
    label: 'Governance',
    icon: 'shield-check',
  },
  {
    to: '/dashboard/admin/moderation',
    label: 'Moderation',
    icon: 'layers',
  },
];

/**
 * Compact horizontal module switcher for `<840px` viewports where the persistent
 * desktop Sidebar is collapsed, avoiding multi-nav duplication on large screens.
 */
export const AdminAnalyticsNav: React.FC<AdminAnalyticsNavProps> = ({ className = '' }) => {
  return (
    <nav
      aria-label="Admin analytics modules"
      className={cn(
        'min-[840px]:hidden flex items-center gap-1 overflow-x-auto p-1 rounded-[var(--radius-chip)] bg-surface-container border border-outline-variant scrollbar-none',
        className
      )}
    >
      {navItems.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.exact}
          className={({ isActive }) =>
            cn(
              'state focus-ring touch-target relative inline-flex items-center gap-2 min-h-[var(--size-chip-h)] px-3.5 rounded-[var(--radius-sm)] type-caption font-medium whitespace-nowrap transition-colors duration-[var(--motion-fast)] shrink-0 border',
              isActive
                ? 'bg-primary-container text-on-primary-container border-primary/20'
                : 'border-transparent text-on-surface-variant hover:text-on-surface hover:bg-state-hover'
            )
          }
        >
          {({ isActive }) => (
            <>
              <AppIcon name={item.icon} active={isActive} size="sm" className="shrink-0" />
              <span>{item.label}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
};

export default AdminAnalyticsNav;
