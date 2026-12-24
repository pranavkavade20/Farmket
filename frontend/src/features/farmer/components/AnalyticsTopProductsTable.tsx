import React, { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AppIcon,
  Badge,
  DataTable,
  type ColumnDef,
} from '@/components/ui';
import { useI18n } from '@/i18n/I18nContext';
import { formatCurrencyINR, formatNumber } from '@/lib/utils';
import type { TopProduct } from '../services/analyticsService';

interface ProductAnalyticsRow extends TopProduct {
  id: string;
}

export interface AnalyticsTopProductsTableProps {
  products: TopProduct[];
  isLoading: boolean;
}

function StockLevelBadge({ quantity }: { quantity: number }) {
  const { t } = useI18n();
  if (quantity === 0) {
    return (
      <Badge variant="danger" size="sm">
        {t('common.outOfStock')}
      </Badge>
    );
  }
  if (quantity <= 10) {
    return (
      <Badge variant="warning" size="sm">
        {t('farmerAnalytics.lowStockQty', { qty: quantity })}
      </Badge>
    );
  }
  return (
    <Badge variant="success" size="sm">
      {t('farmerAnalytics.inStockQty', { qty: quantity })}
    </Badge>
  );
}

export const AnalyticsTopProductsTable: React.FC<AnalyticsTopProductsTableProps> = ({
  products,
  isLoading,
}) => {
  const { t, locale } = useI18n();
  const navigate = useNavigate();

  const rows = useMemo<ProductAnalyticsRow[]>(
    () => products.map((product, index) => ({ ...product, id: `${product.name}-${index}` })),
    [products]
  );

  const columns: ColumnDef<ProductAnalyticsRow>[] = [
    {
      key: 'name',
      header: t('farmerAnalytics.colProduceItem'),
      render: (item) => (
        <span className="type-label text-on-surface block truncate max-w-[240px]">
          {item.name}
        </span>
      ),
    },
    {
      key: 'price',
      header: t('farmerAnalytics.colUnitPrice'),
      render: (item) => (
        <span className="type-label text-on-surface tabular-nums">
          {formatCurrencyINR(item.price, { maximumFractionDigits: 2, locale })}
        </span>
      ),
    },
    {
      key: 'stock',
      header: t('farmerAnalytics.colAvailableStock'),
      render: (item) => <StockLevelBadge quantity={item.stock_quantity} />,
    },
    {
      key: 'views',
      header: t('farmerAnalytics.colBuyerViews'),
      render: (item) => (
        <span className="inline-flex items-center gap-1.5 type-caption font-medium text-on-surface-variant tabular-nums">
          <AppIcon name="eye" size="sm" />
          <span>{formatNumber(item.views, 0)}</span>
        </span>
      ),
    },
    {
      key: 'status',
      header: t('farmerAnalytics.colMarketStatus'),
      align: 'right',
      render: (item) => (
        <Badge variant={item.is_available ? 'success' : 'default'} size="sm">
          {item.is_available ? t('farmerAnalytics.activeInMarket') : t('inventory.filterHidden')}
        </Badge>
      ),
    },
  ];

  const renderMobileRow = (item: ProductAnalyticsRow) => (
    <div className="p-4 space-y-2.5">
      <div className="flex items-start justify-between gap-2">
        <p className="type-subtitle text-on-surface truncate">{item.name}</p>
        <Badge variant={item.is_available ? 'success' : 'default'} size="sm">
          {item.is_available ? t('inventory.kpiLive') : t('inventory.filterHidden')}
        </Badge>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <span className="type-label text-on-surface tabular-nums">
          {formatCurrencyINR(item.price, { maximumFractionDigits: 2, locale })}
        </span>
        <div className="flex items-center gap-2">
          <StockLevelBadge quantity={item.stock_quantity} />
          <span className="inline-flex items-center gap-1 type-caption text-on-surface-variant tabular-nums">
            <AppIcon name="eye" size="xs" />
            {formatNumber(item.views, 0)}
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <DataTable
      toolbar={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="type-subtitle text-on-surface">{t('farmerAnalytics.topProductsTitle')}</h3>
            <p className="type-caption text-on-surface-variant mt-0.5">
              {t('farmerAnalytics.topProductsSub')}
            </p>
          </div>
          <Link
            to="/dashboard/products"
            className="focus-ring rounded-[var(--radius-xs)] type-caption font-medium text-primary hover:underline inline-flex items-center gap-1"
          >
            <span>{t('farmerAnalytics.manageInventoryLink')}</span>
            <AppIcon name="arrow-up-right" size="sm" />
          </Link>
        </div>
      }
      columns={columns}
      data={rows}
      isLoading={isLoading}
      skeletonRows={4}
      renderMobileRow={renderMobileRow}
      emptyState={{
        icon: <AppIcon name="package" size="xl" className="text-on-surface-variant" />,
        title: t('farmerAnalytics.noProductsTitle'),
        description: t('farmerAnalytics.noProductsDesc'),
        action: {
          label: t('farmerAnalytics.addFirstProduceBtn'),
          onClick: () => navigate('/dashboard/products/new'),
          variant: 'primary',
        },
      }}
    />
  );
};
