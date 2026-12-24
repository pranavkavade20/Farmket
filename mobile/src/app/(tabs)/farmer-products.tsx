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
import { useI18n } from '../../i18n/I18nContext';
import { getUnitLabel } from '../../i18n/labels';
import { useTheme } from '../../context/ThemeContext';
import { formatCurrency, formatDate } from '../../utils/format';

type ProductFilter = 'all' | 'active' | 'hidden' | 'low_stock' | 'organic';

export default function FarmerProductsScreen() {
  const { t, locale } = useI18n();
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
      setActionError(t('inventory.mobileAvailError', { name: prod.name }));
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
      setActionError(t('inventory.errInvalidPrice'));
      return;
    }
    if (!Number.isFinite(stockNum) || stockNum < 0) {
      setActionError(t('inventory.errNegativeStock'));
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
      setActionError(t('inventory.mobileQuickEditError'));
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
      setActionError(t('inventory.errAddWhole'));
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
      setActionError(t('inventory.mobileRestockError'));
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
      setActionError(t('inventory.mobileDuplicateError', { name: prod.name }));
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
      setActionError(t('inventory.mobileDeleteError'));
    } finally {
      setDeleting(false);
    }
  };

  if (!user || !isFarmer) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background.main }]}>
        <AppHeader title={t('inventory.mobileTitle')} includeSafeTop />
        <EmptyState
          icon={<Package size={36} color={colors.brand.text} />}
          title={t('inventory.farmerOnlyTitle')}
          description={t('inventory.farmerOnlyDesc')}
          actionTitle={user ? t('common.backToHome') : t('auth.signInBtn')}
          onAction={() => router.replace(user ? '/(tabs)' : '/(auth)/login')}
        />
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background.main }]}>
      <AppHeader
        title={t('inventory.mobileTitle')}
        subtitle={t('inventory.mobileSubtitle', {
          active: counts.active,
          total: counts.total,
        })}
        includeSafeTop
        rightActions={
          <TopBarActions
            showCart={false}
            showNotifications
            onAddPress={() => router.push('/farmer/product-form')}
            addAccessibilityLabel={t('inventory.mobileAddAria')}
          />
        }
      />

      {isLoading && products.length === 0 ? (
        <LoadingState message={t('inventory.loadingMobile')} />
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
                    {t('inventory.kpiTotalShort')}
                  </AppText>
                </AppCard>
                <AppCard variant="elevated" padding="sm" style={styles.kpiCell}>
                  <AppText variant="h3" weight="bold" color={colors.brand.text} tabularNums>
                    {counts.active}
                  </AppText>
                  <AppText variant="caption" color={colors.text.muted}>
                    {t('inventory.kpiLive')}
                  </AppText>
                </AppCard>
                <AppCard variant="elevated" padding="sm" style={styles.kpiCell}>
                  <AppText variant="h3" weight="bold" color={colors.status.warningText} tabularNums>
                    {counts.lowStock}
                  </AppText>
                  <AppText variant="caption" color={colors.text.muted}>
                    {t('inventory.filterLowStock')}
                  </AppText>
                </AppCard>
                <AppCard variant="elevated" padding="sm" style={styles.kpiCell}>
                  <AppText variant="h3" weight="bold" color={colors.text.secondary} tabularNums>
                    {counts.hidden}
                  </AppText>
                  <AppText variant="caption" color={colors.text.muted}>
                    {t('inventory.filterHidden')}
                  </AppText>
                </AppCard>
              </View>

              <SearchBar
                value={search}
                onChangeText={setSearch}
                placeholder={t('inventory.mobileSearchPlaceholder')}
              />

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipsRow}
              >
                {(
                  [
                    { id: 'all', label: `${t('inventory.filterAll')} (${counts.total})` },
                    { id: 'active', label: `${t('inventory.filterActive')} (${counts.active})` },
                    { id: 'hidden', label: `${t('inventory.filterHidden')} (${counts.hidden})` },
                    { id: 'low_stock', label: `${t('inventory.filterLowStock')} (${counts.lowStock})` },
                    { id: 'organic', label: `${t('inventory.filterOrganic')} (${counts.organic})` },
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
                        {formatCurrency(item.price)} / {getUnitLabel(t, item.unit)}
                      </AppText>
                      <AppText
                        variant="caption"
                        color={lowStock ? colors.status.warningText : colors.text.secondary}
                        weight={lowStock ? 'bold' : 'normal'}
                      >
                        {t('inventory.stockLeft', {
                          qty: item.stock_quantity,
                          unit: getUnitLabel(t, item.unit),
                        })}
                      </AppText>
                    </View>

                    <View style={styles.badgesLine}>
                      {item.category_name ? (
                        <AppBadge label={item.category_name} variant="neutral" size="xs" />
                      ) : null}
                      {item.is_organic ? (
                        <AppBadge label={t('marketplace.organic')} variant="organic" size="xs" />
                      ) : null}
                      <AppBadge
                        label={item.is_available ? t('inventory.badgeVisible') : t('inventory.badgePaused')}
                        variant={item.is_available ? 'success' : 'warning'}
                        size="xs"
                      />
                      {item.harvest_lot_code ? (
                        <AppBadge
                          label={t('inventory.lotBadge', { code: item.harvest_lot_code })}
                          variant="neutral"
                          size="xs"
                        />
                      ) : null}
                      {item.shelf_life_days ? (
                        <AppBadge
                          label={t('inventory.shelfShortBadge', { days: item.shelf_life_days })}
                          variant="neutral"
                          size="xs"
                        />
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
                      title={t('inventory.quickEditBtn')}
                      size="sm"
                      leftIcon={<SlidersHorizontal size={14} color={colors.brand.text} />}
                      onPress={() => openQuickEdit(item)}
                      style={styles.flexOne}
                    />
                    <PrimaryButton
                      title={t('inventory.fullEditBtn')}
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
                        accessibilityLabel={t('inventory.quickRestockAria', { name: item.name })}
                        onPress={() => openRestock(item)}
                      />
                      <IconButton
                        icon={<Copy size={16} color={colors.text.secondary} />}
                        variant="container"
                        size={38}
                        disabled={busyToggle}
                        accessibilityLabel={t('inventory.duplicateAria', { name: item.name })}
                        onPress={() => handleDuplicate(item)}
                      />
                      <IconButton
                        icon={<Clock size={16} color={colors.text.secondary} />}
                        variant="container"
                        size={38}
                        accessibilityLabel={t('inventory.historyAria', { name: item.name })}
                        onPress={() => setHistoryTarget(item)}
                      />
                    </View>
                    <IconButton
                      icon={<Trash2 size={17} color={colors.status.danger} />}
                      variant="container"
                      size={38}
                      accessibilityLabel={t('inventory.deleteAria', { name: item.name })}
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
                title={t('inventory.mobileLoadErrorTitle')}
                description={t('common.loadErrorMobileDesc')}
                onRetry={() => refetch()}
                retrying={isRefetching}
              />
            ) : (
              <EmptyState
                icon={<Package size={36} color={colors.brand.text} />}
                title={
                  search || filter !== 'all'
                    ? t('inventory.emptyFilteredTitle')
                    : t('inventory.emptyMobileTitle')
                }
                description={
                  search || filter !== 'all'
                    ? t('inventory.emptyMobileFilteredDesc')
                    : t('inventory.emptyMobileDesc')
                }
                actionTitle={
                  search || filter !== 'all'
                    ? t('inventory.clearFilters')
                    : t('inventory.addProductBtn')
                }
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
        title={t('inventory.quickEditMobileTitle', {
          name: quickEditTarget?.name || '',
        })}
        subtitle={t('inventory.perUnit', {
          unit: getUnitLabel(t, quickEditTarget?.unit || 'kg'),
        })}
      >
        <View style={styles.sheetForm}>
          <AppInput
            label={t('inventory.unitPriceLabel', {
              unit: getUnitLabel(t, quickEditTarget?.unit || 'unit'),
            })}
            value={editPrice}
            onChangeText={setEditPrice}
            keyboardType="decimal-pad"
            placeholder="0.00"
          />
          <AppInput
            label={`${t('productForm.availableStock')} (${getUnitLabel(t, quickEditTarget?.unit || 'unit')})`}
            value={editStock}
            onChangeText={setEditStock}
            keyboardType="number-pad"
            placeholder="0"
          />
          <PrimaryButton
            title={t('common.saveChanges')}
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
        title={t('inventory.restockMobileTitle', {
          name: restockTarget?.name || '',
        })}
        subtitle={t('inventory.restockMobileSub', {
          qty: restockTarget?.stock_quantity ?? 0,
          unit: getUnitLabel(t, restockTarget?.unit || 'kg'),
        })}
      >
        <View style={styles.sheetForm}>
          <AppInput
            label={t('inventory.qtyToAddLabel', {
              unit: getUnitLabel(t, restockTarget?.unit || 'unit'),
            })}
            value={restockQty}
            onChangeText={setRestockQty}
            keyboardType="number-pad"
            placeholder="10"
          />
          <AppInput
            label={t('inventory.harvestLotCodeOptional')}
            value={restockLotCode}
            onChangeText={setRestockLotCode}
            placeholder={t('inventory.harvestLotPlaceholder')}
          />
          <PrimaryButton
            title={t('inventory.applyRestockBtn')}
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
        title={t('inventory.historyMobileTitle', {
          name: historyTarget?.name || '',
        })}
        subtitle={t('inventory.historyMobileSub', {
          unit: getUnitLabel(t, historyTarget?.unit || 'kg'),
        })}
      >
        <View style={styles.sheetForm}>
          {historyLoading ? (
            <LoadingState message={t('inventory.historyLoadingMobile')} />
          ) : historyEntries.length === 0 ? (
            <AppText variant="body" color={colors.text.secondary}>
              {t('inventory.historyEmptyMobile')}
            </AppText>
          ) : (
            historyEntries.slice(0, 12).map((entry) => {
              const reasonKey =
                entry.reason === 'initial'
                  ? 'inventory.reasonInitial'
                  : entry.reason === 'quick_restock'
                  ? 'inventory.reasonQuickRestock'
                  : entry.reason === 'manual_edit'
                  ? 'inventory.reasonManual'
                  : entry.reason === 'harvest_sync'
                  ? 'inventory.reasonHarvest'
                  : entry.reason === 'order_reserved'
                  ? 'inventory.reasonOrderReserved'
                  : entry.reason === 'order_cancelled'
                  ? 'inventory.reasonOrderCancelled'
                  : entry.reason === 'duplicate_seed'
                  ? 'inventory.reasonDuplicate'
                  : '';
              const reasonLabel = reasonKey ? t(reasonKey) : entry.reason.replace(/_/g, ' ');
              return (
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
                      {entry.delta > 0 ? `+${entry.delta}` : entry.delta} · {reasonLabel}
                    </AppText>
                    <AppText variant="caption" color={colors.text.secondary}>
                      {entry.lot_code
                        ? `${t('inventory.lotBadge', { code: entry.lot_code })} · `
                        : ''}
                      {formatDate(entry.created_at, locale)}
                    </AppText>
                  </View>
                  <AppText variant="label" weight="semibold" tabularNums>
                    {entry.previous_stock} → {entry.new_stock}
                  </AppText>
                </View>
              );
            })
          )}
        </View>
      </BottomSheet>

      <ConfirmationDialog
        visible={Boolean(deleteTarget)}
        title={t('inventory.deleteModalMobileTitle')}
        description={t('inventory.deleteModalMobileDesc', {
          name: deleteTarget?.name || t('crops.farmCropDefault'),
        })}
        confirmLabel={t('common.delete')}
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
