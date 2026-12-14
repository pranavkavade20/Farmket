import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Clock,
  Copy,
  Edit3,
  Eye,
  Leaf,
  Package,
  PlusCircle,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react-native';
import {
  deleteProduct,
  duplicateProduct,
  fetchInventoryHistory,
  fetchProducts,
  InventoryAdjustment,
  Product,
  quickRestockProduct,
  updateProduct,
} from '../../api/products';
import { TopBarActions } from '../../components/navigation/TopBarActions';
import {
  AppBadge,
  AppCard,
  AppHeader,
  AppInput,
  AppText,
  BottomSheet,
  ConfirmationDialog,
  EmptyState,
  ErrorState,
  IconButton,
  LoadingState,
  PrimaryButton,
  SearchBar,
  SecondaryButton,
} from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { formatCurrency } from '../../utils/format';

type ProductFilter = 'all' | 'active' | 'hidden' | 'low_stock' | 'organic';

export default function FarmerProductsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { colors, radius } = useTheme();
  const { user } = useAuth();

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<ProductFilter>('all');
  const [togglingSlug, setTogglingSlug] = useState<string | null>(null);

  const [quickEditTarget, setQuickEditTarget] = useState<Product | null>(null);
  const [editPrice, setEditPrice] = useState('');
  const [editStock, setEditStock] = useState('');
  const [savingQuickEdit, setSavingQuickEdit] = useState(false);

  const [restockTarget, setRestockTarget] = useState<Product | null>(null);
  const [restockQty, setRestockQty] = useState('10');
  const [restockLotCode, setRestockLotCode] = useState('');
  const [savingRestock, setSavingRestock] = useState(false);

  const [historyTarget, setHistoryTarget] = useState<Product | null>(null);
  const [duplicatingSlug, setDuplicatingSlug] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const isFarmer = user?.user_type === 'farmer';

  const {
    data: productsRes,
    isLoading,
    isError,
    refetch,
    isRefetching,
  } = useQuery({
    queryKey: ['farmer-products', user?.id],
    queryFn: () => fetchProducts({ farmer: user?.id, limit: 100 }),
    enabled: Boolean(user && isFarmer),
  });

  const products = useMemo(() => productsRes?.results ?? [], [productsRes]);

  const isProductLowStock = (prod: Product) => {
    if (typeof prod.is_low_stock === 'boolean') return prod.is_low_stock;
    const threshold = Number(prod.low_stock_threshold ?? 5);
    return Number(prod.stock_quantity || 0) <= threshold;
  };

  const counts = useMemo(() => {
    const active = products.filter((p) => p.is_available).length;
    const hidden = products.filter((p) => !p.is_available).length;
    const lowStock = products.filter(isProductLowStock).length;
    const organic = products.filter((p) => p.is_organic).length;
    return { total: products.length, active, hidden, lowStock, organic };
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((prod) => {
      if (filter === 'active' && !prod.is_available) return false;
      if (filter === 'hidden' && prod.is_available) return false;
      if (filter === 'low_stock' && !isProductLowStock(prod)) return false;
      if (filter === 'organic' && !prod.is_organic) return false;
      if (!q) return true;
      return (
        prod.name.toLowerCase().includes(q) ||
        (prod.category_name || '').toLowerCase().includes(q) ||
        (prod.harvest_lot_code || '').toLowerCase().includes(q)
      );
    });
  }, [products, filter, search]);

  const { data: historyEntries = [], isLoading: historyLoading } = useQuery<InventoryAdjustment[]>({
    queryKey: ['inventory-history', historyTarget?.slug],
    queryFn: () => fetchInventoryHistory(historyTarget!.slug),
    enabled: Boolean(historyTarget),
  });

  const invalidateInventory = async () => {
    await queryClient.invalidateQueries({ queryKey: ['farmer-products'] });
    await queryClient.invalidateQueries({ queryKey: ['farmer-products-preview'] });
    await queryClient.invalidateQueries({ queryKey: ['products'] });
  };

  const handleToggleAvailable = async (prod: Product, nextVal: boolean) => {
    setActionError(null);
    setTogglingSlug(prod.slug);
    try {
      await updateProduct(prod.slug, { is_available: nextVal });
      await invalidateInventory();
    } catch {
      setActionError(`Unable to update availability for ${prod.name}.`);
    } finally {
      setTogglingSlug(null);
    }
  };

  const openQuickEdit = (prod: Product) => {
    setActionError(null);
    setQuickEditTarget(prod);
    setEditPrice(String(prod.price ?? ''));
    setEditStock(String(prod.stock_quantity ?? 0));
  };

  const handleSaveQuickEdit = async () => {
    if (!quickEditTarget) return;
    const priceNum = Number(editPrice);
    const stockNum = Number(editStock);
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      setActionError('Please enter a valid price above 0.');
      return;
    }
    if (!Number.isFinite(stockNum) || stockNum < 0) {
      setActionError('Stock quantity cannot be negative.');
      return;
    }

    setSavingQuickEdit(true);
    setActionError(null);
    try {
      await updateProduct(quickEditTarget.slug, {
        price: priceNum,
        stock_quantity: Math.floor(stockNum),
      });
      setQuickEditTarget(null);
      await invalidateInventory();
    } catch {
      setActionError('Could not save produce changes.');
    } finally {
      setSavingQuickEdit(false);
    }
  };

  const openRestock = (prod: Product) => {
    setActionError(null);
    setRestockTarget(prod);
    setRestockQty('10');
    setRestockLotCode(prod.harvest_lot_code || '');
  };

  const handleSaveRestock = async () => {
    if (!restockTarget) return;
    const qtyNum = Number(restockQty);
    if (!Number.isInteger(qtyNum) || qtyNum < 1) {
      setActionError('Enter a whole number of at least 1 unit to add.');
      return;
    }
    setSavingRestock(true);
    setActionError(null);
    try {
      await quickRestockProduct(restockTarget.slug, {
        add_quantity: qtyNum,
        harvest_lot_code: restockLotCode.trim(),
        reason: 'quick_restock',
      });
      setRestockTarget(null);
      await invalidateInventory();
    } catch {
      setActionError('Could not complete quick restock.');
    } finally {
      setSavingRestock(false);
    }
  };

  const handleDuplicate = async (prod: Product) => {
    setActionError(null);
    setDuplicatingSlug(prod.slug);
    try {
      await duplicateProduct(prod.slug);
      await invalidateInventory();
    } catch {
      setActionError(`Could not duplicate "${prod.name}".`);
    } finally {
      setDuplicatingSlug(null);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setActionError(null);
    try {
      await deleteProduct(deleteTarget.slug);
      setDeleteTarget(null);
      await invalidateInventory();
    } catch {
      setActionError('Could not delete product listing.');
    } finally {
      setDeleting(false);
    }
  };

  if (!user || !isFarmer) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background.main }]}>
        <AppHeader title="My Products" includeSafeTop />
        <EmptyState
          icon={<Package size={36} color={colors.brand.text} />}
          title="Farmer Inventory Only"
          description="Sign in as a Farmer to manage farm listings and stock."
          actionTitle={user ? 'Back to Home' : 'Sign In'}
          onAction={() => router.replace(user ? '/(tabs)' : '/(auth)/login')}
        />
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background.main }]}>
      <AppHeader
        title="My Products"
        subtitle={`${counts.active} live • ${counts.total} total listings`}
        includeSafeTop
        rightActions={
          <TopBarActions
            showCart={false}
            showNotifications
            onAddPress={() => router.push('/farmer/product-form')}
            addAccessibilityLabel="Add new product"
          />
        }
      />

      {isLoading && products.length === 0 ? (
        <LoadingState message="Loading your farm inventory..." />
      ) : (
        <FlatList<Product>
          data={filteredProducts}
          keyExtractor={(item) => String(item.id)}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: Math.max(insets.bottom, 16) + 92 },
          ]}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={refetch}
              tintColor={colors.brand.primary}
            />
          }
          ListHeaderComponent={
            <View style={styles.headerControls}>
              {actionError ? (
                <View
                  style={[
                    styles.errorBanner,
                    {
                      backgroundColor: colors.status.dangerMuted,
                      borderColor: colors.status.danger,
                      borderRadius: radius.md,
                    },
                  ]}
                >
                  <AppText variant="bodySmall" color={colors.status.dangerText}>
                    {actionError}
                  </AppText>
                </View>
              ) : null}

              {/* 4 Compact KPI Tiles */}
              <View style={styles.kpiRow}>
                <AppCard variant="elevated" padding="sm" style={styles.kpiCell}>
                  <AppText variant="h3" weight="bold" tabularNums>
                    {counts.total}
                  </AppText>
                  <AppText variant="caption" color={colors.text.muted}>
                    Total
                  </AppText>
                </AppCard>
                <AppCard variant="elevated" padding="sm" style={styles.kpiCell}>
                  <AppText variant="h3" weight="bold" color={colors.brand.text} tabularNums>
                    {counts.active}
                  </AppText>
                  <AppText variant="caption" color={colors.text.muted}>
                    Live
                  </AppText>
                </AppCard>
                <AppCard variant="elevated" padding="sm" style={styles.kpiCell}>
                  <AppText variant="h3" weight="bold" color={colors.status.warningText} tabularNums>
                    {counts.lowStock}
                  </AppText>
                  <AppText variant="caption" color={colors.text.muted}>
                    Low Stock
                  </AppText>
                </AppCard>
                <AppCard variant="elevated" padding="sm" style={styles.kpiCell}>
                  <AppText variant="h3" weight="bold" color={colors.text.secondary} tabularNums>
                    {counts.hidden}
                  </AppText>
                  <AppText variant="caption" color={colors.text.muted}>
                    Hidden
                  </AppText>
                </AppCard>
              </View>

              <SearchBar
                value={search}
                onChangeText={setSearch}
                placeholder="Search produce name or category..."
              />

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipsRow}
              >
                {(
                  [
                    { id: 'all', label: `All (${counts.total})` },
                    { id: 'active', label: `Active (${counts.active})` },
                    { id: 'hidden', label: `Hidden (${counts.hidden})` },
                    { id: 'low_stock', label: `Low Stock (${counts.lowStock})` },
                    { id: 'organic', label: `Organic (${counts.organic})` },
                  ] as { id: ProductFilter; label: string }[]
                ).map((tab) => {
                  const active = filter === tab.id;
                  return (
                    <TouchableOpacity
                      key={tab.id}
                      onPress={() => setFilter(tab.id)}
                      style={[
                        styles.chip,
                        {
                          borderRadius: radius.full,
                          backgroundColor: active
                            ? colors.brand.primary
                            : colors.background.surface,
                          borderColor: active
                            ? colors.brand.primary
                            : colors.border.subtle,
                        },
                      ]}
                    >
                      <AppText
                        variant="label"
                        weight="semibold"
                        color={active ? colors.text.onPrimary : colors.text.secondary}
                      >
                        {tab.label}
                      </AppText>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          }
          renderItem={({ item }) => {
            const img =
              item.images?.find((i) => i.is_primary)?.image ||
              item.images?.[0]?.image;
            const lowStock = isProductLowStock(item);
            const busyToggle = togglingSlug === item.slug || duplicatingSlug === item.slug;

            return (
              <AppCard variant="elevated" padding="md" style={styles.prodCard}>
                <View style={styles.prodTop}>
                  <TouchableOpacity
                    onPress={() => router.push(`/product/${item.slug}`)}
                    style={[
                      styles.thumb,
                      {
                        backgroundColor: colors.background.elevated,
                        borderColor: colors.border.subtle,
                        borderRadius: radius.lg,
                      },
                    ]}
                  >
                    {img ? (
                      <Image source={{ uri: img }} style={styles.thumbImg} resizeMode="cover" />
                    ) : (
                      <Leaf size={24} color={colors.brand.text} />
                    )}
                  </TouchableOpacity>

                  <View style={styles.prodMeta}>
                    <View style={styles.prodTitleRow}>
                      <AppText
                        variant="bodyLarge"
                        weight="bold"
                        numberOfLines={1}
                        style={styles.flexOne}
                        onPress={() => router.push(`/product/${item.slug}`)}
                      >
                        {item.name}
                      </AppText>
                      <Switch
                        value={Boolean(item.is_available)}
                        disabled={busyToggle}
                        onValueChange={(next) => handleToggleAvailable(item, next)}
                        trackColor={{
                          false: colors.border.strong,
                          true: colors.brand.primary,
                        }}
                        thumbColor={colors.background.surface}
                      />
                    </View>

                    <View style={styles.priceStockRow}>
                      <AppText variant="body" weight="bold" color={colors.brand.text} tabularNums>
                        {formatCurrency(item.price)} / {item.unit}
                      </AppText>
                      <AppText
                        variant="caption"
                        color={lowStock ? colors.status.warningText : colors.text.secondary}
                        weight={lowStock ? 'bold' : 'normal'}
                      >
                        Stock: {item.stock_quantity} {item.unit}
                      </AppText>
                    </View>

                    <View style={styles.badgesLine}>
                      {item.category_name ? (
                        <AppBadge label={item.category_name} variant="neutral" size="xs" />
                      ) : null}
                      {item.is_organic ? (
                        <AppBadge label="Organic" variant="organic" size="xs" />
                      ) : null}
                      <AppBadge
                        label={item.is_available ? 'Visible' : 'Paused'}
                        variant={item.is_available ? 'success' : 'warning'}
                        size="xs"
                      />
                      {item.harvest_lot_code ? (
                        <AppBadge label={`Lot ${item.harvest_lot_code}`} variant="neutral" size="xs" />
                      ) : null}
                      {item.shelf_life_days ? (
                        <AppBadge label={`${item.shelf_life_days}d shelf`} variant="neutral" size="xs" />
                      ) : null}
                      {typeof item.views === 'number' ? (
                        <View style={styles.viewCount}>
                          <Eye size={12} color={colors.text.muted} />
                          <AppText variant="caption" color={colors.text.muted} tabularNums>
                            {item.views}
                          </AppText>
                        </View>
                      ) : null}
                    </View>
                  </View>
                </View>

                <View
                  style={[
                    styles.actionsSection,
                    { borderTopColor: colors.border.subtle },
                  ]}
                >
                  <View style={styles.primaryActionsRow}>
                    <SecondaryButton
                      title="Quick Edit"
                      size="sm"
                      leftIcon={<SlidersHorizontal size={14} color={colors.brand.text} />}
                      onPress={() => openQuickEdit(item)}
                      style={styles.flexOne}
                    />
                    <PrimaryButton
                      title="Full Edit"
                      size="sm"
                      leftIcon={<Edit3 size={14} color={colors.text.onPrimary} />}
                      onPress={() => router.push(`/farmer/product-form?slug=${item.slug}`)}
                      style={styles.flexOne}
                    />
                  </View>

                  <View style={styles.utilityActionsRow}>
                    <View style={styles.utilityActionsLeft}>
                      <IconButton
                        icon={<PlusCircle size={17} color={colors.brand.text} />}
                        variant="container"
                        size={38}
                        accessibilityLabel={`Quick restock ${item.name}`}
                        onPress={() => openRestock(item)}
                      />
                      <IconButton
                        icon={<Copy size={16} color={colors.text.secondary} />}
                        variant="container"
                        size={38}
                        disabled={busyToggle}
                        accessibilityLabel={`Duplicate ${item.name}`}
                        onPress={() => handleDuplicate(item)}
                      />
                      <IconButton
                        icon={<Clock size={16} color={colors.text.secondary} />}
                        variant="container"
                        size={38}
                        accessibilityLabel={`Inventory history for ${item.name}`}
                        onPress={() => setHistoryTarget(item)}
                      />
                    </View>
                    <IconButton
                      icon={<Trash2 size={17} color={colors.status.danger} />}
                      variant="container"
                      size={38}
                      accessibilityLabel={`Delete ${item.name}`}
                      onPress={() => setDeleteTarget(item)}
                    />
                  </View>
                </View>
              </AppCard>
            );
          }}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          ListEmptyComponent={
            isError ? (
              <ErrorState
                title="Could not load products"
                description="Please check your connection and try again."
                onRetry={() => refetch()}
                retrying={isRefetching}
              />
            ) : (
              <EmptyState
                icon={<Package size={36} color={colors.brand.text} />}
                title={
                  search || filter !== 'all'
                    ? 'No matching produce listings'
                    : 'List your first farm harvest'
                }
                description={
                  search || filter !== 'all'
                    ? 'Try clearing your search filter.'
                    : 'Add seasonal vegetables, fruits, or grains for nearby buyers to order or pre-book.'
                }
                actionTitle={search || filter !== 'all' ? 'Clear Filters' : 'Add Product'}
                onAction={() => {
                  if (search || filter !== 'all') {
                    setSearch('');
                    setFilter('all');
                  } else {
                    router.push('/farmer/product-form');
                  }
                }}
              />
            )
          }
        />
      )}

      {/* Quick Price & Stock Edit Sheet */}
      <BottomSheet
        visible={Boolean(quickEditTarget)}
        onClose={() => setQuickEditTarget(null)}
        title={`Quick Edit: ${quickEditTarget?.name || ''}`}
        subtitle={`Unit: per ${quickEditTarget?.unit || 'kg'}`}
      >
        <View style={styles.sheetForm}>
          <AppInput
            label={`Price (₹ per ${quickEditTarget?.unit || 'unit'})`}
            value={editPrice}
            onChangeText={setEditPrice}
            keyboardType="decimal-pad"
            placeholder="0.00"
          />
          <AppInput
            label={`Stock Quantity (${quickEditTarget?.unit || 'units'})`}
            value={editStock}
            onChangeText={setEditStock}
            keyboardType="number-pad"
            placeholder="0"
          />
          <PrimaryButton
            title="Save Changes"
            loading={savingQuickEdit}
            onPress={handleSaveQuickEdit}
            fullWidth
          />
        </View>
      </BottomSheet>

      {/* Quick Restock Sheet */}
      <BottomSheet
        visible={Boolean(restockTarget)}
        onClose={() => setRestockTarget(null)}
        title={`Quick Restock: ${restockTarget?.name || ''}`}
        subtitle={`Current stock: ${restockTarget?.stock_quantity ?? 0} ${restockTarget?.unit || 'kg'}`}
      >
        <View style={styles.sheetForm}>
          <AppInput
            label={`Quantity to Add (${restockTarget?.unit || 'units'})`}
            value={restockQty}
            onChangeText={setRestockQty}
            keyboardType="number-pad"
            placeholder="10"
          />
          <AppInput
            label="Harvest Lot Code (optional)"
            value={restockLotCode}
            onChangeText={setRestockLotCode}
            placeholder="e.g., LOT-2026-A2"
          />
          <PrimaryButton
            title="Apply Restock"
            loading={savingRestock}
            onPress={handleSaveRestock}
            fullWidth
          />
        </View>
      </BottomSheet>

      {/* Inventory History Sheet */}
      <BottomSheet
        visible={Boolean(historyTarget)}
        onClose={() => setHistoryTarget(null)}
        title={`Stock History: ${historyTarget?.name || ''}`}
        subtitle={`Unit: ${historyTarget?.unit || 'kg'}`}
      >
        <View style={styles.sheetForm}>
          {historyLoading ? (
            <LoadingState message="Loading stock history..." />
          ) : historyEntries.length === 0 ? (
            <AppText variant="body" color={colors.text.secondary}>
              No stock changes logged yet for this listing.
            </AppText>
          ) : (
            historyEntries.slice(0, 12).map((entry) => (
              <View
                key={entry.id}
                style={{
                  paddingVertical: 8,
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: colors.border.subtle,
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <View style={styles.flexOne}>
                  <AppText variant="label" weight="bold">
                    {entry.delta > 0 ? `+${entry.delta}` : entry.delta} · {entry.reason.replace(/_/g, ' ')}
                  </AppText>
                  <AppText variant="caption" color={colors.text.secondary}>
                    {entry.lot_code ? `Lot ${entry.lot_code} · ` : ''}
                    {new Date(entry.created_at).toLocaleDateString()}
                  </AppText>
                </View>
                <AppText variant="label" weight="semibold" tabularNums>
                  {entry.previous_stock} → {entry.new_stock}
                </AppText>
              </View>
            ))
          )}
        </View>
      </BottomSheet>

      <ConfirmationDialog
        visible={Boolean(deleteTarget)}
        title="Delete product listing?"
        description={`Remove "${deleteTarget?.name || 'this item'}" from the Farmket marketplace permanently?`}
        confirmLabel="Delete"
        destructive
        loading={deleting}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  headerControls: {
    gap: 12,
    marginBottom: 14,
  },
  errorBanner: {
    padding: 10,
    borderWidth: 1,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 8,
  },
  kpiCell: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  chipsRow: {
    gap: 8,
    paddingVertical: 2,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    minHeight: 38,
    justifyContent: 'center',
  },
  prodCard: {
    gap: 12,
  },
  prodTop: {
    flexDirection: 'row',
    gap: 12,
  },
  thumb: {
    width: 72,
    height: 72,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  thumbImg: {
    width: '100%',
    height: '100%',
  },
  prodMeta: {
    flex: 1,
    gap: 4,
  },
  prodTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  flexOne: {
    flex: 1,
    minWidth: 0,
  },
  priceStockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badgesLine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  viewCount: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginLeft: 2,
  },
  actionsSection: {
    gap: 8,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  primaryActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  utilityActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  utilityActionsLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  separator: {
    height: 12,
  },
  sheetForm: {
    gap: 12,
    paddingBottom: 18,
  },
});
