import { useState, useEffect, useMemo, useCallback } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ProductTable } from '../components/ProductTable';
import { ProductInventoryCard } from '../components/ProductInventoryCard';
import { QuickEditProductModal } from '../components/QuickEditProductModal';
import { useSEO } from '@/hooks';
import { useAuth } from '@/features/auth';
import { productService } from '@/features/products';
import {
  PageHeader,
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  Icon,
  IconButton,
  Skeleton,
} from '@/components/ui';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import type { Product, Category } from '@/types';
import { toast } from 'sonner';
import { useAppDispatch } from '@/app/hooks';
import { openStageUpdateModal } from '@/features/crops/cropsSlice';
import { StageUpdateModal } from '@/features/crops/components/StageUpdateModal';

type FilterStatus = 'all' | 'active' | 'inactive' | 'low_stock' | 'out_of_stock' | 'prebookable' | 'organic';
type SortOption = '-created_at' | 'price' | '-price' | '-views';

export const MyProducts = () => {
  useSEO({ title: 'Farmer Inventory | Farmket', description: 'Manage your farm produce listings, prices, and stock.' });
  const { user } = useAuth();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const [searchParams, setSearchParams] = useSearchParams();

  // Primary data states
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  // Search & Filter controls
  const search = searchParams.get('search') ?? '';
  const setSearch = useCallback(
    (value: string) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (value) next.set('search', value);
          else next.delete('search');
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );
  const [debouncedSearch, setDebouncedSearch] = useState(search);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('all');
  const [sortOrdering, setSortOrdering] = useState<SortOption>('-created_at');
  const [view, setView] = useState<'table' | 'grid'>('table');

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  // Interactive Action & Modal states
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [productToDelete, setProductToDelete] = useState<Product | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Guard: Only farmers can access this management page
  useEffect(() => {
    if (user && user.user_type !== 'farmer') {
      navigate('/dashboard');
    }
  }, [user, navigate]);

  // Load category list once on mount
  useEffect(() => {
    productService
      .getCategories()
      .then((data) => setCategories(data))
      .catch(() => {
        // Non-blocking fallback
      });
  }, []);

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setCurrentPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [search]);

  // Fetch farmer products from API
  useEffect(() => {
    if (!user?.id) return;
    let isMounted = true;

    productService
      .getProducts({
        ordering: sortOrdering,
        farmer: user.id,
        page: currentPage,
        ...(debouncedSearch ? { search: debouncedSearch } : {}),
        ...(selectedCategory !== 'all' ? { category__slug: selectedCategory } : {}),
      })
      .then((res) => {
        if (!isMounted) return;
        setProducts(res.results);
        setTotalCount(res.count);
        setTotalPages(Math.ceil(res.count / 10) || 1);
      })
      .catch(() => {
        if (isMounted) toast.error('Failed to load produce listings');
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [user, currentPage, debouncedSearch, selectedCategory, sortOrdering]);

  // Client-side quick filter for status tabs (active, low_stock, out_of_stock, prebookable, organic)
  const displayedProducts = useMemo(() => {
    return products.filter((product) => {
      switch (filterStatus) {
        case 'active':
          return product.is_available;
        case 'inactive':
          return !product.is_available;
        case 'low_stock':
          return product.stock_quantity > 0 && product.stock_quantity <= 10;
        case 'out_of_stock':
          return product.stock_quantity === 0;
        case 'prebookable':
          return product.is_prebookable || Boolean(product.active_crop_growth_id);
        case 'organic':
          return product.is_organic;
        case 'all':
        default:
          return true;
      }
    });
  }, [products, filterStatus]);

  // KPI calculations
  const kpiStats = useMemo(() => {
    const total = totalCount || products.length;
    const active = products.filter((p) => p.is_available).length;
    const lowStock = products.filter((p) => p.stock_quantity <= 10).length;
    const prebookable = products.filter((p) => p.is_prebookable || p.active_crop_growth_id).length;

    return { total, active, lowStock, prebookable };
  }, [totalCount, products]);

  // Toggle availability handler
  const handleToggleAvailability = async (product: Product) => {
    setTogglingId(product.slug);
    const newStatus = !product.is_available;
    try {
      const updated = await productService.updateProduct(product.slug, {
        is_available: newStatus,
      });
      setProducts((prev) =>
        prev.map((p) => (p.slug === product.slug ? { ...p, is_available: updated.is_available } : p))
      );
      toast.success(
        updated.is_available
          ? `"${product.name}" is now live in the marketplace`
          : `"${product.name}" marked as hidden from marketplace`
      );
    } catch {
      toast.error('Failed to update product availability');
    } finally {
      setTogglingId(null);
    }
  };

  // Quick edit success handler
  const handleQuickEditSuccess = (updatedProduct: Product) => {
    setProducts((prev) =>
      prev.map((p) => (p.slug === updatedProduct.slug ? { ...p, ...updatedProduct } : p))
    );
  };

  // Delete product handler via ConfirmDialog
  const handleConfirmDelete = async () => {
    if (!productToDelete) return;
    setIsDeleting(true);
    try {
      await productService.deleteProduct(productToDelete.slug);
      setProducts((prev) => prev.filter((p) => p.slug !== productToDelete.slug));
      setTotalCount((c) => Math.max(0, c - 1));
      toast.success(`"${productToDelete.name}" successfully deleted`);
      setProductToDelete(null);
    } catch {
      toast.error('Failed to delete produce listing');
    } finally {
      setIsDeleting(false);
    }
  };

  // Open Stage Update modal from crop slice
  const handleOpenStageUpdate = (cropGrowthId: number) => {
    dispatch(openStageUpdateModal(cropGrowthId));
  };

  const prefersReducedMotion = useReducedMotion();

  const kpiCards = [
    {
      key: 'all' as FilterStatus,
      label: 'Total Produce',
      value: kpiStats.total,
      sublabel: 'items cataloged',
      icon: 'layers' as const,
      activeClass: 'bg-primary-container/35 border-primary',
      iconBoxClass: 'bg-surface-container border border-outline-variant text-on-surface',
      sublabelClass: 'text-on-surface-variant',
      hasDot: false,
    },
    {
      key: 'active' as FilterStatus,
      label: 'Live in Market',
      value: kpiStats.active,
      sublabel: 'active listings',
      icon: 'check_circle' as const,
      activeClass: 'bg-success-container/35 border-success',
      iconBoxClass: 'bg-success-container text-success',
      sublabelClass: 'text-success flex items-center gap-1.5',
      hasDot: true,
    },
    {
      key: 'low_stock' as FilterStatus,
      label: 'Stock Warnings',
      value: kpiStats.lowStock,
      sublabel: 'need replenishment',
      icon: 'warning' as const,
      activeClass: 'bg-warning-container/40 border-warning',
      iconBoxClass: 'bg-warning-container text-warning',
      sublabelClass: 'text-warning',
      hasDot: false,
    },
    {
      key: 'prebookable' as FilterStatus,
      label: 'Crop Linked',
      value: kpiStats.prebookable,
      sublabel: 'pre-orders open',
      icon: 'auto_awesome' as const,
      activeClass: 'bg-primary-container/35 border-primary',
      iconBoxClass: 'bg-primary-container text-on-primary-container',
      sublabelClass: 'text-primary',
      hasDot: false,
    },
  ];

  const statusChips: { key: FilterStatus; label: string; activeClass: string; showWarn?: boolean }[] = [
    {
      key: 'all',
      label: 'All Items',
      activeClass: 'bg-secondary-container text-on-secondary-container border-transparent',
    },
    {
      key: 'active',
      label: 'Active & Live',
      activeClass: 'bg-secondary-container text-on-secondary-container border-transparent',
    },
    {
      key: 'low_stock',
      label: 'Low Stock',
      activeClass: 'bg-warning-container text-warning border-warning/40',
      showWarn: true,
    },
    {
      key: 'out_of_stock',
      label: 'Out of Stock',
      activeClass: 'bg-error-container text-error border-error/40',
    },
    {
      key: 'prebookable',
      label: 'Pre-Booking Open',
      activeClass: 'bg-secondary-container text-on-secondary-container border-transparent',
    },
    {
      key: 'organic',
      label: 'Certified Organic',
      activeClass: 'bg-secondary-container text-on-secondary-container border-transparent',
    },
    {
      key: 'inactive',
      label: 'Hidden / Inactive',
      activeClass: 'bg-surface-variant text-on-surface border-outline',
    },
  ];

  return (
    <div className="w-full space-y-8 pb-12">
      {/* ── 1. Standardized Header with PageHeader ── */}
      <PageHeader
        title="Produce Inventory"
        badge={<Badge variant="brand">Farmer Operations</Badge>}
        description="Monitor harvest supply, track warehouse stock levels, adjust live market prices, and link crops to forward pre-bookings."
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/farmer/crops"
              aria-label="Crop Cycles"
              className="inline-flex items-center justify-center gap-2 min-h-[var(--size-control-h)] px-3 min-[600px]:px-4 rounded-[var(--radius-button)] border border-outline bg-transparent text-primary hover:bg-primary/5 [font:var(--type-label-large)] transition-colors state focus-ring touch-target"
            >
              <Icon name="eco" size="sm" aria-hidden="true" />
              <span className="hidden min-[600px]:inline">Crop Cycles</span>
            </Link>
            <Link
              to="/dashboard/analytics"
              aria-label="Sales Analytics"
              className="inline-flex items-center justify-center gap-2 min-h-[var(--size-control-h)] px-3 min-[600px]:px-4 rounded-[var(--radius-button)] border border-outline bg-transparent text-primary hover:bg-primary/5 [font:var(--type-label-large)] transition-colors state focus-ring touch-target"
            >
              <Icon name="trending_up" size="sm" aria-hidden="true" />
              <span className="hidden min-[600px]:inline">Sales Analytics</span>
            </Link>
            <Link
              to="/dashboard/products/new"
              className="inline-flex items-center justify-center gap-2 min-h-[var(--size-control-h)] px-4 rounded-[var(--radius-button)] bg-primary text-on-primary hover:bg-primary/90 [font:var(--type-label-large)] transition-colors state focus-ring touch-target"
            >
              <Icon name="add_circle" size="sm" aria-hidden="true" />
              <span>Add Produce</span>
            </Link>
          </div>
        }
      />

      {/* ── 2. Tactile KPI Inventory Metric Cards ── */}
      <div className="grid grid-cols-2 min-[840px]:grid-cols-4 gap-4">
        {kpiCards.map((card) => {
          const isSelected = filterStatus === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => setFilterStatus(card.key)}
              aria-pressed={isSelected}
              className={`w-full text-left p-4 rounded-[var(--radius-card)] border transition-colors state focus-ring cursor-pointer ${
                isSelected
                  ? card.activeClass
                  : 'bg-surface border-outline-variant hover:border-outline'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[length:var(--type-label-small)] font-medium text-on-surface-variant uppercase tracking-wider">
                  {card.label}
                </span>
                <div
                  className={`h-8 w-8 rounded-[var(--radius-md)] flex items-center justify-center shrink-0 ${card.iconBoxClass}`}
                >
                  <Icon name={card.icon} size="sm" aria-hidden="true" />
                </div>
              </div>
              <div className="flex items-baseline gap-2 flex-wrap">
                <span className="text-[length:var(--type-headline-medium)] font-bold tabular-nums text-on-surface leading-none">
                  {card.value}
                </span>
                <span className={`[font:var(--type-body-small)] font-medium ${card.sublabelClass}`}>
                  {card.hasDot && (
                    <span className="h-1.5 w-1.5 rounded-full bg-success shrink-0" aria-hidden="true" />
                  )}
                  {card.sublabel}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* ── 3. Search, Filter Bar & View Switcher ── */}
      <div className="bg-surface rounded-[var(--radius-card)] border border-outline-variant p-4 space-y-4">
        {/* Top Controls Row */}
        <div className="flex flex-col min-[840px]:flex-row gap-3 items-stretch min-[840px]:items-center justify-between">
          {/* Search Box */}
          <div className="relative flex-1 min-[840px]:max-w-md flex items-center h-[var(--size-search-h)] rounded-[var(--radius-search)] bg-surface-container border border-outline-variant focus-within:border-primary px-3.5 gap-2 transition-colors">
            <Icon name="search" size="sm" className="text-on-surface-variant shrink-0" aria-hidden="true" />
            <input
              type="text"
              placeholder="Search produce name, slug, or variety…"
              aria-label="Search produce listings"
              value={search}
              onChange={(e) => {
                setLoading(true);
                setSearch(e.target.value);
              }}
              className="w-full min-w-0 bg-transparent [font:var(--type-body-medium)] text-on-surface placeholder:text-on-surface-variant focus:outline-none"
            />
            {search && (
              <IconButton
                icon="close"
                label="Clear search"
                onClick={() => setSearch('')}
              />
            )}
          </div>

          {/* Right Selectors: Category, Sort, and View Toggle */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Category Filter */}
            <div className="flex items-center gap-1.5 h-[var(--size-control-h)] bg-surface-container border border-outline-variant focus-within:border-primary px-3 rounded-[var(--radius-chip)] transition-colors">
              <Icon name="filter_list" size="sm" className="text-on-surface-variant shrink-0" aria-hidden="true" />
              <select
                aria-label="Filter by category"
                value={selectedCategory}
                onChange={(e) => {
                  setLoading(true);
                  setSelectedCategory(e.target.value);
                  setCurrentPage(1);
                }}
                className="bg-transparent text-on-surface [font:var(--type-label-medium)] focus:outline-none cursor-pointer"
              >
                <option value="all">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.slug}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Sort Selector */}
            <div className="flex items-center gap-1.5 h-[var(--size-control-h)] bg-surface-container border border-outline-variant focus-within:border-primary px-3 rounded-[var(--radius-chip)] transition-colors">
              <Icon name="swap_vert" size="sm" className="text-on-surface-variant shrink-0" aria-hidden="true" />
              <select
                aria-label="Sort produce listings"
                value={sortOrdering}
                onChange={(e) => {
                  setLoading(true);
                  setSortOrdering(e.target.value as SortOption);
                  setCurrentPage(1);
                }}
                className="bg-transparent text-on-surface [font:var(--type-label-medium)] focus:outline-none cursor-pointer"
              >
                <option value="-created_at">Newest First</option>
                <option value="price">Price: Low to High</option>
                <option value="-price">Price: High to Low</option>
                <option value="-views">Most Popular</option>
              </select>
            </div>

            {/* View Mode Toggle */}
            <div className="inline-flex items-center bg-surface-container border border-outline-variant p-0.5 rounded-[var(--radius-chip)] shrink-0">
              <button
                type="button"
                onClick={() => setView('table')}
                aria-pressed={view === 'table'}
                className={`h-8 px-2.5 inline-flex items-center justify-center rounded-[var(--radius-sm)] transition-colors state focus-ring touch-target cursor-pointer ${
                  view === 'table'
                    ? 'bg-secondary-container text-on-secondary-container'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
                title="Table View"
                aria-label="Table View"
              >
                <Icon name="view_list" size="sm" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setView('grid')}
                aria-pressed={view === 'grid'}
                className={`h-8 px-2.5 inline-flex items-center justify-center rounded-[var(--radius-sm)] transition-colors state focus-ring touch-target cursor-pointer ${
                  view === 'grid'
                    ? 'bg-secondary-container text-on-secondary-container'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
                title="Grid View"
                aria-label="Grid View"
              >
                <Icon name="grid_view" size="sm" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {/* Bottom Filter Pills Row */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-2 custom-scrollbar border-t border-outline-variant">
          <span className="text-[length:var(--type-label-small)] font-medium text-on-surface-variant shrink-0 uppercase tracking-wider mr-1">
            Status:
          </span>

          {statusChips.map((chip) => {
            const isSelected = filterStatus === chip.key;
            return (
              <button
                key={chip.key}
                type="button"
                onClick={() => setFilterStatus(chip.key)}
                aria-pressed={isSelected}
                className={`min-h-[var(--size-chip-h)] px-3 rounded-[var(--radius-chip)] border [font:var(--type-label-medium)] inline-flex items-center gap-1.5 shrink-0 transition-colors state focus-ring touch-target cursor-pointer ${
                  isSelected
                    ? chip.activeClass
                    : 'bg-surface-container border-outline-variant text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {chip.showWarn && <Icon name="warning" size="sm" aria-hidden="true" />}
                <span>{chip.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── 4. Main Listing Content: Loading, Empty, Table or Grid ── */}
      {loading ? (
        view === 'table' ? (
          <div className="bg-surface rounded-[var(--radius-card)] border border-outline-variant p-6 space-y-4">
            {[1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-14 w-full rounded-[var(--radius-md)]" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 min-[600px]:grid-cols-2 min-[840px]:grid-cols-3 min-[1200px]:grid-cols-4 gap-5">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <div
                key={i}
                className="rounded-[var(--radius-card)] bg-surface border border-outline-variant p-4 space-y-3"
              >
                <Skeleton className="aspect-[4/3] w-full rounded-[var(--radius-md)]" />
                <Skeleton className="h-4 w-1/3" />
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-8 w-full" />
              </div>
            ))}
          </div>
        )
      ) : displayedProducts.length === 0 ? (
        <EmptyState
          icon={<Icon name="inventory_2" size="md" className="h-8 w-8 text-on-surface-variant" />}
          title={search || filterStatus !== 'all' ? 'No produce matches criteria' : 'No produce listings yet'}
          description={
            search || filterStatus !== 'all'
              ? 'Try adjusting your search terms or clearing status filters.'
              : 'Start listing your fresh farm harvests to connect with direct buyers.'
          }
          action={
            search || filterStatus !== 'all'
              ? {
                  label: 'Clear All Filters',
                  onClick: () => {
                    setSearch('');
                    setFilterStatus('all');
                    setSelectedCategory('all');
                  },
                }
              : {
                  label: 'Add Your First Produce',
                  onClick: () => navigate('/dashboard/products/new'),
                  variant: 'filled',
                }
          }
        />
      ) : view === 'table' ? (
        <ProductTable
          products={displayedProducts}
          onEdit={(prod) => setEditingProduct(prod)}
          onDelete={(prod) => setProductToDelete(prod)}
          onToggleAvailability={handleToggleAvailability}
          onOpenStageUpdate={handleOpenStageUpdate}
          deletingId={productToDelete?.slug || null}
          togglingId={togglingId}
        />
      ) : (
        <motion.div
          layout={!prefersReducedMotion}
          className="grid grid-cols-1 min-[600px]:grid-cols-2 min-[840px]:grid-cols-3 min-[1200px]:grid-cols-4 gap-5"
        >
          <AnimatePresence>
            {displayedProducts.map((product) => (
              <ProductInventoryCard
                key={product.id}
                product={product}
                onEdit={(prod) => setEditingProduct(prod)}
                onDelete={(prod) => setProductToDelete(prod)}
                onToggleAvailability={handleToggleAvailability}
                onOpenStageUpdate={handleOpenStageUpdate}
                isToggling={togglingId === product.slug}
              />
            ))}
          </AnimatePresence>
        </motion.div>
      )}

      {/* ── 5. Standardized Pagination Controls ── */}
      {!loading && totalPages > 1 && (
        <div className="flex flex-col min-[600px]:flex-row items-center justify-between gap-4 border-t border-outline-variant pt-6">
          <p className="[font:var(--type-body-small)] text-on-surface-variant tabular-nums">
            Showing <strong className="font-medium text-on-surface">{(currentPage - 1) * 10 + 1}</strong> to{' '}
            <strong className="font-medium text-on-surface">
              {Math.min(currentPage * 10, totalCount)}
            </strong>{' '}
            of <strong className="font-medium text-on-surface">{totalCount}</strong> produce items
          </p>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage === 1}
              onClick={() => {
                setLoading(true);
                setCurrentPage((p) => Math.max(1, p - 1));
              }}
            >
              Previous
            </Button>

            <span className="[font:var(--type-label-medium)] px-3 py-1.5 rounded-[var(--radius-chip)] bg-surface border border-outline-variant text-on-surface tabular-nums">
              {currentPage} / {totalPages}
            </span>

            <Button
              variant="outline"
              size="sm"
              disabled={currentPage === totalPages}
              onClick={() => {
                setLoading(true);
                setCurrentPage((p) => Math.min(totalPages, p + 1));
              }}
            >
              Next
            </Button>
          </div>
        </div>
      )}

      {/* ── 6. Modals & Overlays ── */}
      {/* Quick Adjust Pricing & Inventory Modal */}
      <QuickEditProductModal
        product={editingProduct}
        isOpen={Boolean(editingProduct)}
        onClose={() => setEditingProduct(null)}
        onSuccess={handleQuickEditSuccess}
      />

      {/* Delete Safeguard ConfirmDialog */}
      <ConfirmDialog
        isOpen={Boolean(productToDelete)}
        onClose={() => setProductToDelete(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Produce Listing"
        description={`Are you sure you want to permanently delete "${productToDelete?.name}"? Any active marketplace inquiries or pre-booking reservations might be removed. This action cannot be undone.`}
        confirmLabel="Delete Produce"
        cancelLabel="Keep Listing"
        variant="danger"
        isLoading={isDeleting}
      />

      {/* Crop Lifecycle Stage Update Modal */}
      <StageUpdateModal />
    </div>
  );
};

export default MyProducts;
