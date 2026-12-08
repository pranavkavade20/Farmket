import React, { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AppIcon,
  Badge,
  DataTable,
  type ColumnDef,
} from '@/components/ui';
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
  if (quantity === 0) {
    return (
      <Badge variant="danger" size="sm">
        Out of Stock
      </Badge>
    );
  }
  if (quantity <= 10) {
    return (
      <Badge variant="warning" size="sm">
        Low: {quantity}
      </Badge>
    );
  }
  return (
    <Badge variant="success" size="sm">
      {quantity} In Stock
    </Badge>
  );
}

export const AnalyticsTopProductsTable: React.FC<AnalyticsTopProductsTableProps> = ({
  products,
  isLoading,
}) => {
  const navigate = useNavigate();

  const rows = useMemo<ProductAnalyticsRow[]>(
    () => products.map((product, index) => ({ ...product, id: `${product.name}-${index}` })),
    [products]
  );

  const columns: ColumnDef<ProductAnalyticsRow>[] = [
    {
      key: 'name',
      header: 'Produce Item',
      render: (item) => (
        <span className="type-label text-on-surface block truncate max-w-[240px]">
          {item.name}
        </span>
      ),
    },
    {
      key: 'price',
      header: 'Unit Price',
      render: (item) => (
        <span className="type-label text-on-surface tabular-nums">
          {formatCurrencyINR(item.price, { maximumFractionDigits: 2 })}
        </span>
      ),
    },
    {
      key: 'stock',
      header: 'Available Stock',
      render: (item) => <StockLevelBadge quantity={item.stock_quantity} />,
    },
    {
      key: 'views',
      header: 'Buyer Views',
      render: (item) => (
        <span className="inline-flex items-center gap-1.5 type-caption font-medium text-on-surface-variant tabular-nums">
          <AppIcon name="eye" size="sm" />
          <span>{formatNumber(item.views, 0)}</span>
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Marketplace Status',
      align: 'right',
      render: (item) => (
        <Badge variant={item.is_available ? 'success' : 'default'} size="sm">
          {item.is_available ? 'Active in Market' : 'Hidden'}
        </Badge>
      ),
    },
  ];

  const renderMobileRow = (item: ProductAnalyticsRow) => (
    <div className="p-4 space-y-2.5">
      <div className="flex items-start justify-between gap-2">
        <p className="type-subtitle text-on-surface truncate">{item.name}</p>
        <Badge variant={item.is_available ? 'success' : 'default'} size="sm">
          {item.is_available ? 'Live' : 'Hidden'}
        </Badge>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <span className="type-label text-on-surface tabular-nums">
          {formatCurrencyINR(item.price, { maximumFractionDigits: 2 })}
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
            <h3 className="type-subtitle text-on-surface">Top-Performing Produce</h3>
            <p className="type-caption text-on-surface-variant mt-0.5">
              Direct inventory snapshot of your highest-demand farm items.
            </p>
          </div>
          <Link
            to="/dashboard/products"
            className="focus-ring rounded-[var(--radius-xs)] type-caption font-medium text-primary hover:underline inline-flex items-center gap-1"
          >
            <span>Manage Inventory</span>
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
        title: 'No produce cataloged yet',
        description: 'List your fresh harvest to start gathering views and buyer inquiries.',
        action: {
          label: 'Add First Produce',
          onClick: () => navigate('/dashboard/products/new'),
          variant: 'primary',
        },
      }}
    />
  );
};
