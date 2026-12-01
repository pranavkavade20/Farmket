import { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useSEO } from '@/hooks';
import { ProductCard, productService } from '@/features/products';
import {
  Badge,
  Button,
  Checkbox,
  Container,
  EmptyState,
  Icon,
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
  Modal,
  ProductCardSkeleton,
} from '@/components/ui';
import type { Product, Category } from '@/types';
import { useCart } from '@/features/buyer';
import { useAuth } from '@/features/auth';
import { toast } from 'sonner';
import axios from 'axios';
import { cn } from '@/lib/utils/cn';

type SortOption = 'price' | '-price' | '-created_at' | '-views';

const SORT_OPTIONS: { label: string; value: SortOption }[] = [
  { label: 'Newest Harvests', value: '-created_at' },
  { label: 'Price: Low to High', value: 'price' },
  { label: 'Price: High to Low', value: '-price' },
  { label: 'Most Popular', value: '-views' },
];

function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);
  useEffect(() => {
    const handler = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(handler);
  }, [value, delay]);
  return debouncedValue;
}

interface FilterSidebarProps {
  className?: string;
  categories: Category[];
  selectedCategory: string;
  setSelectedCategory: (val: string) => void;
  organicOnly: boolean;
  setOrganicOnly: (val: boolean) => void;
  prebookOnly: boolean;
  setPrebookOnly: (val: boolean) => void;
  activeFilterCount: number;
  clearFilters: () => void;
}

const FilterSidebar = ({
  className,
  categories,
  selectedCategory,
  setSelectedCategory,
  organicOnly,
  setOrganicOnly,
  prebookOnly,
  setPrebookOnly,
  activeFilterCount,
  clearFilters,
}: FilterSidebarProps) => (
  <div className={cn('flex flex-col gap-[var(--space-6)]', className)}>
    {/* Categories Filter */}
    <div>
      <div className="flex items-center justify-between mb-[var(--space-3)] px-[var(--space-1)]">
        <h3 className="[font:var(--type-caption)] font-medium text-on-surface-variant uppercase tracking-wider m-0">
          Categories
        </h3>
        {selectedCategory && (
          <button
            type="button"
            onClick={() => setSelectedCategory('')}
            className="[font:var(--type-caption)] font-medium text-primary hover:underline rounded-[var(--radius-xs)] focus-ring cursor-pointer"
          >
            Reset
          </button>
        )}
      </div>

      <div className="space-y-[var(--space-1)] flex flex-col">
        <button
          type="button"
          onClick={() => setSelectedCategory('')}
          className={cn(
            'relative flex items-center gap-[var(--space-3)] min-h-[var(--size-control-h)] px-[var(--space-3)] py-[var(--space-2)] rounded-[var(--radius-button)] [font:var(--type-label)] transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)] text-left state focus-ring cursor-pointer',
            !selectedCategory
              ? 'bg-secondary-container text-on-secondary-container'
              : 'text-on-surface-variant hover:text-on-surface'
          )}
        >
          <div
            className={cn(
              'w-7 h-7 rounded-[var(--radius-sm)] flex items-center justify-center shrink-0 transition-colors',
              !selectedCategory
                ? 'bg-primary text-on-primary'
                : 'bg-surface-container text-on-surface-variant'
            )}
          >
            <Icon name="layers" size="sm" />
          </div>
          <span className="truncate flex-1">All Categories</span>
        </button>

        {categories.map((cat) => {
          const isSelected = selectedCategory === cat.slug;
          return (
            <button
              key={cat.slug}
              type="button"
              onClick={() => setSelectedCategory(cat.slug)}
              className={cn(
                'relative flex items-center gap-[var(--space-3)] min-h-[var(--size-control-h)] px-[var(--space-3)] py-[var(--space-2)] rounded-[var(--radius-button)] [font:var(--type-label)] transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)] text-left state focus-ring cursor-pointer',
                isSelected
                  ? 'bg-secondary-container text-on-secondary-container'
                  : 'text-on-surface-variant hover:text-on-surface'
              )}
            >
              <div
                className={cn(
                  'w-7 h-7 rounded-[var(--radius-sm)] flex items-center justify-center shrink-0 overflow-hidden [font:var(--type-caption)] font-medium transition-colors',
                  isSelected
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container text-on-surface-variant'
                )}
              >
                {cat.image ? (
                  <img src={cat.image} alt={cat.name} className="w-full h-full object-cover" />
                ) : (
                  <span>{cat.name.charAt(0)}</span>
                )}
              </div>
              <span className="truncate flex-1">{cat.name}</span>
              {typeof cat.product_count === 'number' && (
                <span
                  className={cn(
                    '[font:var(--type-caption)] px-[var(--space-2)] py-0.5 rounded-[var(--radius-chip)] shrink-0',
                    isSelected
                      ? 'bg-surface text-on-surface'
                      : 'bg-surface-container text-on-surface-variant'
                  )}
                >
                  {cat.product_count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>

    {/* Quality & Certification */}
    <div className="pt-[var(--space-4)] border-t border-outline-variant px-[var(--space-1)] space-y-[var(--space-3)]">
      <h3 className="[font:var(--type-caption)] font-medium text-on-surface-variant uppercase tracking-wider m-0">
        Harvest &amp; Standards
      </h3>
      <Checkbox
        id="prebook-filter"
        checked={prebookOnly}
        onChange={(checked) => setPrebookOnly(checked)}
        label="Pre-Bookable Harvests"
        description="Reserve growing produce before harvest"
      />
      <Checkbox
        id="organic-filter"
        checked={organicOnly}
        onChange={(checked) => setOrganicOnly(checked)}
        label="Certified Organic Only"
        description="Harvested with verified zero chemical inputs"
      />
    </div>

    {/* Clear all active filters */}
    {activeFilterCount > 0 && (
      <div className="pt-[var(--space-2)]">
        <Button
          type="button"
          variant="outline"
          size="sm"
          fullWidth
          onClick={clearFilters}
          leftIcon={<Icon name="refresh" size="sm" />}
        >
          Reset All Filters ({activeFilterCount})
        </Button>
      </div>
    )}
  </div>
);

const Marketplace = () => {
  useSEO({
    title: 'Marketplace | Farmket',
    description: 'Browse fresh, organic farm produce direct from verified farmers across India.',
  });

  const { addToCart } = useCart();
  const { user } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Search params sync
  const [searchParams, setSearchParams] = useSearchParams();
  const initialSearch = searchParams.get('search') || '';
  const initialCategory = searchParams.get('category') || '';
  const initialPrebook = searchParams.get('prebookable') === 'true';

  const [search, setSearch] = useState(initialSearch);
  const debouncedSearch = useDebounce(search, 400);
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [organicOnly, setOrganicOnly] = useState(false);
  const [prebookOnly, setPrebookOnly] = useState(initialPrebook);
  const [sortBy, setSortBy] = useState<SortOption>('-created_at');
  const [page, setPage] = useState(1);

  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [total, setTotal] = useState(0);

  const pageSize = 12;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  // Load Categories on mount
  useEffect(() => {
    productService
      .getCategories()
      .then(setCategories)
      .catch(() => {
        /* silent */
      });
  }, []);

  // Sync state to search params
  useEffect(() => {
    const nextParams = new URLSearchParams();
    if (debouncedSearch.trim()) nextParams.set('search', debouncedSearch.trim());
    if (selectedCategory) nextParams.set('category', selectedCategory);
    if (prebookOnly) nextParams.set('prebookable', 'true');
    setSearchParams(nextParams, { replace: true });
  }, [debouncedSearch, selectedCategory, prebookOnly, setSearchParams]);

  // Fetch Products
  useEffect(() => {
    let cancelled = false;

    const fetchProducts = async () => {
      setIsLoading(true);

      const params = {
        ...(selectedCategory ? { category__slug: selectedCategory } : {}),
        ...(organicOnly ? { is_organic: true } : {}),
        ...(prebookOnly ? { prebookable: true } : {}),
        ...(debouncedSearch.trim() ? { search: debouncedSearch.trim() } : {}),
        ordering: sortBy,
        page,
      };

      try {
        const res = await productService.getProducts(params);
        if (!cancelled) {
          setProducts(res.results);
          setTotal(res.count);
        }
      } catch (err) {
        if (!cancelled) {
          if (!axios.isAxiosError(err) || err.response?.status !== 401) {
            toast.error('Failed to load marketplace products');
          }
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    fetchProducts();

    return () => {
      cancelled = true;
    };
  }, [debouncedSearch, selectedCategory, organicOnly, prebookOnly, sortBy, page]);

  // Reset page when major filters change
  const handleCategoryChange = (cat: string) => {
    setPage(1);
    setSelectedCategory(cat);
  };

  const handleOrganicChange = (val: boolean) => {
    setPage(1);
    setOrganicOnly(val);
  };

  const handlePrebookChange = (val: boolean) => {
    setPage(1);
    setPrebookOnly(val);
  };

  const handleSortChange = (opt: SortOption) => {
    setPage(1);
    setSortBy(opt);
  };

  const clearFilters = () => {
    setPage(1);
    setSearch('');
    setSelectedCategory('');
    setOrganicOnly(false);
    setPrebookOnly(false);
    setSortBy('-created_at');
  };

  const handleAddToCart = async (product: Product) => {
    if (!user) {
      toast.error('Please log in to add items to your basket', { icon: '🔒' });
      return;
    }
    await addToCart(product);
  };

  const activeFilterCount =
    (organicOnly ? 1 : 0) +
    (prebookOnly ? 1 : 0) +
    (selectedCategory ? 1 : 0) +
    (search.trim() ? 1 : 0);

  const selectedSortLabel = useMemo(
    () => SORT_OPTIONS.find((o) => o.value === sortBy)?.label || 'Sort By',
    [sortBy]
  );

  return (
    <Container className="py-[var(--space-6)] min-[600px]:py-[var(--space-8)] min-h-dvh flex flex-col gap-[var(--space-6)]">
      {/* Discovery Hero & Header */}
      <div className="flex flex-col min-[840px]:flex-row min-[840px]:items-end justify-between gap-[var(--space-4)] pb-[var(--space-4)] border-b border-outline-variant min-w-0">
        <div className="space-y-[var(--space-2)] max-w-2xl min-w-0">
          <Badge
            variant="brand"
            size="md"
            icon={<Icon name="auto_awesome" size="sm" />}
          >
            Direct Farm Marketplace
          </Badge>
          <h1 className="[font:var(--type-headline)] min-[600px]:[font:var(--type-display)] text-on-surface m-0">
            Explore Fresh Harvests
          </h1>
          <p className="[font:var(--type-body)] text-on-surface-variant m-0">
            {isLoading
              ? 'Loading farm harvest catalog...'
              : `Discovered ${total} harvest${total !== 1 ? 's' : ''} available directly from farmers`}
          </p>
        </div>

        {/* Global Search & Action Controls */}
        <div className="flex flex-wrap min-[600px]:flex-nowrap items-center gap-[var(--space-3)] w-full min-[840px]:w-auto">
          {/* Google Material Search Pill */}
          <div className="relative flex-1 min-w-0 min-[840px]:w-80">
            <Icon
              name="search"
              className="absolute left-[var(--space-4)] top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none"
            />
            <input
              type="text"
              placeholder="Search produce, farmer, crop..."
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
              className="w-full h-[var(--size-search-h)] rounded-[var(--radius-search)] border border-outline-variant bg-surface-variant pl-11 pr-10 [font:var(--type-body)] text-on-surface placeholder:text-on-surface-variant transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)] focus:bg-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
            {search && (
              <div className="absolute right-[var(--space-2)] top-1/2 -translate-y-1/2">
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setPage(1);
                  }}
                  className="relative h-8 w-8 rounded-full inline-flex items-center justify-center text-on-surface-variant hover:text-on-surface state focus-ring cursor-pointer"
                  aria-label="Clear search"
                >
                  <Icon name="close" size="sm" />
                </button>
              </div>
            )}
          </div>

          {/* Sort Menu (>= 600px) */}
          <div className="hidden min-[600px]:block shrink-0">
            <Menu>
              <MenuTrigger>
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  rightIcon={<Icon name="expand_more" size="sm" />}
                  className="min-w-[180px] justify-between"
                >
                  <span className="truncate">{selectedSortLabel}</span>
                </Button>
              </MenuTrigger>
              <MenuContent align="end">
                {SORT_OPTIONS.map((option) => (
                  <MenuItem
                    key={option.value}
                    selected={sortBy === option.value}
                    icon={sortBy === option.value ? 'check' : undefined}
                    onClick={() => handleSortChange(option.value)}
                  >
                    {option.label}
                  </MenuItem>
                ))}
              </MenuContent>
            </Menu>
          </div>

          {/* Mobile/Medium Filter Sheet Toggle (< 840px) */}
          <Button
            type="button"
            variant="outline"
            size="lg"
            className="min-[840px]:hidden shrink-0"
            leftIcon={<Icon name="tune" size="sm" />}
            onClick={() => setShowMobileFilters(true)}
          >
            <span>Filters</span>
            {activeFilterCount > 0 && (
              <span className="inline-flex items-center justify-center h-[18px] min-w-[18px] px-1 rounded-full bg-primary text-on-primary [font:var(--type-caption)] font-medium">
                {activeFilterCount}
              </span>
            )}
          </Button>
        </div>
      </div>

      {/* Horizontal M3 Filter Chips Bar */}
      <div className="flex items-center gap-[var(--space-2)] overflow-x-auto pb-[var(--space-1)] custom-scrollbar">
        <button
          type="button"
          onClick={() => handleCategoryChange('')}
          className={cn(
            'relative inline-flex items-center gap-[var(--space-2)] h-[var(--size-chip-h)] px-[var(--space-3)] rounded-[var(--radius-chip)] [font:var(--type-label)] whitespace-nowrap shrink-0 border transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)] state focus-ring cursor-pointer',
            !selectedCategory
              ? 'bg-secondary-container text-on-secondary-container border-transparent'
              : 'border-outline bg-surface text-on-surface-variant hover:text-on-surface'
          )}
        >
          {!selectedCategory && <Icon name="check" size="sm" />}
          <span>All Produce</span>
        </button>

        {/* Pre-bookable Quick Filter Chip */}
        <button
          type="button"
          onClick={() => handlePrebookChange(!prebookOnly)}
          className={cn(
            'relative inline-flex items-center gap-[var(--space-2)] h-[var(--size-chip-h)] px-[var(--space-3)] rounded-[var(--radius-chip)] [font:var(--type-label)] whitespace-nowrap shrink-0 border transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)] state focus-ring cursor-pointer',
            prebookOnly
              ? 'bg-secondary-container text-on-secondary-container border-transparent'
              : 'border-outline bg-surface text-on-surface-variant hover:text-on-surface'
          )}
        >
          <Icon
            name={prebookOnly ? 'check' : 'schedule'}
            size="sm"
            className={prebookOnly ? undefined : 'text-warning'}
          />
          <span>Pre-Bookable Harvests</span>
        </button>

        {/* Organic Quick Filter Chip */}
        <button
          type="button"
          onClick={() => handleOrganicChange(!organicOnly)}
          className={cn(
            'relative inline-flex items-center gap-[var(--space-2)] h-[var(--size-chip-h)] px-[var(--space-3)] rounded-[var(--radius-chip)] [font:var(--type-label)] whitespace-nowrap shrink-0 border transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)] state focus-ring cursor-pointer',
            organicOnly
              ? 'bg-secondary-container text-on-secondary-container border-transparent'
              : 'border-outline bg-surface text-on-surface-variant hover:text-on-surface'
          )}
        >
          <Icon
            name={organicOnly ? 'check' : 'eco'}
            size="sm"
            className={organicOnly ? undefined : 'text-primary'}
          />
          <span>Organic</span>
        </button>

        <div className="h-4 w-px bg-outline-variant shrink-0 mx-[var(--space-1)]" />

        {categories.map((cat) => {
          const isSelected = selectedCategory === cat.slug;
          return (
            <button
              key={cat.slug}
              type="button"
              onClick={() => handleCategoryChange(cat.slug)}
              className={cn(
                'relative inline-flex items-center gap-[var(--space-2)] h-[var(--size-chip-h)] px-[var(--space-3)] rounded-[var(--radius-chip)] [font:var(--type-label)] whitespace-nowrap shrink-0 border transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)] state focus-ring cursor-pointer',
                isSelected
                  ? 'bg-secondary-container text-on-secondary-container border-transparent'
                  : 'border-outline bg-surface text-on-surface-variant hover:text-on-surface'
              )}
            >
              {isSelected && <Icon name="check" size="sm" />}
              <span>{cat.name}</span>
              {typeof cat.product_count === 'number' && (
                <span
                  className={cn(
                    '[font:var(--type-caption)] px-[var(--space-1)] rounded-[var(--radius-xs)]',
                    isSelected
                      ? 'bg-surface text-on-surface'
                      : 'bg-surface-container text-on-surface-variant'
                  )}
                >
                  {cat.product_count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Main Catalog View: Sidebar + Grid */}
      <div className="flex flex-col min-[840px]:flex-row gap-[var(--space-6)] items-start flex-1 min-h-[500px] min-w-0">
        {/* Desktop Sticky Filter Sidebar (>= 840px) */}
        <aside className="hidden min-[840px]:block w-64 shrink-0 sticky top-24">
          <div className="rounded-[var(--radius-card)] border border-outline-variant bg-surface p-[var(--space-4)]">
            <FilterSidebar
              categories={categories}
              selectedCategory={selectedCategory}
              setSelectedCategory={handleCategoryChange}
              organicOnly={organicOnly}
              setOrganicOnly={handleOrganicChange}
              prebookOnly={prebookOnly}
              setPrebookOnly={handlePrebookChange}
              activeFilterCount={activeFilterCount}
              clearFilters={clearFilters}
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
            {/* Mobile Sort options inside sheet */}
            <div className="min-[600px]:hidden">
              <h3 className="[font:var(--type-caption)] font-medium text-on-surface-variant uppercase tracking-wider mb-[var(--space-2)] m-0">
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
                        'relative flex items-center justify-between min-h-[var(--size-control-h)] px-[var(--space-3)] rounded-[var(--radius-button)] [font:var(--type-label)] text-left transition-colors state focus-ring cursor-pointer',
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

            <FilterSidebar
              categories={categories}
              selectedCategory={selectedCategory}
              setSelectedCategory={handleCategoryChange}
              organicOnly={organicOnly}
              setOrganicOnly={handleOrganicChange}
              prebookOnly={prebookOnly}
              setPrebookOnly={handlePrebookChange}
              activeFilterCount={activeFilterCount}
              clearFilters={clearFilters}
            />
          </div>
        </Modal>

        {/* Product Cards Grid & Empty States */}
        <div className="flex-1 w-full min-w-0 flex flex-col">
          {isLoading ? (
            <div className="grid grid-cols-1 min-[600px]:grid-cols-2 min-[1200px]:grid-cols-3 gap-[var(--space-4)] min-[600px]:gap-[var(--space-5)]">
              {Array.from({ length: 9 }).map((_, i) => (
                <ProductCardSkeleton key={i} />
              ))}
            </div>
          ) : products.length === 0 ? (
            <EmptyState
              icon={<Icon name="search" className="w-12 h-12" />}
              iconVariant="brand"
              title="No farm harvests found"
              description="We couldn't find any produce matching your current filters. Try changing your search keywords or resetting filters."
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

              {/* Catalog Pagination */}
              {totalPages > 1 && (
                <div className="pt-[var(--space-6)] border-t border-outline-variant flex flex-col min-[600px]:flex-row items-center justify-between gap-[var(--space-4)]">
                  <p className="[font:var(--type-body)] text-on-surface-variant m-0">
                    Showing {(page - 1) * pageSize + 1} to{' '}
                    {Math.min(page * pageSize, total)} of {total} harvests
                  </p>

                  <div className="flex items-center gap-[var(--space-2)]">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={page <= 1}
                      leftIcon={<Icon name="chevron_left" size="sm" />}
                      onClick={() => {
                        setPage((p) => Math.max(1, p - 1));
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                    >
                      Previous
                    </Button>

                    <div className="flex items-center gap-[var(--space-1)] px-[var(--space-1)]">
                      {Array.from({ length: totalPages }, (_, idx) => idx + 1)
                        .filter(
                          (p) =>
                            p === 1 ||
                            p === totalPages ||
                            (p >= page - 1 && p <= page + 1)
                        )
                        .map((p, i, arr) => {
                          const prevPage = arr[i - 1];
                          const hasGap = prevPage && p - prevPage > 1;
                          return (
                            <div key={p} className="flex items-center">
                              {hasGap && (
                                <span className="px-[var(--space-2)] [font:var(--type-body)] text-on-surface-variant">
                                  …
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setPage(p);
                                  window.scrollTo({ top: 0, behavior: 'smooth' });
                                }}
                                aria-current={p === page ? 'page' : undefined}
                                className={cn(
                                  'relative h-[var(--size-control-h)] min-w-[var(--size-control-h)] px-[var(--space-2)] rounded-full [font:var(--type-label)] transition-colors state focus-ring touch-target cursor-pointer',
                                  p === page
                                    ? 'bg-primary text-on-primary'
                                    : 'text-on-surface-variant hover:text-on-surface'
                                )}
                              >
                                {p}
                              </button>
                            </div>
                          );
                        })}
                    </div>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={page >= totalPages}
                      rightIcon={<Icon name="chevron_right" size="sm" />}
                      onClick={() => {
                        setPage((p) => Math.min(totalPages, p + 1));
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </Container>
  );
};

export default Marketplace;
