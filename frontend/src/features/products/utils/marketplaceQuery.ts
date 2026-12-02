export type SortOption = 'price' | '-price' | '-created_at' | '-views';

export const SORT_OPTIONS: { label: string; value: SortOption }[] = [
  { label: 'Newest Harvests', value: '-created_at' },
  { label: 'Price: Low to High', value: 'price' },
  { label: 'Price: High to Low', value: '-price' },
  { label: 'Most Popular', value: '-views' },
];

const VALID_SORTS = new Set<SortOption>(['price', '-price', '-created_at', '-views']);

export interface MarketplaceQueryState {
  search: string;
  category: string;
  organic: boolean;
  prebookable: boolean;
  sort: SortOption;
  page: number;
}

export function parseMarketplaceParams(
  searchParams: URLSearchParams
): MarketplaceQueryState {
  const rawSort = searchParams.get('sort') as SortOption | null;
  const parsedPage = Number.parseInt(searchParams.get('page') || '1', 10);

  return {
    search: searchParams.get('search') || '',
    category: searchParams.get('category') || '',
    organic: searchParams.get('organic') === 'true',
    prebookable: searchParams.get('prebookable') === 'true',
    sort: rawSort && VALID_SORTS.has(rawSort) ? rawSort : '-created_at',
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
