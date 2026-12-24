import React, { useMemo, useState } from 'react';
import {
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { CalendarClock, ClipboardList } from 'lucide-react-native';
import { fetchOrders, Order } from '../../api/orders';
import { TopBarActions } from '../../components/navigation/TopBarActions';
import {
  AppCard,
  AppHeader,
  AppText,
  EmptyState,
  ErrorState,
  OrderCard,
  OrderCardSkeleton,
  SearchBar,
} from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import { getOrderStatusLabel } from '../../i18n/labels';

const STATUS_KEYS = [
  'all',
  'pending',
  'processing',
  'shipped',
  'delivered',
  'cancelled',
] as const;

type StatusFilter = (typeof STATUS_KEYS)[number];

export default function OrdersScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, radius } = useTheme();
  const { user } = useAuth();
  const { t } = useI18n();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const isFarmer = user?.user_type === 'farmer';

  const {
    data: orders = [],
    isLoading,
    isError,
    refetch,
    isRefetching,
  } = useQuery({
    queryKey: ['orders', user?.id, user?.user_type],
    queryFn: fetchOrders,
    enabled: Boolean(user),
  });

  const statusCounts = useMemo(() => {
    const map: Record<string, number> = { all: orders.length };
    for (const o of orders) {
      const st = (o.status || '').toLowerCase();
      map[st] = (map[st] || 0) + 1;
    }
    return map;
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((ord) => {
      const st = (ord.status || '').toLowerCase();
      if (statusFilter !== 'all' && st !== statusFilter) return false;
      if (!q) return true;
      const numMatch = (ord.order_number || `#${ord.id}`).toLowerCase().includes(q);
      const buyerMatch = (ord.buyer_details?.full_name || ord.buyer_details?.username || '')
        .toLowerCase()
        .includes(q);
      const addrMatch = (ord.delivery_address || ord.shipping_address || '')
        .toLowerCase()
        .includes(q);
      const itemMatch = (ord.items || []).some((it) =>
        (it.product_name || it.product_details?.name || '').toLowerCase().includes(q)
      );
      return numMatch || buyerMatch || addrMatch || itemMatch;
    });
  }, [orders, search, statusFilter]);

  if (!user) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background.main }]}>
        <AppHeader
          title={t('orders.mobileTitleOrders', 'Orders')}
          includeSafeTop
          rightActions={<TopBarActions showCart={false} />}
        />
        <EmptyState
          icon={<ClipboardList size={36} color={colors.brand.text} />}
          title={t('orders.guestTitle', 'Sign in to track your orders')}
          description={t(
            'orders.guestDesc',
            'Follow fresh harvest dispatches, order receipts, and direct farmer fulfillment updates.'
          )}
          actionTitle={t('auth.signInBtn', 'Sign In')}
          onAction={() => router.push('/(auth)/login')}
        />
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background.main }]}>
      <AppHeader
        title={
          isFarmer
            ? t('orders.mobileTitleFarmer', 'Farm Orders')
            : t('orders.titleBuyer', 'My Orders')
        }
        subtitle={
          isFarmer
            ? t('orders.mobileSubtitleFarmer', 'Manage incoming produce & dispatches')
            : t('orders.mobileSubtitleBuyer', 'Track fresh harvests on the way')
        }
        includeSafeTop
        rightActions={
          <TopBarActions showCart={!isFarmer} showNotifications />
        }
      />

      <FlatList<Order>
        data={isLoading ? [] : filteredOrders}
        keyExtractor={(item) => String(item.id)}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: Math.max(insets.bottom, 16) + 90 },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={refetch}
            tintColor={colors.brand.primary}
          />
        }
        ListHeaderComponent={
          <View style={styles.headerBlock}>
            {isFarmer ? (
              <View style={styles.farmerSummaryRow}>
                <AppCard variant="elevated" padding="sm" style={styles.statTile}>
                  <AppText variant="h3" weight="bold" color={colors.status.warningText} tabularNums>
                    {statusCounts.pending || 0}
                  </AppText>
                  <AppText variant="caption" color={colors.text.secondary}>
                    {getOrderStatusLabel(t, 'pending')}
                  </AppText>
                </AppCard>
                <AppCard variant="elevated" padding="sm" style={styles.statTile}>
                  <AppText variant="h3" weight="bold" color={colors.status.infoText} tabularNums>
                    {(statusCounts.processing || 0) + (statusCounts.shipped || 0)}
                  </AppText>
                  <AppText variant="caption" color={colors.text.secondary}>
                    {t('orders.kpiInTransit', 'In Transit')}
                  </AppText>
                </AppCard>
                <AppCard variant="elevated" padding="sm" style={styles.statTile}>
                  <AppText variant="h3" weight="bold" color={colors.brand.text} tabularNums>
                    {statusCounts.delivered || 0}
                  </AppText>
                  <AppText variant="caption" color={colors.text.secondary}>
                    {getOrderStatusLabel(t, 'delivered')}
                  </AppText>
                </AppCard>
              </View>
            ) : null}

            <TouchableOpacity
              onPress={() => router.push('/prebookings')}
              activeOpacity={0.85}
              style={[
                styles.prebookLinkCard,
                {
                  backgroundColor: colors.brand.soft,
                  borderColor: colors.border.subtle,
                  borderRadius: radius.lg,
                },
              ]}
            >
              <View style={styles.prebookLeft}>
                <CalendarClock size={18} color={colors.brand.text} />
                <View style={styles.prebookTextWrap}>
                  <AppText variant="bodySmall" weight="bold" color={colors.brand.text}>
                    {isFarmer
                      ? t('orders.prebookBannerTitleFarmer', 'Harvest Pre-Booking Requests')
                      : t('orders.prebookBannerTitleBuyer', 'My Crop Pre-Bookings')}
                  </AppText>
                  <AppText variant="caption" color={colors.text.secondary}>
                    {isFarmer
                      ? t(
                          'orders.prebookBannerDescFarmer',
                          'Review and approve reserved future harvest quantities'
                        )
                      : t(
                          'orders.prebookBannerDescBuyer',
                          'View upcoming crop reservations tied to live growth stages'
                        )}
                  </AppText>
                </View>
              </View>
              <AppText variant="label" weight="bold" color={colors.brand.text}>
                {t('orders.openArrow', 'Open →')}
              </AppText>
            </TouchableOpacity>

            <SearchBar
              value={search}
              onChangeText={setSearch}
              placeholder={
                isFarmer
                  ? t(
                      'orders.mobileSearchFarmerPlaceholder',
                      'Search order #, buyer, crop name...'
                    )
                  : t(
                      'orders.mobileSearchBuyerPlaceholder',
                      'Search order #, produce, delivery address...'
                    )
              }
            />

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipsRow}
            >
              {STATUS_KEYS.map((key) => {
                const active = statusFilter === key;
                const count = statusCounts[key] || 0;
                const label =
                  key === 'all' ? t('common.all', 'All') : getOrderStatusLabel(t, key);
                return (
                  <TouchableOpacity
                    key={key}
                    onPress={() => setStatusFilter(key)}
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
                      {label} ({count})
                    </AppText>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {isLoading ? (
              <View style={styles.skeletonStack}>
                <OrderCardSkeleton />
                <OrderCardSkeleton />
                <OrderCardSkeleton />
              </View>
            ) : null}
          </View>
        }
        renderItem={({ item }) => (
          <OrderCard
            order={item}
            isFarmerView={isFarmer}
            onPress={(ord) => router.push(`/order/${ord.id}`)}
          />
        )}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={
          isLoading ? null : isError ? (
            <ErrorState
              title={t('orders.loadErrorTitle', 'Could not load orders')}
              description={t(
                'orders.mobileLoadErrorDesc',
                'Please check your connection and try refreshing your orders.'
              )}
              onRetry={() => refetch()}
              retrying={isRefetching}
            />
          ) : (
            <EmptyState
              icon={<ClipboardList size={34} color={colors.brand.text} />}
              title={
                search || statusFilter !== 'all'
                  ? t('orders.emptyFilteredTitle', 'No matching orders')
                  : isFarmer
                  ? t('orders.emptyMobileFarmerTitle', 'No incoming farm orders yet')
                  : t('orders.emptyMobileBuyerTitle', 'No orders placed yet')
              }
              description={
                search || statusFilter !== 'all'
                  ? t(
                      'orders.emptyFilteredDesc',
                      'Try clearing your search or switching order status filters.'
                    )
                  : isFarmer
                  ? t(
                      'orders.emptyMobileFarmerDesc',
                      'Incoming buyer orders will appear here in real time.'
                    )
                  : t(
                      'orders.emptyMobileBuyerDesc',
                      'Explore fresh produce harvested by trusted local farmers.'
                    )
              }
              actionTitle={
                search || statusFilter !== 'all'
                  ? t('orders.clearFilters', 'Clear Filters')
                  : isFarmer
                  ? t('orders.viewMyProducts', 'View My Products')
                  : t('orders.exploreMarketplace', 'Explore Marketplace')
              }
              onAction={() => {
                if (search || statusFilter !== 'all') {
                  setSearch('');
                  setStatusFilter('all');
                } else if (isFarmer) {
                  router.push('/(tabs)/farmer-products');
                } else {
                  router.push('/(tabs)/search');
                }
              }}
            />
          )
        }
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
  headerBlock: {
    gap: 12,
    marginBottom: 14,
  },
  farmerSummaryRow: {
    flexDirection: 'row',
    gap: 10,
  },
  statTile: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  prebookLinkCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    padding: 12,
    borderWidth: 1,
  },
  prebookLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  prebookTextWrap: {
    flex: 1,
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
  skeletonStack: {
    gap: 12,
    marginTop: 4,
  },
  separator: {
    height: 12,
  },
});
