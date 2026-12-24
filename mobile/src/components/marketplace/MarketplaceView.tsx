import React, { useState, useCallback } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  TouchableOpacity,
  ScrollView,
  Keyboard,
  RefreshControl,
  Alert,
} from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import {
  AppText,
  AppHeader,
  AppEmptyState,
  AppProductCard,
  ProductCardSkeleton,
  ErrorState,
  SearchBar,
  IconButton,
} from '../ui';
import { TopBarActions } from '../navigation/TopBarActions';
import { FilterModal } from './FilterModal';
import { useRequireAuth } from '../auth/AuthGateModal';
import { useTheme } from '../../context/ThemeContext';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import { useDebounce } from '../../hooks/useDebounce';
import { fetchProducts, fetchCategories, Product } from '../../api/products';
import { normalizeApiError } from '../../api/client';
import { Leaf, PackageOpen, X, LayoutGrid, List, Calendar, Bookmark, ShieldCheck } from 'lucide-react-native';

interface MarketplaceViewProps {
  showBack?: boolean;
}

export function MarketplaceView({ showBack = false }: MarketplaceViewProps) {
  const router = useRouter();
  const params = useLocalSearchParams<{
    category?: string;
    search?: string;
    prebookable?: string;
  }>();
  const { colors, radius } = useTheme();
  const { user } = useAuth();
  const { addToCart } = useCart();
  const { t, plural } = useI18n();
  const { requireAuth, AuthGateModalComponent } = useRequireAuth();
  const isFarmer = user?.user_type === 'farmer';

  const [query, setQuery] = useState(params.search || '');
  const debouncedQuery = useDebounce(query, 350);
  const [selectedCategory, setSelectedCategory] = useState(params.category || '');
  const [organicOnly, setOrganicOnly] = useState(false);
  const [prebookableOnly, setPrebookableOnly] = useState(params.prebookable === 'true');
  const [verifiedFarmerOnly, setVerifiedFarmerOnly] = useState(false);
  const [availability, setAvailability] = useState<'' | 'in_stock' | 'prebook'>('');
  const [minPriceInput, setMinPriceInput] = useState('');
  const [maxPriceInput, setMaxPriceInput] = useState('');
  const debouncedMinPrice = useDebounce(minPriceInput, 350);
  const debouncedMaxPrice = useDebounce(maxPriceInput, 350);
  const [minRating, setMinRating] = useState<number | null>(null);
  const [sortBy, setSortBy] = useState('-created_at');
  const [locationFilter, setLocationFilter] = useState('');
  const debouncedLocation = useDebounce(locationFilter, 350);
  const [latInput, setLatInput] = useState('');
  const [lngInput, setLngInput] = useState('');
  const [radiusKm, setRadiusKm] = useState<number | null>(null);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [prevCategoryParam, setPrevCategoryParam] = useState(params.category);
  const [prevSearchParam, setPrevSearchParam] = useState(params.search);
  const [prevPrebookParam, setPrevPrebookParam] = useState(params.prebookable);

  if (params.category !== prevCategoryParam) {
    setPrevCategoryParam(params.category);
    if (params.category !== undefined) {
      setSelectedCategory(params.category);
    }
  }
  if (params.search !== prevSearchParam) {
    setPrevSearchParam(params.search);
    if (params.search !== undefined) {
      setQuery(params.search);
    }
  }
  if (params.prebookable !== prevPrebookParam) {
    setPrevPrebookParam(params.prebookable);
    if (params.prebookable === 'true') {
      setPrebookableOnly(true);
    }
  }

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: fetchCategories,
  });

  const parsedGeo = React.useMemo(() => {
    const latStr = latInput.trim();
    const lngStr = lngInput.trim();
    if (!latStr || !lngStr) return null;
    const lat = Number(latStr);
    const lng = Number(lngStr);
    if (
      !Number.isFinite(lat) ||
      lat < -90 ||
      lat > 90 ||
      !Number.isFinite(lng) ||
      lng < -180 ||
      lng > 180
    ) {
      return null;
    }
    return { lat, lng };
  }, [latInput, lngInput]);

  const effectiveSortBy = sortBy === 'distance' && !parsedGeo ? '-created_at' : sortBy;

  const parsedMinPrice = React.useMemo(() => {
    const t = debouncedMinPrice.trim();
    if (!t) return undefined;
    const n = Number(t);
    return Number.isFinite(n) && n >= 0 ? n : undefined;
  }, [debouncedMinPrice]);

  const parsedMaxPrice = React.useMemo(() => {
    const t = debouncedMaxPrice.trim();
    if (!t) return undefined;
    const n = Number(t);
    return Number.isFinite(n) && n >= 0 ? n : undefined;
  }, [debouncedMaxPrice]);

  const hasInvalidPriceRange =
    parsedMinPrice !== undefined &&
    parsedMaxPrice !== undefined &&
    parsedMinPrice > parsedMaxPrice;

  const activeFilterCount =
    (selectedCategory ? 1 : 0) +
    (organicOnly ? 1 : 0) +
    (prebookableOnly ? 1 : 0) +
    (verifiedFarmerOnly ? 1 : 0) +
    (availability ? 1 : 0) +
    (parsedMinPrice !== undefined || parsedMaxPrice !== undefined ? 1 : 0) +
    (minRating !== null ? 1 : 0) +
    (locationFilter.trim() ? 1 : 0) +
    (parsedGeo ? 1 : 0) +
    (effectiveSortBy !== '-created_at' ? 1 : 0);

  const {
    data: productsData,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isLoading,
    refetch,
    isError,
  } = useInfiniteQuery({
    queryKey: [
      'products',
      'marketplace',
      debouncedQuery,
      debouncedLocation,
      parsedGeo?.lat ?? null,
      parsedGeo?.lng ?? null,
      parsedGeo ? radiusKm : null,
      selectedCategory,
      organicOnly,
      prebookableOnly,
      verifiedFarmerOnly,
      availability,
      parsedMinPrice ?? null,
      parsedMaxPrice ?? null,
      minRating,
      effectiveSortBy,
    ],
    queryFn: ({ pageParam }) =>
      fetchProducts({
        pageParam: pageParam as string,
        search: debouncedQuery,
        location: debouncedLocation.trim() || undefined,
        lat: parsedGeo?.lat,
        lng: parsedGeo?.lng,
        radius_km: parsedGeo ? radiusKm ?? undefined : undefined,
        category__slug: selectedCategory || undefined,
        is_organic: organicOnly || undefined,
        prebookable: prebookableOnly || undefined,
        verified_farmer: verifiedFarmerOnly || undefined,
        availability: availability || undefined,
        min_price: parsedMinPrice,
        max_price: parsedMaxPrice,
        min_rating: minRating ?? undefined,
        ordering: effectiveSortBy,
      }),
    getNextPageParam: (lastPage) => lastPage.next,
    initialPageParam: 'products/products/',
    enabled: !hasInvalidPriceRange,
  });

  const products: Product[] =
    productsData?.pages.flatMap((page) => page.results) || [];
  const totalCount = productsData?.pages?.[0]?.count ?? products.length;

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  }, [refetch]);

  const handleEndReached = () => {
    if (hasNextPage && !isFetchingNextPage) {
      fetchNextPage();
    }
  };

  const handleQuickAdd = async (product: Product) => {
    if (isFarmer) return;
    if (
      !requireAuth(
        t('marketplace.addToCart'),
        t('marketplace.addToCartGateDesc')
      )
    ) {
      return;
    }
    try {
      const isPrebook = Boolean(
        !product.is_prebook_cutoff_reached &&
          (product.is_prebookable || product.market_state === 'READY_FOR_PREBOOKING')
      );
      await addToCart(product.id, Math.max(1, product.minimum_order || 1), isPrebook);
      Alert.alert(
        t('marketplace.addedToBasketTitle'),
        t('marketplace.addedToBasketMsg', { name: product.name })
      );
    } catch (err: unknown) {
      Alert.alert(
        t('marketplace.cartNoticeTitle'),
        normalizeApiError(err, t('marketplace.addToCartFail'))
      );
    }
  };

  const clearAllFilters = () => {
    setSelectedCategory('');
    setOrganicOnly(false);
    setPrebookableOnly(false);
    setVerifiedFarmerOnly(false);
    setAvailability('');
    setMinPriceInput('');
    setMaxPriceInput('');
    setMinRating(null);
    setLocationFilter('');
    setLatInput('');
    setLngInput('');
    setRadiusKm(null);
    setSortBy('-created_at');
    setQuery('');
  };

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: colors.background.main },
      ]}
    >
      <AppHeader
        title={t('nav.marketplace')}
        subtitle={t('marketplace.subtitle')}
        showBack={showBack}
        showDivider={false}
        includeSafeTop
        rightActions={<TopBarActions showCart={!isFarmer} showNotifications />}
      />

      {/* Search & Controls */}
      <View
        style={[
          styles.controlsHeader,
          {
            backgroundColor: colors.background.surface,
            borderBottomColor: colors.border.subtle,
          },
        ]}
      >
        <View style={styles.searchRow}>
          <View style={{ flex: 1 }}>
            <SearchBar
              value={query}
              onChangeText={setQuery}
              placeholder={t('marketplace.searchPlaceholderMobile')}
              onFilterPress={() => setIsFilterModalOpen(true)}
              activeFilterCount={activeFilterCount}
            />
          </View>

          <IconButton
            icon={
              viewMode === 'grid' ? (
                <List size={18} color={colors.text.primary} />
              ) : (
                <LayoutGrid size={18} color={colors.text.primary} />
              )
            }
            variant="container"
            size={46}
            onPress={() =>
              setViewMode((prev) => (prev === 'grid' ? 'list' : 'grid'))
            }
            accessibilityLabel={
              viewMode === 'grid'
                ? t('marketplace.switchToListAria')
                : t('marketplace.switchToGridAria')
            }
          />
          {!isFarmer ? (
            <IconButton
              icon={<Bookmark size={18} color={colors.brand.text} />}
              variant="container"
              size={46}
              onPress={() => {
                if (
                  !requireAuth(
                    t('marketplace.savedGateTitle'),
                    t('marketplace.savedGateDesc')
                  )
                ) {
                  return;
                }
                router.push('/saved' as Href);
              }}
              accessibilityLabel={t('marketplace.savedShortcutAria')}
            />
          ) : null}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryPillsScroll}
        >
          <TouchableOpacity
            style={[
              styles.pill,
              {
                borderRadius: radius.pill,
                backgroundColor:
                  activeFilterCount === 0
                    ? colors.semantic.primaryContainer
                    : colors.background.container,
                borderColor:
                  activeFilterCount === 0
                    ? colors.brand.primary
                    : colors.border.subtle,
              },
            ]}
            onPress={clearAllFilters}
            activeOpacity={0.75}
          >
            <AppText
              variant="caption"
              weight={activeFilterCount === 0 ? 'bold' : 'medium'}
              color={
                activeFilterCount === 0
                  ? colors.semantic.onPrimaryContainer
                  : colors.text.secondary
              }
            >
              {t('marketplace.allProduce')}
            </AppText>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.pill,
              {
                borderRadius: radius.pill,
                backgroundColor: organicOnly
                  ? colors.semantic.primaryContainer
                  : colors.background.container,
                borderColor: organicOnly
                  ? colors.brand.primary
                  : colors.border.subtle,
              },
            ]}
            onPress={() => setOrganicOnly(!organicOnly)}
            activeOpacity={0.75}
          >
            <Leaf
              size={12}
              color={
                organicOnly
                  ? colors.semantic.onPrimaryContainer
                  : colors.status.successText
              }
              style={{ marginRight: 5 }}
            />
            <AppText
              variant="caption"
              weight={organicOnly ? 'bold' : 'medium'}
              color={
                organicOnly
                  ? colors.semantic.onPrimaryContainer
                  : colors.text.secondary
              }
            >
              {t('marketplace.organic')}
            </AppText>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.pill,
              {
                borderRadius: radius.pill,
                backgroundColor: verifiedFarmerOnly
                  ? colors.semantic.primaryContainer
                  : colors.background.container,
                borderColor: verifiedFarmerOnly
                  ? colors.brand.primary
                  : colors.border.subtle,
              },
            ]}
            onPress={() => setVerifiedFarmerOnly(!verifiedFarmerOnly)}
            activeOpacity={0.75}
          >
            <ShieldCheck
              size={12}
              color={
                verifiedFarmerOnly
                  ? colors.semantic.onPrimaryContainer
                  : colors.brand.text
              }
              style={{ marginRight: 5 }}
            />
            <AppText
              variant="caption"
              weight={verifiedFarmerOnly ? 'bold' : 'medium'}
              color={
                verifiedFarmerOnly
                  ? colors.semantic.onPrimaryContainer
                  : colors.text.secondary
              }
            >
              {t('marketplace.verified')}
            </AppText>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.pill,
              {
                borderRadius: radius.pill,
                backgroundColor: prebookableOnly
                  ? colors.status.infoMuted
                  : colors.background.container,
                borderColor: prebookableOnly
                  ? colors.status.info
                  : colors.border.subtle,
              },
            ]}
            onPress={() => setPrebookableOnly(!prebookableOnly)}
            activeOpacity={0.75}
          >
            <Calendar
              size={12}
              color={
                prebookableOnly ? colors.status.infoText : colors.text.secondary
              }
              style={{ marginRight: 5 }}
            />
            <AppText
              variant="caption"
              weight={prebookableOnly ? 'bold' : 'medium'}
              color={
                prebookableOnly ? colors.status.infoText : colors.text.secondary
              }
            >
              {t('marketplace.preBook')}
            </AppText>
          </TouchableOpacity>

          {categories.map((cat) => {
            const isSelected = selectedCategory === cat.slug;
            return (
              <TouchableOpacity
                key={cat.id}
                style={[
                  styles.pill,
                  {
                    borderRadius: radius.pill,
                    backgroundColor: isSelected
                      ? colors.semantic.primaryContainer
                      : colors.background.container,
                    borderColor: isSelected
                      ? colors.brand.primary
                      : colors.border.subtle,
                  },
                ]}
                onPress={() => setSelectedCategory(isSelected ? '' : cat.slug)}
                activeOpacity={0.75}
              >
                <AppText
                  variant="caption"
                  weight={isSelected ? 'bold' : 'medium'}
                  color={
                    isSelected
                      ? colors.semantic.onPrimaryContainer
                      : colors.text.secondary
                  }
                >
                  {cat.name}
                </AppText>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {(organicOnly || prebookableOnly || selectedCategory) && (
          <View style={styles.activeFiltersRow}>
            {organicOnly && (
              <TouchableOpacity
                style={[
                  styles.activeTag,
                  {
                    borderRadius: radius.pill,
                    backgroundColor: colors.semantic.primaryContainer,
                  },
                ]}
                onPress={() => setOrganicOnly(false)}
              >
                <AppText
                  variant="label"
                  weight="bold"
                  color={colors.semantic.onPrimaryContainer}
                >
                  {t('marketplace.organicOnly')}
                </AppText>
                <X
                  size={12}
                  color={colors.semantic.onPrimaryContainer}
                  style={{ marginLeft: 4 }}
                />
              </TouchableOpacity>
            )}
            {prebookableOnly && (
              <TouchableOpacity
                style={[
                  styles.activeTag,
                  {
                    borderRadius: radius.pill,
                    backgroundColor: colors.status.infoMuted,
                  },
                ]}
                onPress={() => setPrebookableOnly(false)}
              >
                <AppText
                  variant="label"
                  weight="bold"
                  color={colors.status.infoText}
                >
                  {t('marketplace.prebookable')}
                </AppText>
                <X
                  size={12}
                  color={colors.status.infoText}
                  style={{ marginLeft: 4 }}
                />
              </TouchableOpacity>
            )}
            {selectedCategory && (
              <TouchableOpacity
                style={[
                  styles.activeTag,
                  {
                    borderRadius: radius.pill,
                    backgroundColor: colors.semantic.primaryContainer,
                  },
                ]}
                onPress={() => setSelectedCategory('')}
              >
                <AppText
                  variant="label"
                  weight="bold"
                  color={colors.semantic.onPrimaryContainer}
                >
                  {categories.find((c) => c.slug === selectedCategory)?.name ||
                    selectedCategory}
                </AppText>
                <X
                  size={12}
                  color={colors.semantic.onPrimaryContainer}
                  style={{ marginLeft: 4 }}
                />
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>

      {/* Main Results */}
      {hasInvalidPriceRange ? (
        <ErrorState
          title={t('marketplace.invalidPriceTitle')}
          description={t('marketplace.invalidPriceShort')}
          onRetry={clearAllFilters}
          retryLabel={t('marketplace.resetFilters')}
        />
      ) : isLoading ? (
        <View style={styles.listContainer}>
          {[1, 2, 3, 4].map((i) => (
            <ProductCardSkeleton key={i} layout="horizontal" />
          ))}
        </View>
      ) : isError ? (
        <ErrorState
          title={t('marketplace.loadErrorMobileTitle')}
          description={t('marketplace.loadErrorMobileDesc')}
          onRetry={refetch}
        />
      ) : products.length === 0 ? (
        <AppEmptyState
          title={t('marketplace.emptyMobileTitle')}
          description={
            query || activeFilterCount > 0
              ? t('marketplace.emptyFilteredMobile')
              : t('marketplace.emptyNoneMobile')
          }
          icon={<PackageOpen size={42} color={colors.brand.primary} />}
          actionTitle={activeFilterCount > 0 || query ? t('marketplace.clearFilters') : t('common.refresh')}
          onAction={activeFilterCount > 0 || query ? clearAllFilters : onRefresh}
        />
      ) : (
        <FlatList
          key={viewMode}
          data={products}
          numColumns={viewMode === 'grid' ? 2 : 1}
          keyExtractor={(item) => item.id.toString()}
          columnWrapperStyle={
            viewMode === 'grid' ? styles.gridRow : undefined
          }
          ListHeaderComponent={
            <View style={styles.resultsHeader}>
              <AppText variant="bodySmall" weight="bold">
                {query ? t('marketplace.resultsForQuery', { query }) : t('marketplace.directFarmProduce')}
              </AppText>
              <AppText variant="caption" color={colors.text.muted} tabularNums>
                {plural('marketplace.listingCount', totalCount)}
              </AppText>
            </View>
          }
          renderItem={({ item }) => (
            <AppProductCard
              product={item}
              layout={viewMode === 'grid' ? 'grid' : 'horizontal'}
              onPress={(prod) => router.push(`/product/${prod.id}` as any)}
              onQuickAdd={!isFarmer ? handleQuickAdd : undefined}
            />
          )}
          contentContainerStyle={styles.listContainer}
          keyboardShouldPersistTaps="handled"
          onEndReached={handleEndReached}
          onEndReachedThreshold={0.45}
          onScrollBeginDrag={Keyboard.dismiss}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[colors.brand.primary]}
              tintColor={colors.brand.primary}
            />
          }
          ListFooterComponent={
            isFetchingNextPage ? (
              <ActivityIndicator
                size="small"
                color={colors.brand.primary}
                style={{ padding: 16 }}
              />
            ) : null
          }
        />
      )}

        <FilterModal
        visible={isFilterModalOpen}
        onClose={() => setIsFilterModalOpen(false)}
        categories={categories}
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
        organicOnly={organicOnly}
        onToggleOrganic={setOrganicOnly}
        prebookableOnly={prebookableOnly}
        onTogglePrebookable={setPrebookableOnly}
        verifiedFarmerOnly={verifiedFarmerOnly}
        onToggleVerifiedFarmer={setVerifiedFarmerOnly}
        availability={availability}
        onSelectAvailability={setAvailability}
        minPrice={minPriceInput}
        maxPrice={maxPriceInput}
        onChangeMinPrice={setMinPriceInput}
        onChangeMaxPrice={setMaxPriceInput}
        minRating={minRating}
        onSelectMinRating={setMinRating}
        locationFilter={locationFilter}
        onChangeLocationFilter={setLocationFilter}
        latInput={latInput}
        lngInput={lngInput}
        onChangeLatInput={setLatInput}
        onChangeLngInput={setLngInput}
        radiusKm={radiusKm}
        onSelectRadiusKm={setRadiusKm}
        hasValidCoords={Boolean(parsedGeo)}
        sortBy={effectiveSortBy}
        onSelectSort={setSortBy}
        onClearFilters={clearAllFilters}
        activeFilterCount={activeFilterCount}
      />

      {AuthGateModalComponent}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  controlsHeader: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
    borderBottomWidth: 1,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  categoryPillsScroll: {
    paddingVertical: 4,
    gap: 8,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderWidth: 1,
  },
  activeFiltersRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingTop: 6,
  },
  activeTag: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  resultsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 12,
  },
  listContainer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 40,
    flexGrow: 1,
  },
  gridRow: {
    gap: 10,
    marginBottom: 10,
  },
});
