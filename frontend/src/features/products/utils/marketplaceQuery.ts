export type SortOption = 'price' | '-price' | '-created_at' | '-views' | '-rating' | 'distance';

export type AvailabilityFilter = '' | 'in_stock' | 'prebook';

export const SORT_OPTIONS: { label: string; labelKey: string; value: SortOption }[] = [
  { label: 'Newest Harvests', labelKey: 'marketplace.sortNewest', value: '-created_at' },
  { label: 'Top Rated', labelKey: 'marketplace.sortTopRated', value: '-rating' },
  { label: 'Nearest First', labelKey: 'marketplace.sortNearest', value: 'distance' },
  { label: 'Price: Low to High', labelKey: 'marketplace.sortPriceLow', value: 'price' },
  { label: 'Price: High to Low', labelKey: 'marketplace.sortPriceHigh', value: '-price' },
  { label: 'Most Popular', labelKey: 'marketplace.sortMostPopular', value: '-views' },
];

export const RADIUS_OPTIONS: { label: string; labelKey: string; value: number | null }[] = [
  { label: 'Any distance', labelKey: 'marketplace.anyDistance', value: null },
  { label: '25 km', labelKey: 'marketplace.radiusKm', value: 25 },
  { label: '50 km', labelKey: 'marketplace.radiusKm', value: 50 },
  { label: '100 km', labelKey: 'marketplace.radiusKm', value: 100 },
  { label: '250 km', labelKey: 'marketplace.radiusKm', value: 250 },
];

const VALID_SORTS = new Set<SortOption>(['price', '-price', '-created_at', '-views', '-rating', 'distance']);

export interface MarketplaceQueryState {
  search: string;
  location: string;
  lat: number | null;
  lng: number | null;
  radiusKm: number | null;
  category: string;
  organic: boolean;
  prebookable: boolean;
  verifiedFarmer: boolean;
  availability: AvailabilityFilter;
  minPrice: string;
  maxPrice: string;
  minRating: number | null;
  sort: SortOption;
  page: number;
}

const parseFiniteCoord = (raw: string | null, min: number, max: number): number | null => {
  if (!raw) return null;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) return null;
  return parsed;
};

const parseNonNegativePriceString = (raw: string | null): string => {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const n = Number(trimmed);
  if (!Number.isFinite(n) || n < 0) return '';
  return trimmed;
};

export function parseMarketplaceParams(
  searchParams: URLSearchParams
): MarketplaceQueryState {
  const rawSort = searchParams.get('sort') as SortOption | null;
  const parsedPage = Number.parseInt(searchParams.get('page') || '1', 10);
  const lat = parseFiniteCoord(searchParams.get('lat'), -90, 90);
  const lng = parseFiniteCoord(searchParams.get('lng'), -180, 180);
  const hasValidCoords = lat !== null && lng !== null;

  const rawRadius = searchParams.get('radius_km');
  const parsedRadius = rawRadius ? Number(rawRadius) : NaN;
  const radiusKm =
    hasValidCoords && Number.isFinite(parsedRadius) && parsedRadius > 0
      ? parsedRadius
      : null;

  const requestedSort = rawSort && VALID_SORTS.has(rawSort) ? rawSort : '-created_at';
  const sort: SortOption =
    requestedSort === 'distance' && !hasValidCoords ? '-created_at' : requestedSort;

  const rawAvailability = (searchParams.get('availability') || '').trim();
  const availability: AvailabilityFilter =
    rawAvailability === 'in_stock' || rawAvailability === 'prebook' ? rawAvailability : '';

  const rawMinRating = searchParams.get('min_rating');
  const parsedRating = rawMinRating ? Number(rawMinRating) : NaN;
  const minRating =
    Number.isFinite(parsedRating) && parsedRating >= 1 && parsedRating <= 5
      ? parsedRating
      : null;

  return {
    search: searchParams.get('search') || '',
    location: searchParams.get('location') || '',
    lat: hasValidCoords ? lat : null,
    lng: hasValidCoords ? lng : null,
    radiusKm,
    category: searchParams.get('category') || '',
    organic: searchParams.get('organic') === 'true',
    prebookable: searchParams.get('prebookable') === 'true',
    verifiedFarmer: searchParams.get('verified_farmer') === 'true',
    availability,
    minPrice: parseNonNegativePriceString(searchParams.get('min_price')),
    maxPrice: parseNonNegativePriceString(searchParams.get('max_price')),
    minRating,
    sort,
    page: Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1,
  };
}

export function mergeMarketplaceParams(
  prev: URLSearchParams,
  updates: Record<string, string | null>,
  resetPage = true
): URLSearchParams {
  const next = new URLSearchParams(prev);

  Object.entries(updates).forEach(([key, value]) => {
    if (value === null || value === '') {
      next.delete(key);
    } else {
      next.set(key, value);
    }
  });

  if (resetPage && !('page' in updates)) {
    next.delete('page');
  }

  return next;
}
