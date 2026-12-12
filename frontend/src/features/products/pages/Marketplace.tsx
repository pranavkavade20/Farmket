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
  type AvailabilityFilter,
  type SortOption,
} from '@/features/products/utils/marketplaceQuery';
import {
  MarketplaceFilterBar,
  MarketplaceCatalogToolbar,
} from '@/features/products/components/MarketplaceFilterBar';
import { MarketplacePagination } from '@/features/products/components/MarketplacePagination';
import {
  AppIcon,
  Button,
  Container,
  EmptyState,
  ErrorState,
  Modal,
  ProductCardSkeleton,
} from '@/components/ui';
import type { Product, Category } from '@/types';
import { useCart } from '@/features/buyer';
import { useAuth } from '@/features/auth';
import { toast } from 'sonner';
import axios from 'axios';
import { extractApiErrorMessage } from '@/lib/utils';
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
    location: urlLocation,
    lat,
    lng,
    radiusKm,
    category: selectedCategory,
    organic: organicOnly,
    prebookable: prebookOnly,
    verifiedFarmer: verifiedFarmerOnly,
    availability,
    minPrice: urlMinPrice,
    maxPrice: urlMaxPrice,
    minRating,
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

  const [syncedUrlLocation, setSyncedUrlLocation] = useState(urlLocation);
  const [locationInput, setLocationInput] = useState(urlLocation);
  if (urlLocation !== syncedUrlLocation) {
    setSyncedUrlLocation(urlLocation);
    setLocationInput(urlLocation);
  }
  const debouncedLocation = useDebounce(locationInput, 350);

  const [syncedMinPrice, setSyncedMinPrice] = useState(urlMinPrice);
  const [minPriceInput, setMinPriceInput] = useState(urlMinPrice);
  if (urlMinPrice !== syncedMinPrice) {
    setSyncedMinPrice(urlMinPrice);
    setMinPriceInput(urlMinPrice);
  }
  const debouncedMinPrice = useDebounce(minPriceInput, 350);

  const [syncedMaxPrice, setSyncedMaxPrice] = useState(urlMaxPrice);
  const [maxPriceInput, setMaxPriceInput] = useState(urlMaxPrice);
  if (urlMaxPrice !== syncedMaxPrice) {
    setSyncedMaxPrice(urlMaxPrice);
    setMaxPriceInput(urlMaxPrice);
  }
  const debouncedMaxPrice = useDebounce(maxPriceInput, 350);

  const [isLocating, setIsLocating] = useState(false);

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

  const hasGeoCoords = lat !== null && lng !== null;

  const requestKey = useMemo(
    () =>
      JSON.stringify({
        selectedCategory,
        organicOnly,
        prebookOnly,
        verifiedFarmerOnly,
        availability,
        urlMinPrice,
        urlMaxPrice,
        minRating,
        urlSearch: urlSearch.trim(),
        urlLocation: urlLocation.trim(),
        lat,
        lng,
        radiusKm,
        sortBy,
        page,
        retryNonce,
      }),
    [
      selectedCategory,
      organicOnly,
      prebookOnly,
      verifiedFarmerOnly,
      availability,
      urlMinPrice,
      urlMaxPrice,
      minRating,
      urlSearch,
      urlLocation,
      lat,
      lng,
      radiusKm,
      sortBy,
      page,
      retryNonce,
    ]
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
    const trimmed = debouncedLocation.trim();
    if (trimmed !== urlLocation) {
      updateQueryParams({ location: trimmed || null });
    }
  }, [debouncedLocation, urlLocation, updateQueryParams]);

  useEffect(() => {
    const trimmed = debouncedMinPrice.trim();
    if (trimmed !== urlMinPrice) {
      updateQueryParams({ min_price: trimmed || null });
    }
  }, [debouncedMinPrice, urlMinPrice, updateQueryParams]);

  useEffect(() => {
    const trimmed = debouncedMaxPrice.trim();
    if (trimmed !== urlMaxPrice) {
      updateQueryParams({ max_price: trimmed || null });
    }
  }, [debouncedMaxPrice, urlMaxPrice, updateQueryParams]);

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

    const minVal = urlMinPrice.trim() ? Number(urlMinPrice) : undefined;
    const maxVal = urlMaxPrice.trim() ? Number(urlMaxPrice) : undefined;

    if (
      typeof minVal === 'number' &&
      typeof maxVal === 'number' &&
      Number.isFinite(minVal) &&
      Number.isFinite(maxVal) &&
      minVal > maxVal
    ) {
      queueMicrotask(() => {
        if (cancelled) return;
        setProducts([]);
        setTotal(0);
        setLoadErrorState({
          key: requestKey,
          message: 'Minimum price cannot be greater than maximum price.',
        });
        setSettledKey(requestKey);
      });
      return () => {
        cancelled = true;
      };
    }

    const params = {
      ...(selectedCategory ? { category__slug: selectedCategory } : {}),
      ...(organicOnly ? { is_organic: true } : {}),
      ...(prebookOnly ? { prebookable: true } : {}),
      ...(verifiedFarmerOnly ? { verified_farmer: true } : {}),
      ...(availability ? { availability } : {}),
      ...(typeof minVal === 'number' && Number.isFinite(minVal) && minVal >= 0 ? { min_price: minVal } : {}),
      ...(typeof maxVal === 'number' && Number.isFinite(maxVal) && maxVal >= 0 ? { max_price: maxVal } : {}),
      ...(minRating !== null ? { min_rating: minRating } : {}),
      ...(urlSearch.trim() ? { search: urlSearch.trim() } : {}),
      ...(urlLocation.trim() ? { location: urlLocation.trim() } : {}),
      ...(lat !== null && lng !== null ? { lat, lng } : {}),
      ...(lat !== null && lng !== null && radiusKm !== null ? { radius_km: radiusKm } : {}),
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
            message: extractApiErrorMessage(
              err,
              'Could not load marketplace harvests right now. Please try again.'
            ),
          });
        }
      })
      .finally(() => {
        if (!cancelled) setSettledKey(requestKey);
      });

    return () => {
      cancelled = true;
    };
  }, [
    selectedCategory,
    organicOnly,
    prebookOnly,
    verifiedFarmerOnly,
    availability,
    urlMinPrice,
    urlMaxPrice,
    minRating,
    urlSearch,
    urlLocation,
    lat,
    lng,
    radiusKm,
    sortBy,
    page,
    requestKey,
  ]);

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

  const handleVerifiedFarmerChange = (val: boolean) => {
    updateQueryParams({ verified_farmer: val ? 'true' : null });
  };

  const handleAvailabilityChange = (val: AvailabilityFilter) => {
    updateQueryParams({ availability: val || null });
  };

  const handleMinRatingChange = (val: number | null) => {
    updateQueryParams({ min_rating: val === null ? null : String(val) });
  };

  const handleClearPriceRange = () => {
    setSyncedMinPrice('');
    setMinPriceInput('');
    setSyncedMaxPrice('');
    setMaxPriceInput('');
    updateQueryParams({ min_price: null, max_price: null });
  };

  const handleSortChange = (opt: SortOption) => {
    if (opt === 'distance' && !hasGeoCoords) {
      toast.info("Click 'Use My Location' under Location & Distance filters to sort nearest farms.");
      return;
    }
    updateQueryParams({ sort: opt === '-created_at' ? null : opt });
  };

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      toast.error('Location lookup is unavailable in this browser. Filter by district or city instead.');
      return;
    }
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsLocating(false);
        updateQueryParams({
          lat: pos.coords.latitude.toFixed(6),
          lng: pos.coords.longitude.toFixed(6),
          sort: 'distance',
        });
        toast.success('Sorted harvests near your location.');
      },
      () => {
        setIsLocating(false);
        toast.error('Location access denied. You can still filter by district or city name.');
      },
      { enableHighAccuracy: false, timeout: 10000 }
    );
  };

  const handleClearGeoLocation = () => {
    updateQueryParams({
      lat: null,
      lng: null,
      radius_km: null,
      ...(sortBy === 'distance' ? { sort: null } : {}),
    });
  };

  const handleRadiusChange = (nextRadius: number | null) => {
    updateQueryParams({ radius_km: nextRadius === null ? null : String(nextRadius) });
  };

  const handleClearLocationFilter = () => {
    setSyncedUrlLocation('');
    setLocationInput('');
    updateQueryParams({ location: null });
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
    setSyncedUrlLocation('');
    setLocationInput('');
    setSyncedMinPrice('');
    setMinPriceInput('');
    setSyncedMaxPrice('');
    setMaxPriceInput('');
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
    (verifiedFarmerOnly ? 1 : 0) +
    (availability ? 1 : 0) +
    (urlMinPrice.trim() || urlMaxPrice.trim() ? 1 : 0) +
    (minRating !== null ? 1 : 0) +
    (selectedCategory ? 1 : 0) +
    (locationInput.trim() ? 1 : 0) +
    (hasGeoCoords ? 1 : 0) +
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
        showSavedShortcut={user?.user_type === 'buyer'}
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
              verifiedFarmerOnly={verifiedFarmerOnly}
              onToggleVerifiedFarmer={handleVerifiedFarmerChange}
              availability={availability}
              onAvailabilityChange={handleAvailabilityChange}
              minPrice={minPriceInput}
              maxPrice={maxPriceInput}
              onMinPriceChange={setMinPriceInput}
              onMaxPriceChange={setMaxPriceInput}
              minRating={minRating}
              onMinRatingChange={handleMinRatingChange}
              locationFilter={locationInput}
              onLocationFilterChange={setLocationInput}
              hasGeoCoords={hasGeoCoords}
              isLocating={isLocating}
              radiusKm={radiusKm}
              onRadiusChange={handleRadiusChange}
              onUseMyLocation={handleUseMyLocation}
              onClearGeoLocation={handleClearGeoLocation}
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
                      {isSelected && <AppIcon name="check" size="sm" />}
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
              verifiedFarmerOnly={verifiedFarmerOnly}
              onToggleVerifiedFarmer={handleVerifiedFarmerChange}
              availability={availability}
              onAvailabilityChange={handleAvailabilityChange}
              minPrice={minPriceInput}
              maxPrice={maxPriceInput}
              onMinPriceChange={setMinPriceInput}
              onMaxPriceChange={setMaxPriceInput}
              minRating={minRating}
              onMinRatingChange={handleMinRatingChange}
              locationFilter={locationInput}
              onLocationFilterChange={setLocationInput}
              hasGeoCoords={hasGeoCoords}
              isLocating={isLocating}
              radiusKm={radiusKm}
              onRadiusChange={handleRadiusChange}
              onUseMyLocation={handleUseMyLocation}
              onClearGeoLocation={handleClearGeoLocation}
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
            locationFilter={locationInput}
            hasGeoCoords={hasGeoCoords}
            radiusKm={radiusKm}
            organicOnly={organicOnly}
            prebookOnly={prebookOnly}
            verifiedFarmerOnly={verifiedFarmerOnly}
            availability={availability}
            minPrice={minPriceInput}
            maxPrice={maxPriceInput}
            minRating={minRating}
            sortBy={sortBy}
            selectedSortLabel={selectedSortLabel}
            onSortChange={handleSortChange}
            onRemoveCategory={() => handleCategoryChange('')}
            onRemoveSearch={handleClearSearch}
            onRemoveLocation={handleClearLocationFilter}
            onClearGeoLocation={handleClearGeoLocation}
            onRemoveOrganic={() => handleOrganicChange(false)}
            onRemovePrebook={() => handlePrebookChange(false)}
            onRemoveVerifiedFarmer={() => handleVerifiedFarmerChange(false)}
            onRemoveAvailability={() => handleAvailabilityChange('')}
            onRemovePriceRange={handleClearPriceRange}
            onRemoveMinRating={() => handleMinRatingChange(null)}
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
              icon={<AppIcon name="search" size="2xl" />}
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