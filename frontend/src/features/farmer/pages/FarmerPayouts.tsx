import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  AppIcon,
  Badge,
  Button,
  DataTable,
  ErrorState,
  Modal,
  PageHeader,
  WorkspacePage,
  WorkspaceState,
  type BadgeVariant,
  type ColumnDef,
} from '@/components/ui';
import { KPICard } from '@/components/charts';
import { useAuth } from '@/features/auth';
import {
  payoutService,
  type FarmerPayoutBatch,
  type FarmerPayoutSummary,
  type FarmerSettlementEntry,
} from '@/features/orders/services/payoutService';
import { useSEO } from '@/hooks';
import { useI18n } from '@/i18n/I18nContext';
import {
  cn,
  extractApiErrorMessage,
  formatCurrencyINR,
  formatDate,
  parseNumericValue,
} from '@/lib/utils';

type TabKey = 'ledger' | 'batches';
type LedgerFilterKey = 'all' | 'online' | 'cod' | 'refunds' | 'eligible' | 'paid';

const ENTRY_STATUS_VARIANT: Record<string, BadgeVariant> = {
  eligible: 'warning',
  batched: 'info',
  paid: 'success',
  reversed: 'neutral',
  direct_settled: 'neutral',
};

const BATCH_STATUS_VARIANT: Record<string, BadgeVariant> = {
  draft: 'neutral',
  approved: 'info',
  paid: 'success',
  failed: 'danger',
  cancelled: 'neutral',
};

export const FarmerPayouts: React.FC = () => {
  const { t, locale } = useI18n();
  const { user } = useAuth();
  const isFarmer = user?.user_type === 'farmer';

  useSEO({
    title: t('payouts.seoTitle'),
    description: t('payouts.seoDesc'),
  });

  const [tab, setTab] = useState<TabKey>('ledger');
  const [ledgerFilter, setLedgerFilter] = useState<LedgerFilterKey>('all');
  const [ledgerPage, setLedgerPage] = useState(1);
  const [batchPage, setBatchPage] = useState(1);
  const [reloadTick, setReloadTick] = useState(0);

  const [summary, setSummary] = useState<FarmerPayoutSummary | null>(null);
  const [ledgerRows, setLedgerRows] = useState<FarmerSettlementEntry[]>([]);
  const [ledgerTotal, setLedgerTotal] = useState(0);
  const [batches, setBatches] = useState<FarmerPayoutBatch[]>([]);
  const [batchTotal, setBatchTotal] = useState(0);
  const [settledKey, setSettledKey] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [selectedBatch, setSelectedBatch] = useState<FarmerPayoutBatch | null>(null);
  const [loadingBatchDetail, setLoadingBatchDetail] = useState(false);

  const requestKey = `${user?.id ?? 0}|${ledgerFilter}|${ledgerPage}|${batchPage}|${reloadTick}`;
  const loading = isFarmer && settledKey !== requestKey;

  useEffect(() => {
    if (!isFarmer) return;
    let cancelled = false;

    const ledgerParams: Record<string, string | number> = {
      page: ledgerPage,
      page_size: 20,
    };
    if (ledgerFilter === 'online') ledgerParams.settlement_mode = 'platform_payout';
    if (ledgerFilter === 'cod') ledgerParams.settlement_mode = 'direct_cod';
    if (ledgerFilter === 'refunds') ledgerParams.entry_type = 'refund_debit';
    if (ledgerFilter === 'eligible') ledgerParams.status = 'eligible';
    if (ledgerFilter === 'paid') ledgerParams.status = 'paid';

    Promise.all([
      payoutService.getSummary(),
      payoutService.getLedger(ledgerParams),
      payoutService.getBatches({ page: batchPage, page_size: 20 }),
    ])
      .then(([summaryRes, ledgerRes, batchRes]) => {
        if (cancelled) return;
        setSummary(summaryRes);
        setLedgerRows(ledgerRes.results || []);
        setLedgerTotal(ledgerRes.count || 0);
        setBatches(batchRes.results || []);
        setBatchTotal(batchRes.count || 0);
        setErrorMsg(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setErrorMsg(extractApiErrorMessage(err, t('payouts.loadError')));
      })
      .finally(() => {
        if (!cancelled) setSettledKey(requestKey);
      });

    return () => {
      cancelled = true;
    };
  }, [isFarmer, ledgerFilter, ledgerPage, batchPage, reloadTick, requestKey, t]);

  const handleOpenBatchDetail = async (batch: FarmerPayoutBatch) => {
    setSelectedBatch(batch);
    setLoadingBatchDetail(true);
    try {
      const detail = await payoutService.getBatchDetail(batch.id);
      setSelectedBatch(detail);
    } catch {
      // Keep summary data visible if detail fetch fails
    } finally {
      setLoadingBatchDetail(false);
    }
  };

  const formatMoney = (value: string | number | null | undefined) =>
    formatCurrencyINR(parseNumericValue(value ?? 0));

  const formatShortDate = (value?: string | null) =>
    value ? formatDate(value, { day: 'numeric', month: 'short', year: 'numeric' }, locale) : '—';

  const ledgerColumns = useMemo<ColumnDef<FarmerSettlementEntry>[]>(
    () => [
      {
        key: 'created_at',
        header: t('payouts.colDate'),
        render: (row) => (
          <span className="type-caption text-on-surface-variant whitespace-nowrap tabular-nums">
            {formatShortDate(row.created_at)}
          </span>
        ),
      },
      {
        key: 'order_number',
        header: t('payouts.colOrder'),
        render: (row) => (
          <div className="min-w-0">
            <div className="type-label text-on-surface tabular-nums">{row.order_number}</div>
            {row.product_name ? (
              <div className="type-caption text-on-surface-variant truncate max-w-[180px]">
                {row.product_name}
              </div>
            ) : null}
          </div>
        ),
      },
      {
        key: 'entry_type',
        header: t('payouts.colType'),
        render: (row) => (
          <div className="flex flex-col gap-1 items-start">
            <Badge variant={row.entry_type === 'refund_debit' ? 'danger' : 'neutral'} size="sm">
              {t(`payouts.typeLabels.${row.entry_type}`, row.entry_type)}
            </Badge>
            {(row.metadata as Record<string, unknown> | undefined)?.post_payout === true ? (
              <span className="type-caption text-warning">
                {t('payouts.postPayoutBadge')}
              </span>
            ) : null}
          </div>
        ),
      },
      {
        key: 'payment_channel',
        header: t('payouts.colChannel'),
        render: (row) => (
          <span className="type-caption font-medium text-on-surface-variant">
            {t(`payouts.channelLabels.${row.payment_channel}`, row.payment_channel)}
          </span>
        ),
      },
      {
        key: 'gross_amount',
        header: t('payouts.colGross'),
        align: 'right',
        render: (row) => (
          <span className="type-caption tabular-nums text-on-surface">
            {formatMoney(row.gross_amount)}
          </span>
        ),
      },
      {
        key: 'commission_amount',
        header: t('payouts.colCommission'),
        align: 'right',
        render: (row) => (
          <div className="text-right tabular-nums">
            <div className="type-caption text-on-surface-variant">
              {formatMoney(row.commission_amount)}
            </div>
            <div className="text-[11px] text-on-surface-variant/80">
              {t('payouts.rateSnapshot', { rate: row.commission_rate })}
            </div>
          </div>
        ),
      },
      {
        key: 'net_amount',
        header: t('payouts.colNet'),
        align: 'right',
        render: (row) => (
          <span
            className={cn(
              'type-label tabular-nums',
              parseNumericValue(row.net_amount) < 0 ? 'text-danger' : 'text-on-surface'
            )}
          >
            {formatMoney(row.net_amount)}
          </span>
        ),
      },
      {
        key: 'status',
        header: t('payouts.colStatus'),
        render: (row) => (
          <div className="flex flex-col gap-1 items-start">
            <Badge variant={ENTRY_STATUS_VARIANT[row.status] ?? 'neutral'} size="sm">
              {t(`payouts.statusLabels.${row.status}`, row.status)}
            </Badge>
            {row.batch_number ? (
              <span className="text-[11px] text-on-surface-variant tabular-nums">
                {row.batch_number}
              </span>
            ) : null}
          </div>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, locale]
  );

  const batchColumns = useMemo<ColumnDef<FarmerPayoutBatch>[]>(
    () => [
      {
        key: 'batch_number',
        header: t('payouts.colBatch'),
        render: (row) => (
          <span className="type-label text-on-surface tabular-nums">{row.batch_number}</span>
        ),
      },
      {
        key: 'created_at',
        header: t('payouts.colDate'),
        render: (row) => (
          <span className="type-caption text-on-surface-variant tabular-nums whitespace-nowrap">
            {formatShortDate(row.paid_at || row.approved_at || row.created_at)}
          </span>
        ),
      },
      {
        key: 'payout_method',
        header: t('payouts.colMethod'),
        render: (row) => (
          <span className="type-caption text-on-surface">
            {t(`payouts.methodLabels.${row.payout_method}`, row.payout_method)}
          </span>
        ),
      },
      {
        key: 'entry_count',
        header: t('payouts.colEntries'),
        align: 'right',
        render: (row) => (
          <span className="type-caption tabular-nums text-on-surface-variant">
            {row.entry_count}
          </span>
        ),
      },
      {
        key: 'net_payout_amount',
        header: t('payouts.colNet'),
        align: 'right',
        render: (row) => (
          <span className="type-label tabular-nums text-on-surface">
            {formatMoney(row.net_payout_amount)}
          </span>
        ),
      },
      {
        key: 'external_reference',
        header: t('payouts.colReference'),
        render: (row) => (
          <span className="type-caption tabular-nums text-on-surface-variant">
            {row.external_reference || '—'}
          </span>
        ),
      },
      {
        key: 'status',
        header: t('payouts.colStatus'),
        render: (row) => (
          <Badge variant={BATCH_STATUS_VARIANT[row.status] ?? 'neutral'} size="sm">
            {t(`payouts.statusLabels.${row.status}`, row.status)}
          </Badge>
        ),
      },
      {
        key: 'actions',
        header: t('payouts.colActions'),
        align: 'right',
        render: (row) => (
          <Button variant="ghost" size="sm" onClick={() => handleOpenBatchDetail(row)}>
            {t('payouts.viewDetails')}
          </Button>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, locale]
  );

  if (!isFarmer) {
    return (
      <WorkspacePage>
        <WorkspaceState>
          <ErrorState
            title={t('payouts.farmerOnlyTitle')}
            description={t('payouts.farmerOnlyDesc')}
          />
        </WorkspaceState>
      </WorkspacePage>
    );
  }

  const carryforward = parseNumericValue(summary?.adjustment_carryforward ?? 0);
  const ledgerPages = Math.max(1, Math.ceil(ledgerTotal / 20));
  const batchPages = Math.max(1, Math.ceil(batchTotal / 20));

  const filterChips: Array<{ id: LedgerFilterKey; label: string }> = [
    { id: 'all', label: t('payouts.filterAll') },
    { id: 'online', label: t('payouts.filterOnline') },
    { id: 'cod', label: t('payouts.filterCod') },
    { id: 'refunds', label: t('payouts.filterRefunds') },
    { id: 'eligible', label: t('payouts.filterEligible') },
    { id: 'paid', label: t('payouts.filterPaid') },
  ];

  return (
    <WorkspacePage>
      <PageHeader
        title={t('payouts.pageTitle')}
        description={t('payouts.pageSubtitle')}
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => setReloadTick((prev) => prev + 1)}
            leftIcon={<AppIcon name="refresh" size="sm" />}
          >
            {t('payouts.refresh')}
          </Button>
        }
      />

      {errorMsg ? (
        <Alert variant="danger" title={t('payouts.loadError')} className="mb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>{errorMsg}</span>
            <Button variant="outline" size="sm" onClick={() => setReloadTick((prev) => prev + 1)}>
              {t('payouts.retry')}
            </Button>
          </div>
        </Alert>
      ) : null}

      {carryforward > 0 ? (
        <Alert variant="warning" title={t('payouts.carryforwardAlertTitle')} className="mb-4">
          {t('payouts.carryforwardAlertDesc', { amount: formatMoney(carryforward) })}
        </Alert>
      ) : null}

      {/* KPI Grid — Online Payable clearly separated from Direct COD */}
      <div className="grid grid-cols-1 min-[600px]:grid-cols-2 min-[1200px]:grid-cols-4 gap-4 mb-5">
        <KPICard
          title={t('payouts.kpiEligibleOnline')}
          value={formatMoney(summary?.eligible_online_balance ?? 0)}
          description={t('payouts.kpiEligibleOnlineSub', {
            count: summary?.eligible_entry_count ?? 0,
          })}
          icon={<AppIcon name="rupee" size="md" />}
          variant="brand"
        />
        <KPICard
          title={t('payouts.kpiInBatch')}
          value={formatMoney(summary?.batched_amount ?? 0)}
          description={t('payouts.kpiInBatchSub', {
            count: summary?.active_batch_count ?? 0,
          })}
          icon={<AppIcon name="clock" size="md" />}
          variant="info"
        />
        <KPICard
          title={t('payouts.kpiPaidOut')}
          value={formatMoney(summary?.paid_out_total ?? 0)}
          description={t('payouts.kpiPaidOutSub', {
            count: summary?.paid_batch_count ?? 0,
          })}
          icon={<AppIcon name="check-circle" size="md" />}
          variant="emerald"
        />
        <KPICard
          title={t('payouts.kpiCodCollected')}
          value={formatMoney(summary?.cod_collected_total ?? 0)}
          description={t('payouts.kpiCodCollectedSub')}
          icon={<AppIcon name="bag" size="md" />}
          variant="purple"
        />
      </div>

      {/* Info strip with commission & COD distinction */}
      <div className="grid grid-cols-1 min-[840px]:grid-cols-2 gap-3 mb-6">
        <div className="rounded-[var(--radius-card)] border border-outline-variant bg-surface-container/60 p-4">
          <div className="type-caption text-on-surface-variant">
            {t('payouts.commissionNote', { rate: summary?.commission_rate_default ?? '0.00' })}
          </div>
          <div className="mt-2 flex flex-wrap gap-4 type-caption tabular-nums">
            <span>
              {t('payouts.kpiGrossSales')}:{' '}
              <strong className="text-on-surface">{formatMoney(summary?.gross_sales_total ?? 0)}</strong>
            </span>
            <span>
              {t('payouts.kpiCommission')}:{' '}
              <strong className="text-on-surface">{formatMoney(summary?.commission_total ?? 0)}</strong>
            </span>
            <span>
              {t('payouts.kpiRefundDebits')}:{' '}
              <strong className="text-danger">{formatMoney(summary?.refund_debit_total ?? 0)}</strong>
            </span>
          </div>
        </div>
        <div className="rounded-[var(--radius-card)] border border-outline-variant bg-surface-container/60 p-4 type-caption text-on-surface-variant">
          {t('payouts.codNotice')}
        </div>
      </div>

      {/* Section Switcher */}
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <button
          type="button"
          onClick={() => setTab('ledger')}
          className={cn(
            'min-h-[40px] px-4 rounded-[var(--radius-full)] type-label border transition-colors',
            tab === 'ledger'
              ? 'bg-primary-container text-on-primary-container border-primary/30'
              : 'bg-surface border-outline-variant text-on-surface-variant hover:text-on-surface'
          )}
        >
          {t('payouts.tabLedger')}
        </button>
        <button
          type="button"
          onClick={() => setTab('batches')}
          className={cn(
            'min-h-[40px] px-4 rounded-[var(--radius-full)] type-label border transition-colors',
            tab === 'batches'
              ? 'bg-primary-container text-on-primary-container border-primary/30'
              : 'bg-surface border-outline-variant text-on-surface-variant hover:text-on-surface'
          )}
        >
          {t('payouts.tabBatches')}
        </button>
      </div>

      {tab === 'ledger' ? (
        <>
          <DataTable
            toolbar={
              <div className="flex flex-wrap items-center gap-2">
                {filterChips.map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => {
                      setLedgerFilter(chip.id);
                      setLedgerPage(1);
                    }}
                    className={cn(
                      'px-3 py-1.5 rounded-[var(--radius-full)] type-caption font-medium border transition-colors',
                      ledgerFilter === chip.id
                        ? 'bg-secondary-container text-on-secondary-container border-primary/20'
                        : 'bg-surface border-outline-variant text-on-surface-variant hover:text-on-surface'
                    )}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            }
            columns={ledgerColumns}
            data={ledgerRows}
            isLoading={loading}
            skeletonRows={6}
            emptyState={{
              icon: <AppIcon name="rupee" size="xl" className="text-on-surface-variant" />,
              title: t('payouts.emptyLedgerTitle'),
              description: t('payouts.emptyLedgerDesc'),
            }}
          />
          {ledgerPages > 1 ? (
            <div className="mt-4 flex items-center justify-between gap-3">
              <span className="type-caption text-on-surface-variant tabular-nums">
                {t('payouts.pageIndicator', { page: ledgerPage, total: ledgerPages })}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={ledgerPage <= 1}
                  onClick={() => setLedgerPage((p) => Math.max(1, p - 1))}
                >
                  {t('payouts.prevPage')}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={ledgerPage >= ledgerPages}
                  onClick={() => setLedgerPage((p) => Math.min(ledgerPages, p + 1))}
                >
                  {t('payouts.nextPage')}
                </Button>
              </div>
            </div>
          ) : null}
        </>
      ) : (
        <>
          <DataTable
            columns={batchColumns}
            data={batches}
            isLoading={loading}
            skeletonRows={5}
            emptyState={{
              icon: <AppIcon name="layers" size="xl" className="text-on-surface-variant" />,
              title: t('payouts.emptyBatchesTitle'),
              description: t('payouts.emptyBatchesDesc'),
            }}
          />
          {batchPages > 1 ? (
            <div className="mt-4 flex items-center justify-between gap-3">
              <span className="type-caption text-on-surface-variant tabular-nums">
                {t('payouts.pageIndicator', { page: batchPage, total: batchPages })}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={batchPage <= 1}
                  onClick={() => setBatchPage((p) => Math.max(1, p - 1))}
                >
                  {t('payouts.prevPage')}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={batchPage >= batchPages}
                  onClick={() => setBatchPage((p) => Math.min(batchPages, p + 1))}
                >
                  {t('payouts.nextPage')}
                </Button>
              </div>
            </div>
          ) : null}
        </>
      )}

      {/* Batch Detail Modal */}
      <Modal
        isOpen={Boolean(selectedBatch)}
        onClose={() => setSelectedBatch(null)}
        title={t('payouts.batchDetailTitle')}
        description={selectedBatch?.batch_number}
        size="lg"
      >
        {selectedBatch ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 min-[600px]:grid-cols-4 gap-3">
              <div className="p-3 rounded-[var(--radius-sm)] bg-surface-container">
                <div className="type-caption text-on-surface-variant">{t('payouts.colGross')}</div>
                <div className="type-label tabular-nums">{formatMoney(selectedBatch.gross_total)}</div>
              </div>
              <div className="p-3 rounded-[var(--radius-sm)] bg-surface-container">
                <div className="type-caption text-on-surface-variant">{t('payouts.colCommission')}</div>
                <div className="type-label tabular-nums">{formatMoney(selectedBatch.commission_total)}</div>
              </div>
              <div className="p-3 rounded-[var(--radius-sm)] bg-surface-container">
                <div className="type-caption text-on-surface-variant">{t('payouts.kpiRefundDebits')}</div>
                <div className="type-label tabular-nums text-danger">{formatMoney(selectedBatch.refund_debit_total)}</div>
              </div>
              <div className="p-3 rounded-[var(--radius-sm)] bg-primary-container/50">
                <div className="type-caption text-on-surface-variant">{t('payouts.colNet')}</div>
                <div className="type-label tabular-nums text-on-surface">{formatMoney(selectedBatch.net_payout_amount)}</div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 type-caption text-on-surface-variant">
              <Badge variant={BATCH_STATUS_VARIANT[selectedBatch.status] ?? 'neutral'} size="sm">
                {t(`payouts.statusLabels.${selectedBatch.status}`, selectedBatch.status)}
              </Badge>
              <span>{t(`payouts.methodLabels.${selectedBatch.payout_method}`, selectedBatch.payout_method)}</span>
              {selectedBatch.external_reference ? (
                <span className="tabular-nums font-medium text-on-surface">
                  {t('payouts.colReference')}: {selectedBatch.external_reference}
                </span>
              ) : null}
              <span>
                {selectedBatch.paid_at
                  ? t('payouts.paidAtLabel', { date: formatShortDate(selectedBatch.paid_at) })
                  : selectedBatch.approved_at
                  ? t('payouts.approvedAtLabel', { date: formatShortDate(selectedBatch.approved_at) })
                  : t('payouts.createdAtLabel', { date: formatShortDate(selectedBatch.created_at) })}
              </span>
            </div>

            {selectedBatch.failure_reason ? (
              <Alert variant="danger" title={t('payouts.failureReasonLabel')}>
                {selectedBatch.failure_reason}
              </Alert>
            ) : null}

            {selectedBatch.notes ? (
              <div className="p-3 rounded-[var(--radius-sm)] border border-outline-variant type-caption text-on-surface-variant">
                <strong className="text-on-surface">{t('payouts.notesLabel')}:</strong> {selectedBatch.notes}
              </div>
            ) : null}

            <div>
              <h4 className="type-label text-on-surface mb-2">{t('payouts.batchEntriesTitle')}</h4>
              {loadingBatchDetail ? (
                <div className="type-caption text-on-surface-variant">...</div>
              ) : (
                <div className="divide-y divide-outline-variant rounded-[var(--radius-sm)] border border-outline-variant">
                  {(selectedBatch.entries || []).map((entry) => (
                    <div key={entry.id} className="flex items-center justify-between gap-3 p-3 type-caption">
                      <div className="min-w-0">
                        <div className="font-medium text-on-surface tabular-nums">
                          {entry.order_number} · {t(`payouts.typeLabels.${entry.entry_type}`, entry.entry_type)}
                        </div>
                        <div className="text-on-surface-variant truncate">
                          {entry.product_name || `#${entry.order_item}`} ·{' '}
                          {t('payouts.rateSnapshot', { rate: entry.commission_rate })}
                        </div>
                      </div>
                      <span className="font-medium tabular-nums shrink-0 text-on-surface">
                        {formatMoney(entry.net_amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : null}
      </Modal>
    </WorkspacePage>
  );
};

export default FarmerPayouts;
