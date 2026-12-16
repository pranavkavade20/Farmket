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
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Calendar,
  CheckCircle2,
  Sprout,
  TrendingUp,
  XCircle,
} from 'lucide-react-native';
import {
  approveReservation,
  CropGrowth,
  CropReservation,
  CropStageType,
  fetchCropPlanningSummary,
  fetchCrops,
  fetchReservations,
  rejectReservation,
} from '../../api/crops';
import { StageUpdateModal } from '../../components/crops/StageUpdateModal';
import { WeatherAdvisoryCard } from '../../components/crops/WeatherAdvisoryCard';
import { TopBarActions } from '../../components/navigation/TopBarActions';
import {
  AppBadge,
  AppCard,
  AppCropCard,
  AppHeader,
  AppText,
  BottomSheet,
  ConfirmationDialog,
  EmptyState,
  ErrorState,
  LoadingState,
  PrimaryButton,
  SearchBar,
  SecondaryButton,
  SegmentedControl,
} from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { formatDate } from '../../utils/format';

type SectionTab = 'crops' | 'reservations';

const STAGE_FILTERS: { key: 'ALL' | CropStageType; label: string }[] = [
  { key: 'ALL', label: 'All Stages' },
  { key: 'PLANTED', label: 'Planted' },
  { key: 'GROWING', label: 'Growing' },
  { key: 'NEAR_HARVEST', label: 'Near Harvest' },
  { key: 'HARVESTED', label: 'Harvested' },
];

export interface FarmerCropsViewProps {
  showBack?: boolean;
}

export function FarmerCropsView({ showBack = true }: FarmerCropsViewProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { colors, radius } = useTheme();
  const { user } = useAuth();

  const [section, setSection] = useState<SectionTab>('crops');
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState<'ALL' | CropStageType>('ALL');

  const [detailCrop, setDetailCrop] = useState<CropGrowth | null>(null);
  const [stageModalCrop, setStageModalCrop] = useState<CropGrowth | null>(null);

  const [rejectTarget, setRejectTarget] = useState<CropReservation | null>(null);
  const [busyResId, setBusyResId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const isFarmer = user?.user_type === 'farmer';

  const {
    data: cropsRes,
    isLoading: loadingCrops,
    isError: cropsError,
    refetch: refetchCrops,
    isRefetching: refetchingCrops,
  } = useQuery({
    queryKey: ['farmer-crops', user?.id],
    queryFn: () => fetchCrops({ farmer: user?.id }),
    enabled: Boolean(user && isFarmer),
  });

  const { data: planningSummary } = useQuery({
    queryKey: ['farmer-crop-planning-summary', user?.id],
    queryFn: fetchCropPlanningSummary,
    enabled: Boolean(user && isFarmer),
  });

  const {
    data: reservations = [],
    isLoading: loadingRes,
    refetch: refetchRes,
    isRefetching: refetchingRes,
  } = useQuery({
    queryKey: ['farmer-reservations', user?.id],
    queryFn: fetchReservations,
    enabled: Boolean(user && isFarmer),
  });

  const crops = useMemo(() => cropsRes?.results ?? [], [cropsRes]);
  const primaryWeatherCropId = useMemo(() => {
    if (crops.length === 0) return null;
    const active = crops.find((c) => c.stage !== 'HARVESTED');
    return (active ?? crops[0]).id;
  }, [crops]);
  const pendingResCount = useMemo(
    () =>
      reservations.filter(
        (r) => (r.reservation_status || '').toUpperCase() === 'PENDING'
      ).length,
    [reservations]
  );

  const filteredCrops = useMemo(() => {
    const q = search.trim().toLowerCase();
    return crops.filter((c) => {
      if (stageFilter !== 'ALL' && c.stage !== stageFilter) return false;
      if (!q) return true;
      return (
        c.crop_name.toLowerCase().includes(q) ||
        (c.notes || '').toLowerCase().includes(q)
      );
    });
  }, [crops, stageFilter, search]);

  const handleRefresh = async () => {
    await Promise.all([refetchCrops(), refetchRes()]);
  };

  const handleApprove = async (res: CropReservation) => {
    setActionError(null);
    setBusyResId(res.id);
    try {
      await approveReservation(res.id);
      await queryClient.invalidateQueries({ queryKey: ['farmer-reservations'] });
      await queryClient.invalidateQueries({ queryKey: ['farmer-reservations-preview'] });
      await queryClient.invalidateQueries({ queryKey: ['farmer-crops'] });
    } catch {
      setActionError('Unable to approve pre-booking right now.');
    } finally {
      setBusyResId(null);
    }
  };

  const handleRejectConfirm = async () => {
    if (!rejectTarget) return;
    setActionError(null);
    setBusyResId(rejectTarget.id);
    try {
      await rejectReservation(rejectTarget.id);
      setRejectTarget(null);
      await queryClient.invalidateQueries({ queryKey: ['farmer-reservations'] });
      await queryClient.invalidateQueries({ queryKey: ['farmer-reservations-preview'] });
      await queryClient.invalidateQueries({ queryKey: ['farmer-crops'] });
    } catch {
      setActionError('Unable to reject pre-booking.');
    } finally {
      setBusyResId(null);
    }
  };

  if (!user || !isFarmer) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background.main }]}>
        <AppHeader title="Crop Lifecycle" showBack={showBack} includeSafeTop />
        <EmptyState
          icon={<Sprout size={36} color={colors.brand.text} />}
          title="Farmer Crop Tracker Only"
          description="Sign in as a Farmer to track crop sowing, stages, and pre-bookings."
          actionTitle={user ? 'Back Home' : 'Sign In'}
          onAction={() => router.replace(user ? '/(tabs)' : '/(auth)/login')}
        />
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background.main }]}>
      <AppHeader
        title="Crop Lifecycle"
        subtitle={`${crops.length} tracked • ${pendingResCount} pending requests`}
        showBack={showBack}
        includeSafeTop
        rightActions={
          <TopBarActions
            showCart={false}
            showNotifications
            onAddPress={() => router.push('/farmer/add-crop')}
            addAccessibilityLabel="Add new crop batch"
          />
        }
      />

      <View style={styles.topControls}>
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

        <SegmentedControl
          tabs={[
            { key: 'crops', label: 'Live Crops', count: crops.length },
            { key: 'reservations', label: 'Requests', count: reservations.length },
          ]}
          activeTab={section}
          onTabChange={(k) => setSection(k as SectionTab)}
        />
      </View>

      {section === 'crops' ? (
        loadingCrops && crops.length === 0 ? (
          <LoadingState message="Loading live crop cycles..." />
        ) : (
          <FlatList<CropGrowth>
            data={filteredCrops}
            keyExtractor={(item) => String(item.id)}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[
              styles.listContent,
              { paddingBottom: Math.max(insets.bottom, 16) + 92 },
            ]}
            refreshControl={
              <RefreshControl
                refreshing={refetchingCrops}
                onRefresh={handleRefresh}
                tintColor={colors.brand.primary}
              />
            }
            ListHeaderComponent={
              <View style={styles.filterHeader}>
                {planningSummary ? (
                  <AppCard variant="tinted" padding="md" style={{ gap: 4 }}>
                    <AppText variant="label" weight="bold">
                      Harvest Schedule Health
                    </AppText>
                    <AppText variant="caption" color={colors.text.secondary} tabularNums>
                      {planningSummary.summary.active_batches} active ·{' '}
                      {planningSummary.summary.upcoming_7d_batches} due in 7d ·{' '}
                      {planningSummary.summary.overdue_batches} overdue
                      {planningSummary.summary.cutoff_locked_batches > 0
                        ? ` · ${planningSummary.summary.cutoff_locked_batches} cutoff closed`
                        : ''}
                    </AppText>
                  </AppCard>
                ) : null}
                <WeatherAdvisoryCard cropId={primaryWeatherCropId} />
                <SearchBar
                  value={search}
                  onChangeText={setSearch}
                  placeholder="Search crop name or notes..."
                />
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.chipsRow}
                >
                  {STAGE_FILTERS.map((st) => {
                    const active = stageFilter === st.key;
                    return (
                      <TouchableOpacity
                        key={st.key}
                        onPress={() => setStageFilter(st.key)}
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
                          {st.label}
                        </AppText>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>
            }
            renderItem={({ item }) => (
              <AppCropCard
                crop={item}
                onPress={(c) => setDetailCrop(c)}
                action={
                  <SecondaryButton
                    title="Update Stage"
                    size="sm"
                    onPress={() => setStageModalCrop(item)}
                  />
                }
              />
            )}
            ItemSeparatorComponent={() => <View style={styles.separator} />}
            ListEmptyComponent={
              cropsError ? (
                <ErrorState
                  title="Could not load crops"
                  description="Please check your connection and try again."
                  onRetry={() => refetchCrops()}
                  retrying={refetchingCrops}
                />
              ) : (
                <EmptyState
                  icon={<Sprout size={36} color={colors.brand.text} />}
                  title={
                    search || stageFilter !== 'ALL'
                      ? 'No matching crop batches'
                      : 'Start tracking a crop batch'
                  }
                  description={
                    search || stageFilter !== 'ALL'
                      ? 'Clear your filters to inspect all crops.'
                      : 'Record your sowing date and expected harvest yield so buyers can pre-book ahead of harvest.'
                  }
                  actionTitle={search || stageFilter !== 'ALL' ? 'Reset' : '+ Add Crop Batch'}
                  onAction={() => {
                    if (search || stageFilter !== 'ALL') {
                      setSearch('');
                      setStageFilter('ALL');
                    } else {
                      router.push('/farmer/add-crop');
                    }
                  }}
                />
              )
            }
          />
        )
      ) : loadingRes && reservations.length === 0 ? (
        <LoadingState message="Loading pre-booking requests..." />
      ) : (
        <FlatList<CropReservation>
          data={reservations}
          keyExtractor={(item) => String(item.id)}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: Math.max(insets.bottom, 16) + 92 },
          ]}
          refreshControl={
            <RefreshControl
              refreshing={refetchingRes}
              onRefresh={handleRefresh}
              tintColor={colors.brand.primary}
            />
          }
          renderItem={({ item }) => {
            const status = (item.reservation_status || 'PENDING').toUpperCase();
            const isPending = status === 'PENDING';
            const isBusy = busyResId === item.id;
            return (
              <AppCard variant="elevated" padding="md" style={styles.resCard}>
                <View style={styles.resTop}>
                  <View style={styles.flexOne}>
                    <AppText variant="bodyLarge" weight="bold">
                      {item.crop_name}
                    </AppText>
                    <AppText variant="caption" color={colors.text.secondary}>
                      Buyer: {item.buyer_name}
                      {item.buyer_phone ? ` • ${item.buyer_phone}` : ''}
                    </AppText>
                  </View>
                  <AppBadge
                    label={status}
                    variant={
                      status === 'CONFIRMED' || status === 'COMPLETED'
                        ? 'success'
                        : status === 'CANCELLED'
                        ? 'danger'
                        : 'warning'
                    }
                    size="xs"
                  />
                </View>

                <View style={styles.resMeta}>
                  <AppText variant="bodySmall" weight="bold" color={colors.brand.text} tabularNums>
                    Reserved: {item.quantity_reserved} {item.unit || 'kg'}
                  </AppText>
                  <AppText variant="caption" color={colors.text.muted}>
                    Requested {formatDate(item.reserved_at)}
                  </AppText>
                </View>

                {isPending ? (
                  <View style={styles.resActions}>
                    <SecondaryButton
                      title="Decline"
                      size="sm"
                      disabled={isBusy}
                      leftIcon={<XCircle size={15} color={colors.status.danger} />}
                      onPress={() => setRejectTarget(item)}
                      style={styles.flexOne}
                    />
                    <PrimaryButton
                      title="Approve"
                      size="sm"
                      loading={isBusy}
                      leftIcon={<CheckCircle2 size={15} color={colors.text.onPrimary} />}
                      onPress={() => handleApprove(item)}
                      style={styles.flexOne}
                    />
                  </View>
                ) : null}
              </AppCard>
            );
          }}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          ListEmptyComponent={
            <EmptyState
              icon={<Calendar size={34} color={colors.brand.text} />}
              title="No pre-booking requests yet"
              description="When buyers reserve upcoming harvest yield, their requests appear here for confirmation."
            />
          }
        />
      )}

      {/* Crop Detail & Stage History Sheet */}
      <BottomSheet
        visible={Boolean(detailCrop)}
        onClose={() => setDetailCrop(null)}
        title={detailCrop?.crop_name || 'Crop Batch'}
        subtitle={
          detailCrop ? `Sowed ${formatDate(detailCrop.sowing_date)}` : undefined
        }
      >
        {detailCrop ? (
          <View style={styles.detailSheet}>
            <View style={styles.detailTop}>
              <AppBadge
                label={detailCrop.stage.replace('_', ' ')}
                variant="cropStage"
                stage={detailCrop.stage}
              />
              {detailCrop.organic ? (
                <AppBadge label="Organic Batch" variant="organic" size="xs" />
              ) : null}
            </View>

            <View
              style={[
                styles.detailStats,
                {
                  backgroundColor: colors.background.container,
                  borderColor: colors.border.subtle,
                  borderRadius: radius.lg,
                },
              ]}
            >
              <View style={styles.statCol}>
                <AppText variant="h3" weight="bold" color={colors.brand.text} tabularNums>
                  {detailCrop.available_quantity} / {detailCrop.expected_quantity}
                </AppText>
                <AppText variant="caption" color={colors.text.muted}>
                  Available / Expected
                </AppText>
              </View>
              <View style={styles.statCol}>
                <AppText variant="h3" weight="bold" tabularNums>
                  {Math.round(detailCrop.progress || 0)}%
                </AppText>
                <AppText variant="caption" color={colors.text.muted}>
                  Maturity Progress
                </AppText>
              </View>
              <View style={styles.statCol}>
                <AppText variant="bodySmall" weight="bold">
                  {formatDate(detailCrop.expected_harvest_date)}
                </AppText>
                <AppText variant="caption" color={colors.text.muted}>
                  Est. Harvest
                </AppText>
              </View>
            </View>

            {detailCrop.notes ? (
              <AppText variant="bodySmall" color={colors.text.secondary}>
                Notes: {detailCrop.notes}
              </AppText>
            ) : null}

            {detailCrop.stage_history && detailCrop.stage_history.length > 0 ? (
              <View style={styles.historyBlock}>
                <AppText variant="label" weight="bold">
                  Stage Progression Log
                </AppText>
                {detailCrop.stage_history.map((h) => (
                  <View
                    key={h.id}
                    style={[
                      styles.historyItem,
                      { borderLeftColor: colors.brand.primary },
                    ]}
                  >
                    <AppText variant="bodySmall" weight="semibold">
                      {h.current_stage.replace('_', ' ')}
                    </AppText>
                    {h.remarks ? (
                      <AppText variant="caption" color={colors.text.secondary}>
                        {h.remarks}
                      </AppText>
                    ) : null}
                    <AppText variant="caption" color={colors.text.muted}>
                      {formatDate(h.timestamp)} • {h.updated_by_name}
                    </AppText>
                  </View>
                ))}
              </View>
            ) : null}

            <PrimaryButton
              title="Update Crop Stage"
              leftIcon={<TrendingUp size={16} color={colors.text.onPrimary} />}
              onPress={() => {
                const target = detailCrop;
                setDetailCrop(null);
                setStageModalCrop(target);
              }}
              fullWidth
            />
          </View>
        ) : null}
      </BottomSheet>

      {stageModalCrop ? (
        <StageUpdateModal
          visible={Boolean(stageModalCrop)}
          onClose={() => setStageModalCrop(null)}
          crop={stageModalCrop}
          onSuccess={() => {
            queryClient.invalidateQueries({ queryKey: ['farmer-crops'] });
            queryClient.invalidateQueries({ queryKey: ['farmer-crops-preview'] });
          }}
        />
      ) : null}

      <ConfirmationDialog
        visible={Boolean(rejectTarget)}
        title="Decline pre-booking request?"
        description={`Decline ${rejectTarget?.buyer_name || 'this buyer'}'s reservation for ${rejectTarget?.quantity_reserved} ${rejectTarget?.unit || 'kg'} of ${rejectTarget?.crop_name}?`}
        confirmLabel="Decline"
        destructive
        loading={busyResId !== null}
        onConfirm={handleRejectConfirm}
        onCancel={() => setRejectTarget(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  topControls: {
    paddingHorizontal: 16,
    paddingTop: 10,
    gap: 10,
  },
  errorBanner: {
    padding: 10,
    borderWidth: 1,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  filterHeader: {
    gap: 10,
    marginBottom: 14,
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
  separator: {
    height: 12,
  },
  resCard: {
    gap: 10,
  },
  resTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  flexOne: {
    flex: 1,
  },
  resMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  resActions: {
    flexDirection: 'row',
    gap: 10,
  },
  detailSheet: {
    gap: 12,
    paddingBottom: 20,
  },
  detailTop: {
    flexDirection: 'row',
    gap: 8,
  },
  detailStats: {
    flexDirection: 'row',
    padding: 12,
    borderWidth: 1,
    gap: 8,
  },
  statCol: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  historyBlock: {
    gap: 8,
  },
  historyItem: {
    borderLeftWidth: 2,
    paddingLeft: 10,
    gap: 2,
  },
});
