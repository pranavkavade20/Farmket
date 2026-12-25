import React, { useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { Banknote, CheckCircle2, Clock, IndianRupee, Wallet } from 'lucide-react-native';
import {
  fetchFarmerPayoutBatches,
  fetchFarmerPayoutSummary,
  fetchFarmerSettlementLedger,
  type FarmerPayoutBatch,
  type FarmerSettlementEntry,
} from '../../api/payouts';
import {
  AppBadge,
  AppCard,
  AppEmptyState,
  AppHeader,
  AppText,
  ErrorState,
  LoadingState,
  SecondaryButton,
  SegmentedControl,
} from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import { formatCurrency, formatDate } from '../../utils/format';

type TabKey = 'ledger' | 'batches';
type FilterKey = 'all' | 'online' | 'cod' | 'refunds';

const STATUS_BADGE_VARIANT: Record<string, 'success' | 'warning' | 'danger' | 'info' | 'neutral'> = {
  eligible: 'warning',
  batched: 'info',
  paid: 'success',
  reversed: 'neutral',
  direct_settled: 'neutral',
  draft: 'neutral',
  approved: 'info',
  failed: 'danger',
  cancelled: 'neutral',
};

export default function FarmerPayoutsScreen() {
  const { user } = useAuth();
  const { colors, radius } = useTheme();
  const { t, locale } = useI18n();
  const insets = useSafeAreaInsets();

  const [tab, setTab] = useState<TabKey>('ledger');
  const [filter, setFilter] = useState<FilterKey>('all');
  const [ledgerPage, setLedgerPage] = useState(1);
  const [batchPage, setBatchPage] = useState(1);

  const isFarmer = user?.user_type === 'farmer';

  const summaryQuery = useQuery({
    queryKey: ['farmer-payout-summary', user?.id],
    queryFn: fetchFarmerPayoutSummary,
    enabled: Boolean(user && isFarmer),
  });

  const ledgerQuery = useQuery({
    queryKey: ['farmer-payout-ledger', user?.id, filter, ledgerPage],
    queryFn: () => {
      const params: {
        page: number;
        page_size: number;
        settlement_mode?: string;
        entry_type?: string;
      } = { page: ledgerPage, page_size: 20 };
      if (filter === 'online') params.settlement_mode = 'platform_payout';
      if (filter === 'cod') params.settlement_mode = 'direct_cod';
      if (filter === 'refunds') params.entry_type = 'refund_debit';
      return fetchFarmerSettlementLedger(params);
    },
    enabled: Boolean(user && isFarmer),
  });

  const batchesQuery = useQuery({
    queryKey: ['farmer-payout-batches', user?.id, batchPage],
    queryFn: () => fetchFarmerPayoutBatches({ page: batchPage, page_size: 20 }),
    enabled: Boolean(user && isFarmer),
  });

  if (!user || !isFarmer) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background.main }]}>
        <AppHeader title={t('payouts.mobileTitle')} showBack />
        <ErrorState
          title={t('payouts.farmerOnlyTitle')}
          description={t('payouts.farmerOnlyDesc')}
        />
      </View>
    );
  }

  const isLoading =
    summaryQuery.isLoading && !summaryQuery.data && (ledgerQuery.isLoading || batchesQuery.isLoading);
  const isError = summaryQuery.isError && !summaryQuery.data;
  const isRefetching =
    summaryQuery.isRefetching || ledgerQuery.isRefetching || batchesQuery.isRefetching;

  const handleRefresh = () => {
    void summaryQuery.refetch();
    void ledgerQuery.refetch();
    void batchesQuery.refetch();
  };

  const summary = summaryQuery.data;
  const carryforward = Number(summary?.adjustment_carryforward || 0);
  const ledgerItems = ledgerQuery.data?.results ?? [];
  const ledgerTotalPages = Math.max(1, Math.ceil((ledgerQuery.data?.count ?? 0) / 20));
  const batchItems = batchesQuery.data?.results ?? [];
  const batchTotalPages = Math.max(1, Math.ceil((batchesQuery.data?.count ?? 0) / 20));

  const renderLedgerItem = (item: FarmerSettlementEntry) => {
    const netNum = Number(item.net_amount || 0);
    return (
      <AppCard
        key={item.id}
        variant="default"
        padding="md"
        borderRadius={radius.lg}
        style={styles.listCard}
      >
        <View style={styles.rowBetween}>
          <AppText variant="body" weight="semibold" tabularNums>
            {item.order_number}
          </AppText>
          <AppBadge
            label={t(`payouts.statusLabels.${item.status}`, item.status)}
            variant={STATUS_BADGE_VARIANT[item.status] ?? 'neutral'}
            size="sm"
          />
        </View>
        {item.product_name ? (
          <AppText variant="caption" color={colors.text.secondary} numberOfLines={1} style={styles.mt2}>
            {item.product_name}
          </AppText>
        ) : null}
        <View style={[styles.rowBetween, styles.mt8]}>
          <AppText variant="caption" color={colors.text.secondary}>
            {t(`payouts.typeLabels.${item.entry_type}`, item.entry_type)} ·{' '}
            {t(`payouts.channelLabels.${item.payment_channel}`, item.payment_channel)} ·{' '}
            {formatDate(item.created_at, locale)}
          </AppText>
          <AppText
            variant="body"
            weight="bold"
            color={netNum < 0 ? colors.status.dangerText : colors.text.primary}
            tabularNums
          >
            {formatCurrency(netNum)}
          </AppText>
        </View>
        <AppText variant="caption" color={colors.text.muted} style={styles.mt4}>
          {t('payouts.rateSnapshot', { rate: item.commission_rate })}
          {item.batch_number ? ` · ${item.batch_number}` : ''}
        </AppText>
      </AppCard>
    );
  };

  const renderBatchItem = (batch: FarmerPayoutBatch) => (
    <AppCard
      key={batch.id}
      variant="default"
      padding="md"
      borderRadius={radius.lg}
      style={styles.listCard}
    >
      <View style={styles.rowBetween}>
        <AppText variant="body" weight="semibold" tabularNums>
          {batch.batch_number}
        </AppText>
        <AppBadge
          label={t(`payouts.statusLabels.${batch.status}`, batch.status)}
          variant={STATUS_BADGE_VARIANT[batch.status] ?? 'neutral'}
          size="sm"
        />
      </View>
      <View style={[styles.rowBetween, styles.mt8]}>
        <AppText variant="caption" color={colors.text.secondary}>
          {t(`payouts.methodLabels.${batch.payout_method}`, batch.payout_method)} ·{' '}
          {formatDate(batch.paid_at || batch.approved_at || batch.created_at, locale)}
        </AppText>
        <AppText variant="body" weight="bold" color={colors.brand.text} tabularNums>
          {formatCurrency(Number(batch.net_payout_amount || 0))}
        </AppText>
      </View>
      {batch.external_reference ? (
        <AppText variant="caption" color={colors.text.secondary} style={styles.mt4} tabularNums>
          {t('payouts.colReference')}: {batch.external_reference}
        </AppText>
      ) : null}
      {batch.failure_reason ? (
        <AppText variant="caption" color={colors.status.dangerText} style={styles.mt4}>
          {t('payouts.failureReasonLabel')}: {batch.failure_reason}
        </AppText>
      ) : null}
    </AppCard>
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background.main }]}>
      <AppHeader title={t('payouts.mobileTitle')} showBack />

      {isLoading ? (
        <LoadingState />
      ) : isError ? (
        <ErrorState
          title={t('payouts.loadError')}
          description={t('payouts.loadError')}
          onRetry={handleRefresh}
        />
      ) : (
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom, 24) + 16 },
          ]}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={handleRefresh}
              tintColor={colors.brand.primary}
            />
          }
        >
          {carryforward > 0 ? (
            <AppCard
              variant="default"
              padding="md"
              borderRadius={radius.lg}
              style={[
                styles.alertCard,
                {
                  backgroundColor: colors.status.warningMuted,
                  borderColor: colors.status.warningText,
                },
              ]}
            >
              <AppText variant="caption" weight="bold" color={colors.status.warningText}>
                {t('payouts.carryforwardAlertTitle')}
              </AppText>
              <AppText variant="caption" color={colors.status.warningText} style={styles.mt2}>
                {t('payouts.carryforwardAlertDesc', { amount: formatCurrency(carryforward) })}
              </AppText>
            </AppCard>
          ) : null}

          <View style={styles.kpiRow}>
            <AppCard variant="default" padding="md" borderRadius={radius.lg} style={styles.kpiCard}>
              <Wallet size={16} color={colors.brand.text} />
              <AppText variant="caption" color={colors.text.secondary} style={styles.mt4} numberOfLines={1}>
                {t('payouts.kpiEligibleOnline')}
              </AppText>
              <AppText variant="h3" weight="bold" color={colors.brand.text} tabularNums numberOfLines={1}>
                {formatCurrency(Number(summary?.eligible_online_balance || 0))}
              </AppText>
            </AppCard>
            <AppCard variant="default" padding="md" borderRadius={radius.lg} style={styles.kpiCard}>
              <Clock size={16} color={colors.status.infoText} />
              <AppText variant="caption" color={colors.text.secondary} style={styles.mt4} numberOfLines={1}>
                {t('payouts.kpiInBatch')}
              </AppText>
              <AppText variant="h3" weight="bold" tabularNums numberOfLines={1}>
                {formatCurrency(Number(summary?.batched_amount || 0))}
              </AppText>
            </AppCard>
          </View>
          <View style={styles.kpiRow}>
            <AppCard variant="default" padding="md" borderRadius={radius.lg} style={styles.kpiCard}>
              <CheckCircle2 size={16} color={colors.status.successText} />
              <AppText variant="caption" color={colors.text.secondary} style={styles.mt4} numberOfLines={1}>
                {t('payouts.kpiPaidOut')}
              </AppText>
              <AppText variant="h3" weight="bold" tabularNums numberOfLines={1}>
                {formatCurrency(Number(summary?.paid_out_total || 0))}
              </AppText>
            </AppCard>
            <AppCard variant="default" padding="md" borderRadius={radius.lg} style={styles.kpiCard}>
              <Banknote size={16} color={colors.text.secondary} />
              <AppText variant="caption" color={colors.text.secondary} style={styles.mt4} numberOfLines={1}>
                {t('payouts.kpiCodCollected')}
              </AppText>
              <AppText variant="h3" weight="bold" tabularNums numberOfLines={1}>
                {formatCurrency(Number(summary?.cod_collected_total || 0))}
              </AppText>
            </AppCard>
          </View>

          <AppCard variant="default" padding="sm" borderRadius={radius.md} style={styles.noteCard}>
            <AppText variant="caption" color={colors.text.secondary}>
              {t('payouts.commissionNote', { rate: summary?.commission_rate_default || '0.00' })}
            </AppText>
            <AppText variant="caption" color={colors.text.muted} style={styles.mt4}>
              {t('payouts.codNotice')}
            </AppText>
          </AppCard>

          <View style={styles.mt12}>
            <SegmentedControl
              tabs={[
                { key: 'ledger', label: t('payouts.tabLedger') },
                { key: 'batches', label: t('payouts.tabBatches') },
              ]}
              activeTab={tab}
              onTabChange={(value) => setTab(value as TabKey)}
            />
          </View>

          {tab === 'ledger' ? (
            <>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipRow}
              >
                {(['all', 'online', 'cod', 'refunds'] as FilterKey[]).map((key) => {
                  const active = filter === key;
                  const labelMap: Record<FilterKey, string> = {
                    all: t('payouts.filterAll'),
                    online: t('payouts.filterOnline'),
                    cod: t('payouts.filterCod'),
                    refunds: t('payouts.filterRefunds'),
                  };
                  return (
                    <TouchableOpacity
                      key={key}
                      onPress={() => {
                        setFilter(key);
                        setLedgerPage(1);
                      }}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active ? colors.brand.soft : colors.background.surface,
                          borderColor: active ? colors.brand.primary : colors.border.subtle,
                          borderRadius: radius.pill,
                        },
                      ]}
                    >
                      <AppText
                        variant="caption"
                        weight="semibold"
                        color={active ? colors.brand.text : colors.text.secondary}
                      >
                        {labelMap[key]}
                      </AppText>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {ledgerItems.length === 0 ? (
                <AppEmptyState
                  icon={<IndianRupee size={32} color={colors.text.muted} />}
                  title={t('payouts.emptyLedgerTitle')}
                  description={t('payouts.emptyLedgerDesc')}
                />
              ) : (
                ledgerItems.map(renderLedgerItem)
              )}

              {ledgerTotalPages > 1 ? (
                <View style={styles.paginationRow}>
                  <SecondaryButton
                    title={t('payouts.prevPage')}
                    size="sm"
                    disabled={ledgerPage <= 1}
                    onPress={() => setLedgerPage((p) => Math.max(1, p - 1))}
                  />
                  <AppText variant="caption" color={colors.text.secondary} tabularNums>
                    {t('payouts.pageIndicator', { page: ledgerPage, total: ledgerTotalPages })}
                  </AppText>
                  <SecondaryButton
                    title={t('payouts.nextPage')}
                    size="sm"
                    disabled={ledgerPage >= ledgerTotalPages}
                    onPress={() => setLedgerPage((p) => Math.min(ledgerTotalPages, p + 1))}
                  />
                </View>
              ) : null}
            </>
          ) : (
            <>
              <View style={styles.mt12}>
                {batchItems.length === 0 ? (
                  <AppEmptyState
                    icon={<Banknote size={32} color={colors.text.muted} />}
                    title={t('payouts.emptyBatchesTitle')}
                    description={t('payouts.emptyBatchesDesc')}
                  />
                ) : (
                  batchItems.map(renderBatchItem)
                )}
              </View>
              {batchTotalPages > 1 ? (
                <View style={styles.paginationRow}>
                  <SecondaryButton
                    title={t('payouts.prevPage')}
                    size="sm"
                    disabled={batchPage <= 1}
                    onPress={() => setBatchPage((p) => Math.max(1, p - 1))}
                  />
                  <AppText variant="caption" color={colors.text.secondary} tabularNums>
                    {t('payouts.pageIndicator', { page: batchPage, total: batchTotalPages })}
                  </AppText>
                  <SecondaryButton
                    title={t('payouts.nextPage')}
                    size="sm"
                    disabled={batchPage >= batchTotalPages}
                    onPress={() => setBatchPage((p) => Math.min(batchTotalPages, p + 1))}
                  />
                </View>
              ) : null}
            </>
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { padding: 16, gap: 10 },
  kpiRow: { flexDirection: 'row', gap: 10 },
  kpiCard: { flex: 1 },
  alertCard: { borderWidth: 1, marginBottom: 4 },
  noteCard: { marginTop: 2 },
  chipRow: { gap: 8, paddingVertical: 10 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1 },
  listCard: { marginBottom: 8 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  paginationRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
  mt2: { marginTop: 2 },
  mt4: { marginTop: 4 },
  mt8: { marginTop: 8 },
  mt12: { marginTop: 12 },
});
