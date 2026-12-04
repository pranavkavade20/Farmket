import { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useReducedMotion } from 'framer-motion';
import { useSEO } from '@/hooks';
import { ProductCard, productService } from '@/features/products';
import { MarketplaceFilters } from '@/features/products/components/MarketplaceFilters';
import {
  mergeMarketplaceParams,
  parseMarketplaceParams,
  SORT_OPTIONS,
  type SortOption,
} from '@/features/products/utils/marketplaceQuery';
import {
  MarketplaceFilterBar,
  MarketplaceCatalogToolbar,
} from '@/features/products/components/MarketplaceFilterBar';
import { MarketplacePagination } from '@/features/products/components/MarketplacePagination';
import {
  Button,
  Container,
  EmptyState,
  ErrorState,
  Icon,
  Modal,
  ProductCardSkeleton,
} from '@/components/ui';
import type { Product, Category } from '@/types';
import { useCart } from '@/features/buyer';
import { useAuth } from '@/features/auth';
import { toast } from 'sonner';
import axios from 'axios';
import { cn } from '@/lib/utils/cn';

function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);
  useEffect(() => {
    const handler = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(handler);
  }, [value, delay]);
  return debouncedValue;
}

const Marketplace = () => {
  useSEO({
    title: 'Marketplace | Farmket',
    description:
      'Browse fresh, direct-from-farm produce and upcoming harvest pre-bookings across Farmket.',
  });

  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();
  const { addToCart } = useCart();
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const {
    search: urlSearch,
    category: selectedCategory,
    organic: organicOnly,
    prebookable: prebookOnly,
    sort: sortBy,
    page,
  } = parseMarketplaceParams(searchParams);

  const [syncedUrlSearch, setSyncedUrlSearch] = useState(urlSearch);
  const [searchInput, setSearchInput] = useState(urlSearch);
  if (urlSearch !== syncedUrlSearch) {
    setSyncedUrlSearch(urlSearch);
    setSearchInput(urlSearch);
  }
  const debouncedSearch = useDebounce(searchInput, 350);

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [settledKey, setSettledKey] = useState<string>('');
  const [loadErrorState, setLoadErrorState] = useState<{
    key: string;
    message: string;
  } | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [total, setTotal] = useState(0);
  const [pageSize, setPageSize] = useState(12);

  const requestKey = useMemo(
    () =>
      JSON.stringify({
        selectedCategory,
        organicOnly,
        prebookOnly,
        urlSearch: urlSearch.trim(),
        sortBy,
        page,
        retryNonce,
      }),
    [selectedCategory, organicOnly, prebookOnly, urlSearch, sortBy, page, retryNonce]
  );

  const isLoading = settledKey !== requestKey;
  const loadError = loadErrorState?.key === requestKey ? loadErrorState.message : null;

  const updateQueryParams = useCallback(
    (updates: Record<string, string | null>, resetPage = true) => {
      setSearchParams(
        (prev) => mergeMarketplaceParams(prev, updates, resetPage),
        { replace: true }
      );
    },
    [setSearchParams]
  );

  useEffect(() => {
    const trimmed = debouncedSearch.trim();
    if (trimmed !== urlSearch) {
      updateQueryParams({ search: trimmed || null });
    }
  }, [debouncedSearch, urlSearch, updateQueryParams]);

  useEffect(() => {
    let active = true;
    productService
      .getCategories()
      .then((data) => {
        if (active) setCategories(Array.isArray(data) ? data : []);
      })
      .catch(() => { });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    const params = {
      ...(selectedCategory ? { category__slug: selectedCategory } : {}),
      ...(organicOnly ? { is_organic: true } : {}),
      ...(prebookOnly ? { prebookable: true } : {}),
      ...(urlSearch.trim() ? { search: urlSearch.trim() } : {}),
      ordering: sortBy,
      page,
    };

    productService
      .getProducts(params)
      .then((res) => {
        if (cancelled) return;
        const rows = Array.isArray(res.results) ? res.results : [];
        setProducts(rows);
        setTotal(typeof res.count === 'number' ? res.count : rows.length);
        setLoadErrorState(null);
        if (res.next && rows.length > 0) {
          setPageSize(rows.length);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        if (!axios.isAxiosError(err) || err.response?.status !== 401) {
          setLoadErrorState({
            key: requestKey,
            message: 'Could not load marketplace harvests right now. Please try again.',
          });
        }
      })
      .finally(() => {
        if (!cancelled) setSettledKey(requestKey);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedCategory, organicOnly, prebookOnly, urlSearch, sortBy, page, requestKey]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  };

  const handleCategoryChange = (cat: string) => {
    updateQueryParams({ category: cat || null });
  };

  const handleOrganicChange = (val: boolean) => {
    updateQueryParams({ organic: val ? 'true' : null });
  };

  const handlePrebookChange = (val: boolean) => {
    updateQueryParams({ prebookable: val ? 'true' : null });
  };

  const handleSortChange = (opt: SortOption) => {
    updateQueryParams({ sort: opt === '-created_at' ? null : opt });
  };

  const handlePageChange = (nextPage: number) => {
    updateQueryParams({ page: nextPage <= 1 ? null : String(nextPage) }, false);
    scrollToTop();
  };

  const handleClearSearch = () => {
    setSyncedUrlSearch('');
    setSearchInput('');
    updateQueryParams({ search: null });
  };

  const clearFilters = () => {
    setSyncedUrlSearch('');
    setSearchInput('');
    setSearchParams(new URLSearchParams(), { replace: true });
  };

  const handleAddToCart = async (product: Product) => {
    if (!user) {
      toast.error('Please sign in to add produce to your cart.', {
        action: {
          label: 'Sign In',
          onClick: () => navigate('/login'),
        },
      });
      return;
    }
    if (user.user_type !== 'buyer') {
      toast.info('Cart purchases are available on buyer accounts.');
      return;
    }
    await addToCart(product, Math.max(1, product.minimum_order || 1));
  };

  const activeFilterCount =
    (organicOnly ? 1 : 0) +
    (prebookOnly ? 1 : 0) +
    (selectedCategory ? 1 : 0) +
    (searchInput.trim() ? 1 : 0);

  const selectedSortLabel = useMemo(
    () => SORT_OPTIONS.find((o) => o.value === sortBy)?.label || 'Sort By',
    [sortBy]
  );

  const selectedCategoryName = useMemo(
    () => categories.find((c) => c.slug === selectedCategory)?.name ?? null,
    [categories, selectedCategory]
  );

  return (
    <Container className="py-[var(--space-5)] min-[600px]:py-[var(--space-6)] min-h-dvh flex flex-col gap-[var(--space-5)]">
      <MarketplaceFilterBar
        search={searchInput}
        onSearchChange={setSearchInput}
        onClearSearch={handleClearSearch}
        activeFilterCount={activeFilterCount}
        onOpenMobileFilters={() => setShowMobileFilters(true)}
      />

      {/* Main Catalog View: Sticky Sidebar + Toolbar & Product Grid */}
      <div className="flex flex-col min-[840px]:flex-row gap-[var(--space-6)] items-start flex-1 min-h-[500px] min-w-0">
        {/* Desktop Sticky Filter Sidebar (>= 840px) */}
        <aside className="hidden min-[840px]:block w-60 shrink-0 sticky top-20">
          <div className="rounded-[var(--radius-card)] border border-outline-variant bg-surface p-[var(--space-3)] max-h-[calc(100dvh-6.5rem)] overflow-y-auto custom-scrollbar">
            <MarketplaceFilters
              idPrefix="sidebar"
              categories={categories}
              selectedCategory={selectedCategory}
              onSelectCategory={handleCategoryChange}
              organicOnly={organicOnly}
              onToggleOrganic={handleOrganicChange}
              prebookOnly={prebookOnly}
              onTogglePrebook={handlePrebookChange}
              activeFilterCount={activeFilterCount}
              onResetFilters={clearFilters}
            />
          </div>
        </aside>

        {/* Mobile/Medium Filter Sheet (< 840px) */}
        <Modal
          isOpen={showMobileFilters}
          onClose={() => setShowMobileFilters(false)}
          variant="sheet"
          title="Filter Catalog"
          footer={
            <Button
              type="button"
              variant="primary"
              size="lg"
              fullWidth
              onClick={() => setShowMobileFilters(false)}
            >
              View Harvests
            </Button>
          }
        >
          <div className="space-y-[var(--space-6)]">
            <div className="min-[600px]:hidden">
              <h3 className="type-caption font-medium text-on-surface-variant uppercase tracking-wider mb-[var(--space-2)] m-0">
                Sort Harvests
              </h3>
              <div className="grid grid-cols-1 gap-[var(--space-1)]">
                {SORT_OPTIONS.map((opt) => {
                  const isSelected = sortBy === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => handleSortChange(opt.value)}
                      className={cn(
                        'relative flex items-center justify-between min-h-[var(--size-control-h)] px-[var(--space-3)] rounded-[var(--radius-button)] type-label text-left transition-colors state focus-ring cursor-pointer',
                        isSelected
                          ? 'bg-secondary-container text-on-secondary-container'
                          : 'text-on-surface hover:text-primary'
                      )}
                    >
                      <span>{opt.label}</span>
                      {isSelected && <Icon name="check" size="sm" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <MarketplaceFilters
              idPrefix="sheet"
              categories={categories}
              selectedCategory={selectedCategory}
              onSelectCategory={handleCategoryChange}
              organicOnly={organicOnly}
              onToggleOrganic={handleOrganicChange}
              prebookOnly={prebookOnly}
              onTogglePrebook={handlePrebookChange}
              activeFilterCount={activeFilterCount}
              onResetFilters={clearFilters}
            />
          </div>
        </Modal>

        {/* Right Column: Catalog Toolbar + Grid + Pagination */}
        <div className="flex-1 w-full min-w-0 flex flex-col">
          <MarketplaceCatalogToolbar
            isLoading={isLoading}
            total={total}
            selectedCategoryName={selectedCategoryName}
            search={searchInput}
            organicOnly={organicOnly}
            prebookOnly={prebookOnly}
            sortBy={sortBy}
            selectedSortLabel={selectedSortLabel}
            onSortChange={handleSortChange}
            onRemoveCategory={() => handleCategoryChange('')}
            onRemoveSearch={handleClearSearch}
            onRemoveOrganic={() => handleOrganicChange(false)}
            onRemovePrebook={() => handlePrebookChange(false)}
            onClearAll={clearFilters}
          />

          {isLoading ? (
            <div
              className="grid grid-cols-1 min-[600px]:grid-cols-2 min-[1200px]:grid-cols-3 gap-[var(--space-4)] min-[600px]:gap-[var(--space-5)]"
              aria-busy="true"
              aria-label="Loading marketplace harvests"
            >
              {Array.from({ length: 9 }).map((_, i) => (
                <ProductCardSkeleton key={i} />
              ))}
            </div>
          ) : loadError ? (
            <ErrorState
              tone="error"
              title="Unable to Load Marketplace"
              description={loadError}
              retryLabel="Try Again"
              onRetry={() => setRetryNonce((n) => n + 1)}
            />
          ) : products.length === 0 ? (
            <EmptyState
              icon={<Icon name="search" className="w-12 h-12" />}
              iconVariant="brand"
              title="No farm harvests found"
              description="No produce listings matched your active filters. Try clearing filters or adjusting your search query."
              action={{
                label: 'Clear All Filters',
                onClick: clearFilters,
              }}
            />
          ) : (
            <div className="space-y-[var(--space-8)]">
              <div className="grid grid-cols-1 min-[600px]:grid-cols-2 min-[1200px]:grid-cols-3 gap-[var(--space-4)] min-[600px]:gap-[var(--space-5)]">
                {products.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onAddToCart={handleAddToCart}
                  />
                ))}
              </div>

              <MarketplacePagination
                page={page}
                totalPages={totalPages}
                pageSize={pageSize}
                total={total}
                onPageChange={handlePageChange}
              />
            </div>
          )}
        </div>
      </div>
    </Container>
  );
};

export default Marketplace;