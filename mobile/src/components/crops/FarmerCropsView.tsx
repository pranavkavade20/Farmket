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
import { useI18n } from '../../i18n/I18nContext';
import { getCropStageLabel, getReservationStatusLabel, getUnitLabel } from '../../i18n/labels';
import { useTheme } from '../../context/ThemeContext';
import { formatDate } from '../../utils/format';

type SectionTab = 'crops' | 'reservations';

const STAGE_FILTERS: { key: 'ALL' | CropStageType; labelKey: string }[] = [
  { key: 'ALL', labelKey: 'cropPlanning.chipAllStages' },
  { key: 'PLANTED', labelKey: 'crops.planted' },
  { key: 'GROWING', labelKey: 'crops.growing' },
  { key: 'NEAR_HARVEST', labelKey: 'crops.nearHarvest' },
  { key: 'HARVESTED', labelKey: 'crops.harvested' },
];

export interface FarmerCropsViewProps {
  showBack?: boolean;
}

export function FarmerCropsView({ showBack = true }: FarmerCropsViewProps) {
  const { t, locale } = useI18n();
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
      setActionError(t('cropPlanning.mobileApproveErr'));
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
      setActionError(t('cropPlanning.mobileRejectErr'));
    } finally {
      setBusyResId(null);
    }
  };

  if (!user || !isFarmer) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background.main }]}>
        <AppHeader title={t('cropPlanning.mobileTitle')} showBack={showBack} includeSafeTop />
        <EmptyState
          icon={<Sprout size={36} color={colors.brand.text} />}
          title={t('cropPlanning.mobileFarmerOnlyTitle')}
          description={t('cropPlanning.mobileFarmerOnlyDesc')}
          actionTitle={user ? t('common.backToHome') : t('auth.signInBtn')}
          onAction={() => router.replace(user ? '/(tabs)' : '/(auth)/login')}
        />
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background.main }]}>
      <AppHeader
        title={t('cropPlanning.mobileTitle')}
        subtitle={t('cropPlanning.mobileSubtitle', {
          crops: crops.length,
          pending: pendingResCount,
        })}
        showBack={showBack}
        includeSafeTop
        rightActions={
          <TopBarActions
            showCart={false}
            showNotifications
            onAddPress={() => router.push('/farmer/add-crop')}
            addAccessibilityLabel={t('cropPlanning.addCropBatchAria')}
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
            { key: 'crops', label: t('cropPlanning.mobileTabLiveCrops'), count: crops.length },
            { key: 'reservations', label: t('cropPlanning.mobileTabRequests'), count: reservations.length },
          ]}
          activeTab={section}
          onTabChange={(k) => setSection(k as SectionTab)}
        />
      </View>

      {section === 'crops' ? (
        loadingCrops && crops.length === 0 ? (
          <LoadingState message={t('cropPlanning.mobileLoadingCrops')} />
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
                      {t('cropPlanning.healthTitle')}
                    </AppText>
                    <AppText variant="caption" color={colors.text.secondary} tabularNums>
                      {t('cropPlanning.healthMobileLine', {
                        active: planningSummary.summary.active_batches,
                        upcoming: planningSummary.summary.upcoming_7d_batches,
                        overdue: planningSummary.summary.overdue_batches,
                      })}
                      {planningSummary.summary.cutoff_locked_batches > 0
                        ? ` · ${t('cropPlanning.healthCutoffClosedShort', {
                            count: planningSummary.summary.cutoff_locked_batches,
                          })}`
                        : ''}
                    </AppText>
                  </AppCard>
                ) : null}
                <WeatherAdvisoryCard cropId={primaryWeatherCropId} />
                <SearchBar
                  value={search}
                  onChangeText={setSearch}
                  placeholder={t('cropPlanning.mobileSearchPlaceholder')}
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
                          {t(st.labelKey)}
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
                    title={t('cropPlanning.updateStageBtn')}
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
                  title={t('cropPlanning.mobileLoadErrorTitle')}
                  description={t('common.loadErrorMobileDesc')}
                  onRetry={() => refetchCrops()}
                  retrying={refetchingCrops}
                />
              ) : (
                <EmptyState
                  icon={<Sprout size={36} color={colors.brand.text} />}
                  title={
                    search || stageFilter !== 'ALL'
                      ? t('cropPlanning.mobileEmptyFilteredTitle')
                      : t('cropPlanning.mobileEmptyTitle')
                  }
                  description={
                    search || stageFilter !== 'ALL'
                      ? t('cropPlanning.mobileEmptyFilteredDesc')
                      : t('cropPlanning.mobileEmptyDesc')
                  }
                  actionTitle={
                    search || stageFilter !== 'ALL'
                      ? t('common.reset')
                      : t('cropPlanning.mobileAddBatchBtn')
                  }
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
        <LoadingState message={t('cropPlanning.mobileLoadingRes')} />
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
                      {t('reservations.buyerPrefix', { name: item.buyer_name })}
                      {item.buyer_phone ? ` • ${item.buyer_phone}` : ''}
                    </AppText>
                  </View>
                  <AppBadge
                    label={getReservationStatusLabel(t, status)}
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
                    {t('reservations.reservedQtyLabel')}: {item.quantity_reserved}{' '}
                    {getUnitLabel(t, item.unit || 'kg')}
                  </AppText>
                  <AppText variant="caption" color={colors.text.muted}>
                    {t('reservations.requestedShort', {
                      date: formatDate(item.reserved_at, locale),
                    })}
                  </AppText>
                </View>

                {isPending ? (
                  <View style={styles.resActions}>
                    <SecondaryButton
                      title={t('reservations.declineBtn')}
                      size="sm"
                      disabled={isBusy}
                      leftIcon={<XCircle size={15} color={colors.status.danger} />}
                      onPress={() => setRejectTarget(item)}
                      style={styles.flexOne}
                    />
                    <PrimaryButton
                      title={t('reservations.approveBtn')}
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
              title={t('cropPlanning.mobileResEmptyTitle')}
              description={t('cropPlanning.mobileResEmptyDesc')}
            />
          }
        />
      )}

      {/* Crop Detail & Stage History Sheet */}
      <BottomSheet
        visible={Boolean(detailCrop)}
        onClose={() => setDetailCrop(null)}
        title={detailCrop?.crop_name || t('cropPlanning.drawerFallbackTitle')}
        subtitle={
          detailCrop
            ? t('cropPlanning.sownDate', {
                date: formatDate(detailCrop.sowing_date, locale),
              })
            : undefined
        }
      >
        {detailCrop ? (
          <View style={styles.detailSheet}>
            <View style={styles.detailTop}>
              <AppBadge
                label={getCropStageLabel(t, detailCrop.stage)}
                variant="cropStage"
                stage={detailCrop.stage}
              />
              {detailCrop.organic ? (
                <AppBadge label={t('cropPlanning.organicBatch')} variant="organic" size="xs" />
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
                  {t('cropPlanning.availExpectedShort')}
                </AppText>
              </View>
              <View style={styles.statCol}>
                <AppText variant="h3" weight="bold" tabularNums>
                  {Math.round(detailCrop.progress || 0)}%
                </AppText>
                <AppText variant="caption" color={colors.text.muted}>
                  {t('cropPlanning.maturityProgress')}
                </AppText>
              </View>
              <View style={styles.statCol}>
                <AppText variant="bodySmall" weight="bold">
                  {formatDate(detailCrop.expected_harvest_date, locale)}
                </AppText>
                <AppText variant="caption" color={colors.text.muted}>
                  {t('cropPlanning.estHarvestShort')}
                </AppText>
              </View>
            </View>

            {detailCrop.notes ? (
              <AppText variant="bodySmall" color={colors.text.secondary}>
                {t('cropPlanning.notesPrefix', { notes: detailCrop.notes })}
              </AppText>
            ) : null}

            {detailCrop.stage_history && detailCrop.stage_history.length > 0 ? (
              <View style={styles.historyBlock}>
                <AppText variant="label" weight="bold">
                  {t('cropPlanning.stageProgressionLog')}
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
                      {getCropStageLabel(t, h.current_stage)}
                    </AppText>
                    {h.remarks ? (
                      <AppText variant="caption" color={colors.text.secondary}>
                        {h.remarks}
                      </AppText>
                    ) : null}
                    <AppText variant="caption" color={colors.text.muted}>
                      {formatDate(h.timestamp, locale)} • {h.updated_by_name}
                    </AppText>
                  </View>
                ))}
              </View>
            ) : null}

            <PrimaryButton
              title={t('cropPlanning.stageModalMobileTitle')}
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
        title={t('cropPlanning.mobileDeclineTitle')}
        description={t('cropPlanning.mobileDeclineDesc', {
          buyer: rejectTarget?.buyer_name || t('cropPlanning.thisBuyerFallback'),
          qty: rejectTarget?.quantity_reserved ?? 0,
          unit: getUnitLabel(t, rejectTarget?.unit || 'kg'),
          crop: rejectTarget?.crop_name || t('crops.farmCropDefault'),
        })}
        confirmLabel={t('reservations.declineBtn')}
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
