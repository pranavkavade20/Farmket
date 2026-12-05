import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Image,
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
  CalendarClock,
  CheckCircle2,
  Leaf,
  MessageCircle,
  Sprout,
  XCircle,
} from 'lucide-react-native';
import { getOrCreateConversation } from '../api/chat';
import {
  approveReservation,
  cancelReservation,
  CropReservation,
  fetchReservations,
  rejectReservation,
} from '../api/crops';
import {
  AppBadge,
  AppCard,
  AppHeader,
  AppText,
  ConfirmationDialog,
  EmptyState,
  ErrorState,
  LoadingState,
  PrimaryButton,
  SecondaryButton,
} from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { formatCurrency, formatDate } from '../utils/format';

type StatusTab = 'ALL' | 'PENDING' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED';

const TABS: { key: StatusTab; label: string }[] = [
  { key: 'ALL', label: 'All' },
  { key: 'PENDING', label: 'Pending' },
  { key: 'CONFIRMED', label: 'Confirmed' },
  { key: 'COMPLETED', label: 'Completed' },
  { key: 'CANCELLED', label: 'Cancelled' },
];

export default function PreBookingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { colors, radius } = useTheme();
  const { user } = useAuth();

  const [tab, setTab] = useState<StatusTab>('ALL');
  const [busyId, setBusyId] = useState<number | null>(null);
  const [confirmAction, setConfirmAction] = useState<{
    type: 'reject' | 'cancel';
    item: CropReservation;
  } | null>(null);
  const [messagingId, setMessagingId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const isFarmer = user?.user_type === 'farmer';

  const {
    data: reservations = [],
    isLoading,
    isError,
    refetch,
    isRefetching,
  } = useQuery({
    queryKey: ['reservations', user?.id, user?.user_type],
    queryFn: fetchReservations,
    enabled: Boolean(user),
  });

  const counts = useMemo(() => {
    const map: Record<StatusTab, number> = {
      ALL: reservations.length,
      PENDING: 0,
      CONFIRMED: 0,
      COMPLETED: 0,
      CANCELLED: 0,
    };
    for (const r of reservations) {
      const st = (r.reservation_status || 'PENDING').toUpperCase() as StatusTab;
      if (st in map) map[st] += 1;
    }
    return map;
  }, [reservations]);

  const filtered = useMemo(() => {
    if (tab === 'ALL') return reservations;
    return reservations.filter(
      (r) => (r.reservation_status || '').toUpperCase() === tab
    );
  }, [reservations, tab]);

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ['reservations'] });
    await queryClient.invalidateQueries({ queryKey: ['farmer-reservations'] });
    await queryClient.invalidateQueries({ queryKey: ['farmer-reservations-preview'] });
    await queryClient.invalidateQueries({ queryKey: ['farmer-crops'] });
  };

  const handleApprove = async (item: CropReservation) => {
    setActionError(null);
    setActionNotice(null);
    setBusyId(item.id);
    try {
      await approveReservation(item.id);
      await invalidate();
      setActionNotice(`Approved pre-booking for ${item.crop_name}.`);
    } catch {
      setActionError('Unable to approve pre-booking right now.');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmedRejectOrCancel = async () => {
    if (!confirmAction) return;
    setActionError(null);
    setActionNotice(null);
    setBusyId(confirmAction.item.id);
    try {
      if (confirmAction.type === 'reject') {
        await rejectReservation(confirmAction.item.id);
        setActionNotice('Pre-booking declined.');
      } else {
        await cancelReservation(confirmAction.item.id);
        setActionNotice('Pre-booking cancelled.');
      }
      setConfirmAction(null);
      await invalidate();
    } catch {
      setActionError('Could not update pre-booking status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleChat = async (resItem: CropReservation) => {
    const peerId = isFarmer ? resItem.buyer : resItem.farmer_id;
    if (!peerId) return;
    setMessagingId(resItem.id);
    try {
      const conv = await getOrCreateConversation(peerId);
      router.push(`/chat/${conv.id}`);
    } catch {
      setActionError('Could not open chat conversation.');
    } finally {
      setMessagingId(null);
    }
  };

  if (!user) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background.main }]}>
        <AppHeader title="Pre-Bookings" showBack />
        <EmptyState
          icon={<CalendarClock size={36} color={colors.brand.text} />}
          title="Sign in to view pre-bookings"
          description="Track upcoming harvest reservations directly linked to farmers' live crop cycles."
          actionTitle="Sign In"
          onAction={() => router.push('/(auth)/login')}
        />
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background.main }]}>
      <AppHeader
        title={isFarmer ? 'Harvest Pre-Bookings' : 'My Pre-Bookings'}
        subtitle={
          isFarmer
            ? 'Approve or review reserved upcoming crop yield'
            : 'Reserve upcoming harvests directly from growers'
        }
        showBack
      />

      {isLoading && reservations.length === 0 ? (
        <LoadingState message="Loading harvest pre-bookings..." />
      ) : (
        <FlatList<CropReservation>
          data={filtered}
          keyExtractor={(item) => String(item.id)}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: Math.max(insets.bottom, 16) + 32 },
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
                    styles.banner,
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

              {actionNotice ? (
                <View
                  style={[
                    styles.banner,
                    {
                      backgroundColor: colors.brand.soft,
                      borderColor: colors.brand.primary,
                      borderRadius: radius.md,
                    },
                  ]}
                >
                  <AppText variant="bodySmall" color={colors.brand.text} weight="semibold">
                    {actionNotice}
                  </AppText>
                </View>
              ) : null}

              <View style={styles.kpiStrip}>
                <AppCard variant="elevated" padding="sm" style={styles.kpiTile}>
                  <AppText variant="h3" weight="bold" color={colors.status.warningText} tabularNums>
                    {counts.PENDING}
                  </AppText>
                  <AppText variant="caption" color={colors.text.muted}>
                    Pending
                  </AppText>
                </AppCard>
                <AppCard variant="elevated" padding="sm" style={styles.kpiTile}>
                  <AppText variant="h3" weight="bold" color={colors.brand.text} tabularNums>
                    {counts.CONFIRMED}
                  </AppText>
                  <AppText variant="caption" color={colors.text.muted}>
                    Confirmed
                  </AppText>
                </AppCard>
                <AppCard variant="elevated" padding="sm" style={styles.kpiTile}>
                  <AppText variant="h3" weight="bold" tabularNums>
                    {counts.COMPLETED}
                  </AppText>
                  <AppText variant="caption" color={colors.text.muted}>
                    Fulfilled
                  </AppText>
                </AppCard>
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipsRow}
              >
                {TABS.map((t) => {
                  const active = tab === t.key;
                  return (
                    <TouchableOpacity
                      key={t.key}
                      onPress={() => setTab(t.key)}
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
                        {t.label} ({counts[t.key]})
                      </AppText>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          }
          renderItem={({ item }) => {
            const st = (item.reservation_status || 'PENDING').toUpperCase();
            const isPending = st === 'PENDING';
            const isBusy = busyId === item.id;
            const totalEst =
              item.price !== undefined
                ? Number(item.price) * Number(item.quantity_reserved || 0)
                : null;
            const canChat = isFarmer ? Boolean(item.buyer) : Boolean(item.farmer_id);

            return (
              <AppCard variant="elevated" padding="md" style={styles.resCard}>
                <View style={styles.resHeader}>
                  <TouchableOpacity
                    disabled={!item.product_slug}
                    onPress={() =>
                      item.product_slug
                        ? router.push(`/product/${item.product_slug}`)
                        : undefined
                    }
                    style={[
                      styles.thumb,
                      {
                        backgroundColor: colors.background.elevated,
                        borderRadius: radius.md,
                      },
                    ]}
                  >
                    {item.image ? (
                      <Image
                        source={{ uri: item.image }}
                        style={styles.thumbImg}
                        resizeMode="cover"
                      />
                    ) : (
                      <Leaf size={22} color={colors.brand.text} />
                    )}
                  </TouchableOpacity>

                  <View style={styles.flexOne}>
                    <View style={styles.titleRow}>
                      <AppText
                        variant="bodyLarge"
                        weight="bold"
                        numberOfLines={1}
                        style={styles.flexOne}
                        onPress={() =>
                          item.product_slug
                            ? router.push(`/product/${item.product_slug}`)
                            : undefined
                        }
                      >
                        {item.crop_name}
                      </AppText>
                      <AppBadge
                        label={st}
                        variant={
                          st === 'CONFIRMED' || st === 'COMPLETED'
                            ? 'success'
                            : st === 'CANCELLED'
                            ? 'danger'
                            : 'warning'
                        }
                        size="xs"
                      />
                    </View>

                    <AppText variant="caption" color={colors.text.secondary}>
                      {isFarmer
                        ? `Buyer: ${item.buyer_name}`
                        : `Farm: ${item.farmer_name || 'Verified Farmer'}`}
                    </AppText>

                    <View style={styles.metaBadges}>
                      {item.crop_stage ? (
                        <AppBadge
                          label={item.crop_stage.replace('_', ' ')}
                          variant="cropStage"
                          stage={item.crop_stage}
                          size="xs"
                        />
                      ) : null}
                      {item.expected_harvest_date ? (
                        <AppText variant="caption" color={colors.text.muted}>
                          Harvest: {formatDate(item.expected_harvest_date)}
                        </AppText>
                      ) : null}
                    </View>
                  </View>
                </View>

                <View
                  style={[
                    styles.qtySummary,
                    {
                      backgroundColor: colors.background.container,
                      borderRadius: radius.md,
                    },
                  ]}
                >
                  <View>
                    <AppText variant="caption" color={colors.text.muted}>
                      Reserved Yield
                    </AppText>
                    <AppText variant="body" weight="bold" color={colors.brand.text} tabularNums>
                      {item.quantity_reserved} {item.unit || 'kg'}
                    </AppText>
                  </View>

                  {totalEst !== null && Number.isFinite(totalEst) && totalEst > 0 ? (
                    <View style={styles.rightAlign}>
                      <AppText variant="caption" color={colors.text.muted}>
                        Est. Value
                      </AppText>
                      <AppText variant="body" weight="bold" tabularNums>
                        {formatCurrency(totalEst)}
                      </AppText>
                    </View>
                  ) : (
                    <View style={styles.rightAlign}>
                      <AppText variant="caption" color={colors.text.muted}>
                        Requested
                      </AppText>
                      <AppText variant="caption" weight="semibold">
                        {formatDate(item.reserved_at)}
                      </AppText>
                    </View>
                  )}
                </View>

                <View style={styles.actionsRow}>
                  {canChat ? (
                    <SecondaryButton
                      title="Chat"
                      size="sm"
                      loading={messagingId === item.id}
                      leftIcon={<MessageCircle size={15} color={colors.brand.text} />}
                      onPress={() => handleChat(item)}
                    />
                  ) : null}

                  {isFarmer && isPending ? (
                    <>
                      <SecondaryButton
                        title="Decline"
                        size="sm"
                        disabled={isBusy}
                        leftIcon={<XCircle size={15} color={colors.status.danger} />}
                        onPress={() => setConfirmAction({ type: 'reject', item })}
                      />
                      <PrimaryButton
                        title="Approve"
                        size="sm"
                        loading={isBusy}
                        leftIcon={<CheckCircle2 size={15} color={colors.text.onPrimary} />}
                        onPress={() => handleApprove(item)}
                        style={styles.flexOne}
                      />
                    </>
                  ) : null}

                  {!isFarmer && (isPending || st === 'CONFIRMED') ? (
                    <SecondaryButton
                      title="Cancel Reservation"
                      size="sm"
                      disabled={isBusy}
                      onPress={() => setConfirmAction({ type: 'cancel', item })}
                      style={styles.flexOne}
                    />
                  ) : null}
                </View>
              </AppCard>
            );
          }}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          ListEmptyComponent={
            isError ? (
              <ErrorState
                title="Could not load pre-bookings"
                description="Please check your connection and try again."
                onRetry={() => refetch()}
                retrying={isRefetching}
              />
            ) : (
              <EmptyState
                icon={<Sprout size={36} color={colors.brand.text} />}
                title={
                  tab !== 'ALL'
                    ? `No ${tab.toLowerCase()} pre-bookings`
                    : 'No pre-bookings yet'
                }
                description={
                  isFarmer
                    ? 'When buyers reserve future harvests from your crop cycles, their requests appear here.'
                    : 'Browse upcoming crop harvests in the marketplace to reserve produce before it hits the market.'
                }
                actionTitle={
                  tab !== 'ALL'
                    ? 'Show All'
                    : isFarmer
                    ? 'Manage Live Crops'
                    : 'Explore Pre-Bookings'
                }
                onAction={() => {
                  if (tab !== 'ALL') {
                    setTab('ALL');
                  } else if (isFarmer) {
                    router.push('/farmer/crops');
                  } else {
                    router.push('/marketplace?prebookable=true');
                  }
                }}
              />
            )
          }
        />
      )}

      <ConfirmationDialog
        visible={Boolean(confirmAction)}
        title={
          confirmAction?.type === 'reject'
            ? 'Decline pre-booking request?'
            : 'Cancel your pre-booking?'
        }
        description={
          confirmAction?.type === 'reject'
            ? `Decline ${confirmAction.item.buyer_name}'s request for ${confirmAction.item.quantity_reserved} ${confirmAction.item.unit || 'kg'} of ${confirmAction.item.crop_name}?`
            : `Cancel your reservation for ${confirmAction?.item.quantity_reserved} ${confirmAction?.item.unit || 'kg'} of ${confirmAction?.item.crop_name}?`
        }
        confirmLabel={confirmAction?.type === 'reject' ? 'Decline' : 'Cancel Reservation'}
        destructive
        loading={busyId !== null}
        onConfirm={handleConfirmedRejectOrCancel}
        onCancel={() => setConfirmAction(null)}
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
  banner: {
    padding: 10,
    borderWidth: 1,
  },
  kpiStrip: {
    flexDirection: 'row',
    gap: 8,
  },
  kpiTile: {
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
  resCard: {
    gap: 12,
  },
  resHeader: {
    flexDirection: 'row',
    gap: 12,
  },
  thumb: {
    width: 60,
    height: 60,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  thumbImg: {
    width: '100%',
    height: '100%',
  },
  flexOne: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  metaBadges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  qtySummary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  rightAlign: {
    alignItems: 'flex-end',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  separator: {
    height: 12,
  },
});
