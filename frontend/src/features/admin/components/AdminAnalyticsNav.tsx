import React from 'react';
import { NavLink } from 'react-router-dom';
import { cn } from '@/lib/utils/cn';
import { AppIcon, type AppIconName } from '@/components/ui';
import { useI18n } from '@/i18n/I18nContext';

interface AdminAnalyticsNavProps {
  className?: string;
}

const navItems: Array<{
  to: string;
  labelKey: string;
  icon: AppIconName;
  exact?: boolean;
}> = [
  {
    to: '/dashboard/admin/executive',
    labelKey: 'adminNav.overviewShort',
    icon: 'dashboard',
    exact: true,
  },
  {
    to: '/dashboard/admin/users',
    labelKey: 'adminNav.usersDemographics',
    icon: 'users',
  },
  {
    to: '/dashboard/admin/marketplace',
    labelKey: 'adminNav.marketplaceOrders',
    icon: 'bag',
  },
  {
    to: '/dashboard/admin/crops',
    labelKey: 'adminNav.cropIntelligence',
    icon: 'leaf',
  },
  {
    to: '/dashboard/admin/revenue',
    labelKey: 'adminNav.revenueFinance',
    icon: 'trending-up',
  },
  {
    to: '/dashboard/admin/payouts',
    labelKey: 'adminNav.payoutsShort',
    icon: 'rupee',
  },
  {
    to: '/dashboard/admin/orders',
    labelKey: 'adminNav.ordersRefunds',
    icon: 'cart',
  },
  {
    to: '/dashboard/admin/delivery-slots',
    labelKey: 'adminNav.deliverySlotsShort',
    icon: 'calendar',
  },
  {
    to: '/dashboard/admin/governance',
    labelKey: 'adminNav.governance',
    icon: 'shield-check',
  },
  {
    to: '/dashboard/admin/moderation',
    labelKey: 'adminNav.moderation',
    icon: 'layers',
  },
];

/**
 * Compact horizontal module switcher for `<840px` viewports where the persistent
 * desktop Sidebar is collapsed, avoiding multi-nav duplication on large screens.
 */
export const AdminAnalyticsNav: React.FC<AdminAnalyticsNavProps> = ({ className = '' }) => {
  const { t } = useI18n();
  return (
    <nav
      aria-label={t('adminNav.modulesAria')}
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
              <span>{t(item.labelKey)}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
};

export default AdminAnalyticsNav;
