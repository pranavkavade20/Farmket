import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { useAppDispatch } from '@/app/hooks';
import { useAuth } from '@/features/auth';
import { StageUpdateModal } from '@/features/crops/components/StageUpdateModal';
import { openStageUpdateModal } from '@/features/crops/cropsSlice';
import { useSEO } from '@/hooks';
import { useI18n } from '@/i18n/I18nContext';
import type { Category, Product, ProductFilters } from '@/types';
import {
  AppIcon,
  Button,
  Card,
  Chip,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  IconButton,
  Input,
  PageHeader,
  Select,
  Skeleton,
  WorkspacePage,
  type PaginationConfig,
} from '@/components/ui';
import { cn, extractApiErrorMessage, formatCurrencyINR } from '@/lib/utils';
import { InventoryHistoryModal } from '../components/InventoryHistoryModal';
import { ProductInventoryCard } from '../components/ProductInventoryCard';
import { ProductTable } from '../components/ProductTable';
import { QuickEditProductModal } from '../components/QuickEditProductModal';
import { QuickRestockModal } from '../components/QuickRestockModal';
import { productService } from '../services/productService';
import {
  computeInventoryKpis,
  countInventoryByStatus,
  derivePaginationMeta,
  filterInventoryProducts,
  getProductSortOptions,
  type InventoryFilterStatus,
  type InventorySortOption,
} from '../utils/inventoryHelpers';

interface InventoryFetchState {
  settledKey: string;
  products: Product[];
  totalCount: number;
  hasNext: boolean;
  hasPrevious: boolean;
  error: string | null;
}

const FILTER_CHIP_KEYS: ReadonlyArray<{
  value: InventoryFilterStatus;
  labelKey: string;
}> = [
  { value: 'all', labelKey: 'inventory.filterAll' },
  { value: 'active', labelKey: 'inventory.filterActive' },
  { value: 'inactive', labelKey: 'inventory.filterHidden' },
  { value: 'low_stock', labelKey: 'inventory.filterLowStock' },
  { value: 'out_of_stock', labelKey: 'inventory.filterOutOfStock' },
  { value: 'prebookable', labelKey: 'inventory.filterPrebookable' },
  { value: 'organic', labelKey: 'inventory.filterOrganic' },
];

const MyProducts: React.FC = () => {
  const { t, locale } = useI18n();
  useSEO({
    title: t('inventory.seoTitle', 'My Produce Inventory'),
    description: t(
      'inventory.seoDesc',
      'Manage your farm catalog, live stock levels, harvest schedules, and pricing.'
    ),
  });

  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { user, loading: authLoading } = useAuth();
  const isAuthenticated = Boolean(user);
  const [searchParams, setSearchParams] = useSearchParams();

  const searchQuery = searchParams.get('search') ?? '';
  const [debouncedSearch, setDebouncedSearch] = useState(searchQuery);

  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [sortOrder, setSortOrder] = useState<InventorySortOption>('-created_at');
  const [filterStatus, setFilterStatus] = useState<InventoryFilterStatus>('all');
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [reloadTick, setReloadTick] = useState<number>(0);

  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [quickEditProduct, setQuickEditProduct] = useState<Product | null>(null);
  const [restockProduct, setRestockProduct] = useState<Product | null>(null);
  const [historyProduct, setHistoryProduct] = useState<Product | null>(null);
  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  const [fetchState, setFetchState] = useState<InventoryFetchState>({
    settledKey: '',
    products: [],
    totalCount: 0,
    hasNext: false,
    hasPrevious: false,
    error: null,
  });

  // Redirect non-farmer accounts
  useEffect(() => {
    if (!authLoading && (!isAuthenticated || user?.user_type !== 'farmer')) {
      navigate('/dashboard', { replace: true });
    }
  }, [authLoading, isAuthenticated, user, navigate]);

  // Debounce typed search queries while allowing instant clear
  useEffect(() => {
    const timerId = window.setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 280);
    return () => window.clearTimeout(timerId);
  }, [searchQuery]);

  // Load categories once
  useEffect(() => {
    let active = true;
    productService
      .getCategories()
      .then((res) => {
        if (active) setCategories(res);
      })
      .catch(() => {
        // Non-critical: category filter remains usable with All Categories
      });
    return () => {
      active = false;
    };
  }, []);

  const effectiveSearch = searchQuery === '' ? '' : debouncedSearch.trim();
  const farmerId = user?.user_type === 'farmer' ? user.id : null;
  const requestKey = farmerId
    ? `${farmerId}|${currentPage}|${effectiveSearch}|${selectedCategory}|${sortOrder}|${reloadTick}`
    : 'unauthenticated';

  const isLoading = Boolean(farmerId) && fetchState.settledKey !== requestKey;

  useEffect(() => {
    if (!farmerId) return;

    let cancelled = false;
    const params: ProductFilters = {
      ordering: sortOrder,
      farmer: farmerId,
      page: currentPage,
    };
    if (effectiveSearch) params.search = effectiveSearch;
    if (selectedCategory) params.category__slug = selectedCategory;

    productService
      .getProducts(params)
      .then((res) => {
        if (cancelled) return;
        setFetchState({
          settledKey: requestKey,
          products: res.results,
          totalCount: res.count,
          hasNext: Boolean(res.next),
          hasPrevious: Boolean(res.previous),
          error: null,
        });
      })
      .catch((error) => {
        if (cancelled) return;
        setFetchState((prev) => ({
          settledKey: requestKey,
          products: prev.products,
          totalCount: prev.totalCount,
          hasNext: prev.hasNext,
          hasPrevious: prev.hasPrevious,
          error: extractApiErrorMessage(
            error,
            t('inventory.loadErrorFallback', 'Failed to load produce listings.')
          ),
        }));
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [farmerId, requestKey, sortOrder, currentPage, effectiveSearch, selectedCategory]);

  const kpis = useMemo(
    () => computeInventoryKpis(fetchState.products, fetchState.totalCount),
    [fetchState.products, fetchState.totalCount]
  );

  const statusCounts = useMemo(
    () => countInventoryByStatus(fetchState.products, fetchState.totalCount),
    [fetchState.products, fetchState.totalCount]
  );

  const filteredProducts = useMemo(
    () => filterInventoryProducts(fetchState.products, filterStatus),
    [fetchState.products, filterStatus]
  );

  const paginationMeta = useMemo(
    () =>
      derivePaginationMeta({
        count: fetchState.totalCount,
        resultsLength: fetchState.products.length,
        currentPage,
        hasNext: fetchState.hasNext,
        hasPrevious: fetchState.hasPrevious,
      }),
    [
      fetchState.totalCount,
      fetchState.products.length,
      currentPage,
      fetchState.hasNext,
      fetchState.hasPrevious,
    ]
  );

  const hasActiveFilters = Boolean(
    searchQuery || selectedCategory || filterStatus !== 'all' || sortOrder !== '-created_at'
  );

  const handleSearchChange = (value: string) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value) {
          next.set('search', value);
        } else {
          next.delete('search');
        }
        return next;
      },
      { replace: true }
    );
    setCurrentPage(1);
  };

  const handleClearFilters = () => {
    setSelectedCategory('');
    setSortOrder('-created_at');
    setFilterStatus('all');
    handleSearchChange('');
  };

  const handleToggleAvailability = async (product: Product) => {
    setUpdatingId(product.id);
    try {
      const updated = await productService.updateProduct(product.slug, {
        is_available: !product.is_available,
      });
      setFetchState((prev) => ({
        ...prev,
        products: prev.products.map((item) => (item.id === updated.id ? updated : item)),
      }));
      toast.success(
        updated.is_available
          ? t('inventory.toastNowLive', { name: updated.name })
          : t('inventory.toastHidden', { name: updated.name })
      );
    } catch (error) {
      toast.error(
        extractApiErrorMessage(
          error,
          t('inventory.toastAvailError', 'Failed to update product availability.')
        )
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const handleProductUpdated = (updated: Product) => {
    setFetchState((prev) => ({
      ...prev,
      products: prev.products.map((item) => (item.id === updated.id ? updated : item)),
    }));
  };

  const handleDuplicateProduct = async (product: Product) => {
    setUpdatingId(product.id);
    try {
      const duplicated = await productService.duplicateProduct(product.slug);
      setFetchState((prev) => ({
        ...prev,
        products: [duplicated, ...prev.products],
        totalCount: prev.totalCount + 1,
      }));
      toast.success(t('inventory.toastDuplicated', { name: duplicated.name }));
    } catch (error) {
      toast.error(
        extractApiErrorMessage(
          error,
          t('inventory.toastDuplicateError', 'Failed to duplicate listing.')
        )
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingProduct) return;
    setIsDeleting(true);
    try {
      await productService.deleteProduct(deletingProduct.slug);
      setFetchState((prev) => ({
        ...prev,
        products: prev.products.filter((item) => item.id !== deletingProduct.id),
        totalCount: Math.max(0, prev.totalCount - 1),
      }));
      toast.success(t('inventory.toastDeleted', { name: deletingProduct.name }));
      setDeletingProduct(null);
    } catch (error) {
      toast.error(
        extractApiErrorMessage(
          error,
          t('inventory.toastDeleteError', 'Failed to delete produce listing.')
        )
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const handleOpenStageUpdate = (cropGrowthId: number) => {
    dispatch(openStageUpdateModal(cropGrowthId));
  };

  if (authLoading || (!farmerId && !isAuthenticated)) {
    return (
      <WorkspacePage gap="sm">
        <Skeleton className="h-12 w-72" />
        <div className="grid grid-cols-2 min-[840px]:grid-cols-4 gap-[var(--space-3)]">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-24 w-full" />
          ))}
        </div>
        <Skeleton className="h-80 w-full" />
      </WorkspacePage>
    );
  }

  if (user?.user_type !== 'farmer') {
    return null;
  }

  const categoryOptions = [
    { label: t('inventory.allCategories', 'All Categories'), value: '' },
    ...categories.map((cat) => ({ label: cat.name, value: cat.slug })),
  ];

  const tablePagination: PaginationConfig | undefined =
    paginationMeta.totalPages > 1
      ? {
          currentPage: paginationMeta.currentPage,
          totalPages: paginationMeta.totalPages,
          totalCount: paginationMeta.totalCount,
          pageSize: paginationMeta.pageSize,
          onPageChange: setCurrentPage,
        }
      : undefined;

  const emptyStateConfig = {
    title: hasActiveFilters
      ? t('inventory.emptyFilteredTitle', 'No matching produce listings')
      : t('inventory.emptyTitle', 'No produce listings yet'),
    description: hasActiveFilters
      ? t(
          'inventory.emptyFilteredDesc',
          'Try clearing your search, category, or status filter to view more items.'
        )
      : t(
          'inventory.emptyDesc',
          'Add your first harvest or produce item to start selling directly to buyers.'
        ),
    action: hasActiveFilters ? (
      <Button type="button" variant="outline" onClick={handleClearFilters}>
        {t('inventory.resetFilters', 'Reset Filters')}
      </Button>
    ) : (
      <Button
        type="button"
        variant="primary"
        onClick={() => navigate('/dashboard/products/new')}
        leftIcon={<AppIcon name="plus" size="sm" />}
      >
        {t('inventory.addFirstProduct', 'Add First Product')}
      </Button>
    ),
  };

  return (
    <WorkspacePage>
      {/* Header */}
        <PageHeader
          title={t('inventory.title', 'Produce Inventory')}
          description={t(
            'inventory.subtitle',
            'Monitor live stock levels, adjust pricing, and link active crop growth timelines.'
          )}
          actions={
            <div className="flex flex-wrap items-center gap-[var(--space-2)] min-[600px]:gap-[var(--space-3)] w-full min-[600px]:w-auto">
              <Link
                to="/farmer/crops"
                className="relative inline-flex min-h-[var(--size-control-h)] flex-1 min-[600px]:flex-none items-center justify-center gap-[var(--space-2)] rounded-[var(--radius-button)] border border-outline-variant bg-surface px-[var(--space-5)] py-[var(--space-2)] type-label text-on-surface hover:bg-surface-container transition-standard select-none whitespace-nowrap state focus-ring touch-target"
              >
                <AppIcon name="leaf" size="sm" className="text-primary" />
                <span>{t('inventory.cropUpdatesBtn', 'Crop Updates')}</span>
              </Link>
              <Button
                type="button"
                variant="primary"
                className="flex-1 min-[600px]:flex-none"
                onClick={() => navigate('/dashboard/products/new')}
                leftIcon={<AppIcon name="plus" size="sm" />}
              >
                {t('inventory.addProduceBtn', 'Add Produce')}
              </Button>
            </div>
          }
        />

        {/* KPI Cards */}
        <div className="grid grid-cols-2 min-[840px]:grid-cols-4 gap-[var(--space-3)]">
          <button
            type="button"
            onClick={() => {
              setFilterStatus('all');
              setCurrentPage(1);
            }}
            className={cn(
              'text-left rounded-[var(--radius-card)] border p-[var(--space-4)] transition-standard bg-surface-container-lowest',
              filterStatus === 'all'
                ? 'border-primary ring-2 ring-primary/20'
                : 'border-outline-variant hover:border-outline'
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="type-overline text-on-surface-variant">
                {t('inventory.kpiTotal', 'Total Listings')}
              </span>
              <AppIcon name="package" size="sm" className="text-primary" />
            </div>
            <p className="mt-2 type-kpi text-on-surface tabular-nums">{kpis.total}</p>
            <p className="mt-1 type-caption text-on-surface-variant tabular-nums">
              {t('inventory.kpiOrganicOnPage', { count: kpis.organic })}
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setFilterStatus('active');
              setCurrentPage(1);
            }}
            className={cn(
              'text-left rounded-[var(--radius-card)] border p-[var(--space-4)] transition-standard bg-surface-container-lowest',
              filterStatus === 'active'
                ? 'border-primary ring-2 ring-primary/20'
                : 'border-outline-variant hover:border-outline'
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="type-overline text-on-surface-variant">
                {t('inventory.kpiActiveInStock', 'Active & In Stock')}
              </span>
              <AppIcon name="check-circle" size="sm" className="text-success" />
            </div>
            <p className="mt-2 type-kpi text-on-surface tabular-nums">{kpis.active}</p>
            <p className="mt-1 type-caption text-on-surface-variant tabular-nums">
              {t('inventory.kpiPrebookableCount', { count: kpis.prebookable })}
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setFilterStatus('low_stock');
              setCurrentPage(1);
            }}
            className={cn(
              'text-left rounded-[var(--radius-card)] border p-[var(--space-4)] transition-standard bg-surface-container-lowest',
              filterStatus === 'low_stock'
                ? 'border-warning ring-2 ring-warning/25'
                : 'border-outline-variant hover:border-outline'
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="type-overline text-on-surface-variant">
                {t('inventory.filterLowStock', 'Low Stock')}
              </span>
              <AppIcon
                name="warning"
                size="sm"
                className={kpis.lowStock > 0 ? 'text-warning' : 'text-on-surface-variant'}
              />
            </div>
            <p
              className={cn(
                'mt-2 type-kpi tabular-nums',
                kpis.lowStock > 0 ? 'text-warning' : 'text-on-surface'
              )}
            >
              {kpis.lowStock}
            </p>
            <p className="mt-1 type-caption text-on-surface-variant">
              {t('inventory.kpiLowStockHint', '10 or fewer units left')}
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setFilterStatus('out_of_stock');
              setCurrentPage(1);
            }}
            className={cn(
              'text-left rounded-[var(--radius-card)] border p-[var(--space-4)] transition-standard bg-surface-container-lowest',
              filterStatus === 'out_of_stock'
                ? 'border-error ring-2 ring-error/25'
                : 'border-outline-variant hover:border-outline'
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="type-overline text-on-surface-variant">
                {t('inventory.filterOutOfStock', 'Out of Stock')}
              </span>
              <AppIcon
                name="alert-circle"
                size="sm"
                className={kpis.outOfStock > 0 ? 'text-error' : 'text-on-surface-variant'}
              />
            </div>
            <p
              className={cn(
                'mt-2 type-kpi tabular-nums',
                kpis.outOfStock > 0 ? 'text-error' : 'text-on-surface'
              )}
            >
              {kpis.outOfStock}
            </p>
            <p className="mt-1 type-caption text-on-surface-variant tabular-nums">
              {t('inventory.kpiPageStockValue', {
                value: formatCurrencyINR(kpis.inventoryValue, { locale }),
              })}
            </p>
          </button>
        </div>

        {/* Search, Filter & View Toolbar */}
        <Card variant="outline" className="p-[var(--space-4)] space-y-[var(--space-4)] bg-surface-container-lowest">
          <div className="grid grid-cols-1 gap-[var(--space-3)] min-[840px]:grid-cols-12 items-end">
            <div className="min-[840px]:col-span-5">
              <Input
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder={t(
                  'inventory.searchPlaceholder',
                  'Search produce by name or description...'
                )}
                aria-label={t('inventory.searchAria', 'Search produce inventory')}
                leftElement={<AppIcon name="search" size="sm" />}
                rightElement={
                  searchQuery ? (
                    <IconButton
                      icon="close"
                      size="sm"
                      label={t('inventory.clearSearchAria', 'Clear search query')}
                      variant="standard"
                      onClick={() => handleSearchChange('')}
                    />
                  ) : undefined
                }
              />
            </div>

            <div className="min-[840px]:col-span-3">
              <Select
                aria-label={t('inventory.categoryAria', 'Filter by produce category')}
                value={selectedCategory}
                onChange={(e) => {
                  setSelectedCategory(e.target.value);
                  setCurrentPage(1);
                }}
                options={categoryOptions}
              />
            </div>

            <div className="min-[840px]:col-span-2">
              <Select
                aria-label={t('inventory.sortAria', 'Sort inventory')}
                value={sortOrder}
                onChange={(e) => {
                  setSortOrder(e.target.value as InventorySortOption);
                  setCurrentPage(1);
                }}
                options={getProductSortOptions(t).map((opt) => ({
                  label: opt.label,
                  value: opt.value,
                }))}
              />
            </div>

            <div className="min-[840px]:col-span-2 flex justify-end">
              <div
                role="group"
                aria-label={t('inventory.viewLayoutAria', 'Inventory view layout')}
                className="inline-flex h-[var(--size-field-h)] items-center rounded-[var(--radius-input)] border border-outline-variant bg-surface-container-low p-1"
              >
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  aria-pressed={viewMode === 'table'}
                  className={cn(
                    'inline-flex h-full items-center gap-1.5 rounded-[var(--radius-sm)] px-3 type-label-small transition-standard',
                    viewMode === 'table'
                      ? 'bg-surface-container-lowest text-primary shadow-[var(--shadow-sm)]'
                      : 'text-on-surface-variant hover:text-on-surface'
                  )}
                >
                  <AppIcon name="list" size="sm" />
                  <span>{t('inventory.viewTable', 'Table')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  aria-pressed={viewMode === 'grid'}
                  className={cn(
                    'inline-flex h-full items-center gap-1.5 rounded-[var(--radius-sm)] px-3 type-label-small transition-standard',
                    viewMode === 'grid'
                      ? 'bg-surface-container-lowest text-primary shadow-[var(--shadow-sm)]'
                      : 'text-on-surface-variant hover:text-on-surface'
                  )}
                >
                  <AppIcon name="grid" size="sm" />
                  <span>{t('inventory.viewCards', 'Cards')}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Status Filter Chips */}
          <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)] border-t border-outline-variant pt-[var(--space-3)]">
            <div className="flex flex-wrap items-center gap-[var(--space-2)]">
              {FILTER_CHIP_KEYS.map((chip) => {
                const count = statusCounts[chip.value];
                return (
                  <Chip
                    key={chip.value}
                    selected={filterStatus === chip.value}
                    onClick={() => setFilterStatus(chip.value)}
                  >
                    <span>{t(chip.labelKey)}</span>
                    <span className="ml-1 opacity-75 tabular-nums">({count})</span>
                  </Chip>
                );
              })}
            </div>

            {hasActiveFilters && (
              <Button type="button" variant="ghost" size="sm" onClick={handleClearFilters}>
                {t('common.clearAll', 'Clear all')}
              </Button>
            )}
          </div>
        </Card>

        {/* Main Content: Error / Table / Grid */}
        {!isLoading && fetchState.error ? (
          <ErrorState
            title={t('inventory.loadErrorTitle', 'Could not load produce listings')}
            description={fetchState.error}
            onRetry={() => setReloadTick((tick) => tick + 1)}
            retrying={isLoading}
          />
        ) : viewMode === 'table' ? (
          <ProductTable
            products={filteredProducts}
            isLoading={isLoading}
            updatingId={updatingId}
            onEdit={setQuickEditProduct}
            onDelete={setDeletingProduct}
            onToggleAvailability={handleToggleAvailability}
            onOpenStageUpdate={handleOpenStageUpdate}
            onQuickRestock={setRestockProduct}
            onDuplicate={handleDuplicateProduct}
            onViewHistory={setHistoryProduct}
            pagination={tablePagination}
            emptyState={emptyStateConfig}
          />
        ) : isLoading ? (
          <div className="grid grid-cols-1 gap-[var(--space-4)] sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <Skeleton key={index} className="h-96 w-full" />
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <Card variant="outline" className="p-[var(--space-6)] bg-surface-container-lowest">
            <EmptyState
              icon={<AppIcon name="package" size="xl" />}
              title={emptyStateConfig.title}
              description={emptyStateConfig.description}
              action={emptyStateConfig.action}
            />
          </Card>
        ) : (
          <div className="space-y-[var(--space-5)]">
            <div className="grid grid-cols-1 gap-[var(--space-4)] sm:grid-cols-2 lg:grid-cols-3">
              {filteredProducts.map((product) => (
                <ProductInventoryCard
                  key={product.id}
                  product={product}
                  onEdit={setQuickEditProduct}
                  onDelete={setDeletingProduct}
                  onToggleAvailability={handleToggleAvailability}
                  onOpenStageUpdate={handleOpenStageUpdate}
                  onQuickRestock={setRestockProduct}
                  onDuplicate={handleDuplicateProduct}
                  onViewHistory={setHistoryProduct}
                  isUpdating={updatingId === product.id}
                />
              ))}
            </div>

            {paginationMeta.totalPages > 1 && (
              <div className="flex flex-col min-[600px]:flex-row items-center justify-between gap-[var(--space-3)] rounded-[var(--radius-card)] border border-outline-variant bg-surface-container px-[var(--space-4)] py-[var(--space-3)] type-body text-on-surface-variant">
                <span className="tabular-nums">
                  {t('table.showingRange', {
                    start: paginationMeta.rangeStart,
                    end: paginationMeta.rangeEnd,
                    total: paginationMeta.totalCount,
                  })}
                </span>

                <div className="flex items-center gap-[var(--space-2)]">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={paginationMeta.currentPage <= 1 || isLoading}
                    onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                    leftIcon={<AppIcon name="chevron-left" size="sm" />}
                  >
                    {t('common.previous', 'Previous')}
                  </Button>
                  <span className="px-[var(--space-2)] type-label text-on-surface tabular-nums">
                    {paginationMeta.currentPage} / {paginationMeta.totalPages}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={paginationMeta.currentPage >= paginationMeta.totalPages || isLoading}
                    onClick={() =>
                      setCurrentPage((page) => Math.min(paginationMeta.totalPages, page + 1))
                    }
                    rightIcon={<AppIcon name="chevron-right" size="sm" />}
                  >
                    {t('common.next', 'Next')}
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}

      <QuickEditProductModal
        product={quickEditProduct}
        isOpen={Boolean(quickEditProduct)}
        onClose={() => setQuickEditProduct(null)}
        onUpdated={handleProductUpdated}
      />

      <QuickRestockModal
        key={restockProduct ? `restock-${restockProduct.id}` : 'restock-closed'}
        product={restockProduct}
        isOpen={Boolean(restockProduct)}
        onClose={() => setRestockProduct(null)}
        onRestocked={handleProductUpdated}
      />

      <InventoryHistoryModal
        product={historyProduct}
        isOpen={Boolean(historyProduct)}
        onClose={() => setHistoryProduct(null)}
      />

      <ConfirmDialog
        isOpen={Boolean(deletingProduct)}
        onClose={() => setDeletingProduct(null)}
        onConfirm={handleConfirmDelete}
        title={t('inventory.deleteModalTitle', 'Delete Produce Listing')}
        description={
          deletingProduct
            ? t('inventory.deleteModalDesc', { name: deletingProduct.name })
            : ''
        }
        confirmLabel={t('inventory.deleteConfirmBtn', 'Delete Product')}
        variant="danger"
        isLoading={isDeleting}
      />

      <StageUpdateModal />
    </WorkspacePage>
  );
};

export default MyProducts;
