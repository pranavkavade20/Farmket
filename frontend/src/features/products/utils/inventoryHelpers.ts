import { translateActive, type TranslateFn } from '../../../i18n/I18nContext.tsx';
import { parseNumericValue } from '../../../lib/utils/format.ts';
import type { Product, ProductImage } from '../../../types/index.ts';

export const BACKEND_DEFAULT_PAGE_SIZE = 10;
export const LOW_STOCK_THRESHOLD = 10;

export type InventorySortOption = '-created_at' | 'price' | '-price' | '-views';
export type InventoryFilterStatus =
  | 'all'
  | 'active'
  | 'inactive'
  | 'low_stock'
  | 'out_of_stock'
  | 'prebookable'
  | 'organic';

export const PRODUCT_SORT_OPTIONS: ReadonlyArray<{
  value: InventorySortOption;
  label: string;
}> = [
  { value: '-created_at', label: 'Newest First' },
  { value: 'price', label: 'Price: Low to High' },
  { value: '-price', label: 'Price: High to Low' },
  { value: '-views', label: 'Most Viewed' },
];

export function getProductSortOptions(
  t: TranslateFn = translateActive
): ReadonlyArray<{ value: InventorySortOption; label: string }> {
  return [
    { value: '-created_at', label: t('inventory.sortNewest', 'Newest First') },
    { value: 'price', label: t('inventory.sortPriceLow', 'Price: Low to High') },
    { value: '-price', label: t('inventory.sortPriceHigh', 'Price: High to Low') },
    { value: '-views', label: t('inventory.sortMostViewed', 'Most Viewed') },
  ];
}

export interface InventoryKpis {
  total: number;
  active: number;
  inactive: number;
  lowStock: number;
  outOfStock: number;
  prebookable: number;
  organic: number;
  inventoryValue: number;
}

export interface InventoryFilterCounts {
  all: number;
  active: number;
  inactive: number;
  low_stock: number;
  out_of_stock: number;
  prebookable: number;
  organic: number;
}

export interface InventoryPaginationMeta {
  currentPage: number;
  totalCount: number;
  pageSize: number;
  totalPages: number;
  rangeStart: number;
  rangeEnd: number;
}

export function getPrimaryProductImage(
  product: Pick<Product, 'images'> | null | undefined
): ProductImage | null {
  if (!product?.images || product.images.length === 0) return null;
  return product.images.find((image) => image.is_primary) ?? product.images[0] ?? null;
}

export function isLowStockProduct(
  product: Pick<Product, 'stock_quantity' | 'low_stock_threshold' | 'is_low_stock'>
): boolean {
  if (typeof product.is_low_stock === 'boolean') return product.is_low_stock;
  const threshold =
    typeof product.low_stock_threshold === 'number'
      ? product.low_stock_threshold
      : LOW_STOCK_THRESHOLD;
  return product.stock_quantity > 0 && product.stock_quantity <= threshold;
}

export function filterInventoryProducts(
  products: Product[],
  filterStatus: InventoryFilterStatus
): Product[] {
  switch (filterStatus) {
    case 'active':
      return products.filter((p) => p.is_available && p.stock_quantity > 0);
    case 'inactive':
      return products.filter((p) => !p.is_available);
    case 'low_stock':
      return products.filter((p) => isLowStockProduct(p));
    case 'out_of_stock':
      return products.filter((p) => p.stock_quantity === 0);
    case 'prebookable':
      return products.filter((p) => p.is_prebookable);
    case 'organic':
      return products.filter((p) => p.is_organic);
    default:
      return products;
  }
}

export function computeInventoryKpis(
  products: Product[],
  serverTotalCount?: number
): InventoryKpis {
  let active = 0;
  let inactive = 0;
  let lowStock = 0;
  let outOfStock = 0;
  let prebookable = 0;
  let organic = 0;
  let inventoryValue = 0;

  for (const product of products) {
    if (product.is_available && product.stock_quantity > 0) active += 1;
    if (!product.is_available) inactive += 1;
    if (isLowStockProduct(product)) lowStock += 1;
    if (product.stock_quantity === 0) outOfStock += 1;
    if (product.is_prebookable) prebookable += 1;
    if (product.is_organic) organic += 1;
    inventoryValue += parseNumericValue(product.price) * Math.max(0, product.stock_quantity);
  }

  return {
    total: serverTotalCount ?? products.length,
    active,
    inactive,
    lowStock,
    outOfStock,
    prebookable,
    organic,
    inventoryValue,
  };
}

export function countInventoryByStatus(
  products: Product[],
  serverTotalCount?: number
): InventoryFilterCounts {
  const kpis = computeInventoryKpis(products, serverTotalCount);
  return {
    all: kpis.total,
    active: kpis.active,
    inactive: kpis.inactive,
    low_stock: kpis.lowStock,
    out_of_stock: kpis.outOfStock,
    prebookable: kpis.prebookable,
    organic: kpis.organic,
  };
}

/**
 * Derives backend-accurate pagination bounds from DRF response metadata (`count`, `next`, `previous`)
 * without assuming a fixed hard-coded page size blindly on edge pages.
 */
export function derivePaginationMeta(params: {
  count: number;
  resultsLength: number;
  currentPage: number;
  hasNext: boolean;
  hasPrevious: boolean;
  defaultPageSize?: number;
}): InventoryPaginationMeta {
  const {
    count,
    resultsLength,
    currentPage,
    hasNext,
    hasPrevious,
    defaultPageSize = BACKEND_DEFAULT_PAGE_SIZE,
  } = params;

  const safePage = Math.max(1, Math.floor(currentPage) || 1);
  const safeCount = Math.max(0, Math.floor(count) || 0);
  const safeLen = Math.max(0, Math.floor(resultsLength) || 0);
  const fallbackSize = Math.max(1, defaultPageSize);

  let pageSize = fallbackSize;
  if (hasNext && safeLen > 0) {
    pageSize = safeLen;
  } else if (!hasNext && safePage > 1 && safeCount > safeLen) {
    const inferred = (safeCount - safeLen) / (safePage - 1);
    pageSize = Number.isInteger(inferred) && inferred > 0 ? inferred : Math.max(fallbackSize, safeLen);
  } else if (!hasNext && !hasPrevious && safeLen > fallbackSize) {
    pageSize = safeLen;
  }

  let totalPages: number;
  if (!hasNext && safePage === 1) {
    totalPages = 1;
  } else if (!hasNext && hasPrevious) {
    totalPages = safePage;
  } else {
    totalPages = Math.max(safePage + (hasNext ? 1 : 0), Math.ceil(safeCount / pageSize));
  }

  const rangeStart = safeCount === 0 || safeLen === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const rangeEnd =
    safeCount === 0 || safeLen === 0 ? 0 : Math.min(safeCount, rangeStart + safeLen - 1);

  return {
    currentPage: safePage,
    totalCount: safeCount,
    pageSize,
    totalPages,
    rangeStart,
    rangeEnd,
  };
}
