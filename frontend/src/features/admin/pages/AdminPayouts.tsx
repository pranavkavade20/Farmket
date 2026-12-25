import React, { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  Alert,
  AppIcon,
  Badge,
  Button,
  DataTable,
  Input,
  Modal,
  PageHeader,
  Select,
  Textarea,
  WorkspacePage,
  type BadgeVariant,
  type ColumnDef,
} from '@/components/ui';
import { KPICard } from '@/components/charts';
import {
  payoutService,
  type EligibleFarmerRow,
  type FarmerPayoutBatch,
  type FarmerSettlementEntry,
  type PayoutMethod,
  type PayoutReconciliationSummary,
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
import { AdminAnalyticsNav } from '../components';

type AdminTab = 'eligible' | 'batches' | 'ledger';

type EligibleFarmerTableRow = EligibleFarmerRow & { id: number };

const BATCH_STATUS_VARIANT: Record<string, BadgeVariant> = {
  draft: 'neutral',
  approved: 'info',
  paid: 'success',
  failed: 'danger',
  cancelled: 'neutral',
};

const ENTRY_STATUS_VARIANT: Record<string, BadgeVariant> = {
  eligible: 'warning',
  batched: 'info',
  paid: 'success',
  reversed: 'neutral',
  direct_settled: 'neutral',
};

export const AdminPayouts: React.FC = () => {
  const { t, locale } = useI18n();
  useSEO({
    title: t('adminPayouts.seoTitle'),
    description: t('adminPayouts.seoDesc'),
  });

  const [tab, setTab] = useState<AdminTab>('eligible');
  const [reloadTick, setReloadTick] = useState(0);
  const [batchPage, setBatchPage] = useState(1);
  const [ledgerPage, setLedgerPage] = useState(1);
  const [exporting, setExporting] = useState(false);

  const [recon, setRecon] = useState<PayoutReconciliationSummary | null>(null);
  const [eligibleRows, setEligibleRows] = useState<EligibleFarmerTableRow[]>([]);
  const [batches, setBatches] = useState<FarmerPayoutBatch[]>([]);
  const [batchTotal, setBatchTotal] = useState(0);
  const [ledgerRows, setLedgerRows] = useState<FarmerSettlementEntry[]>([]);
  const [ledgerTotal, setLedgerTotal] = useState(0);
  const [settledKey, setSettledKey] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Action modals
  const [createTarget, setCreateTarget] = useState<EligibleFarmerRow | null>(null);
  const [createMethod, setCreateMethod] = useState<PayoutMethod>('manual_bank');
  const [createNotes, setCreateNotes] = useState('');

  const [markPaidTarget, setMarkPaidTarget] = useState<FarmerPayoutBatch | null>(null);
  const [externalRef, setExternalRef] = useState('');
  const [paidNotes, setPaidNotes] = useState('');

  const [failTarget, setFailTarget] = useState<FarmerPayoutBatch | null>(null);
  const [failureReason, setFailureReason] = useState('');

  const [cancelTarget, setCancelTarget] = useState<FarmerPayoutBatch | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const requestKey = `${batchPage}|${ledgerPage}|${reloadTick}`;
  const loading = settledKey !== requestKey;

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      payoutService.getReconciliation(),
      payoutService.getEligibleFarmers(),
      payoutService.getBatches({ page: batchPage, page_size: 20 }),
      payoutService.getLedger({ page: ledgerPage, page_size: 20 }),
    ])
      .then(([reconRes, eligibleRes, batchRes, ledgerRes]) => {
        if (cancelled) return;
        setRecon(reconRes);
        setEligibleRows((eligibleRes || []).map((row) => ({ ...row, id: row.farmer_id })));
        setBatches(batchRes.results || []);
        setBatchTotal(batchRes.count || 0);
        setLedgerRows(ledgerRes.results || []);
        setLedgerTotal(ledgerRes.count || 0);
        setErrorMsg(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setErrorMsg(extractApiErrorMessage(err, t('adminPayouts.loadError')));
      })
      .finally(() => {
        if (!cancelled) setSettledKey(requestKey);
      });

    return () => {
      cancelled = true;
    };
  }, [batchPage, ledgerPage, reloadTick, requestKey, t]);

  const formatMoney = (value: string | number | null | undefined) =>
    formatCurrencyINR(parseNumericValue(value ?? 0));

  const formatShortDate = (value?: string | null) =>
    value ? formatDate(value, { day: 'numeric', month: 'short', year: 'numeric' }, locale) : '—';

  const refreshAll = () => setReloadTick((prev) => prev + 1);

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      await payoutService.exportLedgerCsv();
      toast.success(t('adminPayouts.exportSuccess'));
    } catch (err) {
      toast.error(extractApiErrorMessage(err, t('adminPayouts.exportError')));
    } finally {
      setExporting(false);
    }
  };

  const handleCreateBatch = async () => {
    if (!createTarget) return;
    setSubmitting(true);
    try {
      await payoutService.createBatch({
        farmer_id: createTarget.farmer_id,
        payout_method: createMethod,
        notes: createNotes.trim() || undefined,
      });
      toast.success(t('adminPayouts.batchCreated'));
      setCreateTarget(null);
      setCreateNotes('');
      setTab('batches');
      refreshAll();
    } catch (err) {
      toast.error(extractApiErrorMessage(err, t('adminPayouts.actionError')));
    } finally {
      setSubmitting(false);
    }
  };

  const handleApproveBatch = async (batch: FarmerPayoutBatch) => {
    setSubmitting(true);
    try {
      await payoutService.approveBatch(batch.id);
      toast.success(t('adminPayouts.batchApproved'));
      refreshAll();
    } catch (err) {
      toast.error(extractApiErrorMessage(err, t('adminPayouts.actionError')));
    } finally {
      setSubmitting(false);
    }
  };

  const handleMarkPaid = async () => {
    if (!markPaidTarget) return;
    const isManual = markPaidTarget.payout_method !== 'sandbox';
    if (isManual && !externalRef.trim()) {
      toast.error(t('adminPayouts.referenceRequired'));
      return;
    }
    setSubmitting(true);
    try {
      await payoutService.markBatchPaid(markPaidTarget.id, {
        external_reference: externalRef.trim(),
        notes: paidNotes.trim() || undefined,
      });
      toast.success(t('adminPayouts.batchMarkedPaid'));
      setMarkPaidTarget(null);
      setExternalRef('');
      setPaidNotes('');
      refreshAll();
    } catch (err) {
      toast.error(extractApiErrorMessage(err, t('adminPayouts.actionError')));
    } finally {
      setSubmitting(false);
    }
  };

  const handleFailBatch = async () => {
    if (!failTarget) return;
    if (!failureReason.trim()) {
      toast.error(t('adminPayouts.failureReasonRequired'));
      return;
    }
    setSubmitting(true);
    try {
      await payoutService.failBatch(failTarget.id, failureReason.trim());
      toast.success(t('adminPayouts.batchFailed'));
      setFailTarget(null);
      setFailureReason('');
      refreshAll();
    } catch (err) {
      toast.error(extractApiErrorMessage(err, t('adminPayouts.actionError')));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelBatch = async () => {
    if (!cancelTarget) return;
    setSubmitting(true);
    try {
      await payoutService.cancelBatch(cancelTarget.id);
      toast.success(t('adminPayouts.batchCancelled'));
      setCancelTarget(null);
      refreshAll();
    } catch (err) {
      toast.error(extractApiErrorMessage(err, t('adminPayouts.actionError')));
    } finally {
      setSubmitting(false);
    }
  };

  const eligibleColumns = useMemo<ColumnDef<EligibleFarmerTableRow>[]>(
    () => [
      {
        key: 'farmer_name',
        header: t('adminPayouts.colFarmer'),
        render: (row) => (
          <div className="min-w-0">
            <div className="type-label text-on-surface">{row.farmer_name}</div>
            <div className="type-caption text-on-surface-variant truncate">{row.farmer_email}</div>
          </div>
        ),
      },
      {
        key: 'entry_count',
        header: t('payouts.colEntries'),
        align: 'right',
        render: (row) => <span className="type-caption tabular-nums">{row.entry_count}</span>,
      },
      {
        key: 'gross_total',
        header: t('payouts.colGross'),
        align: 'right',
        render: (row) => <span className="type-caption tabular-nums">{formatMoney(row.gross_total)}</span>,
      },
      {
        key: 'refund_debit_total',
        header: t('adminPayouts.colRefundDebits'),
        align: 'right',
        render: (row) => (
          <span className="type-caption tabular-nums text-danger">
            {formatMoney(row.refund_debit_total)}
          </span>
        ),
      },
      {
        key: 'net_payable',
        header: t('adminPayouts.colEligibleNet'),
        align: 'right',
        render: (row) => (
          <span
            className={cn(
              'type-label tabular-nums',
              row.can_create_batch ? 'text-primary' : 'text-danger'
            )}
          >
            {formatMoney(row.net_payable)}
          </span>
        ),
      },
      {
        key: 'actions',
        header: t('payouts.colActions'),
        align: 'right',
        render: (row) =>
          row.can_create_batch ? (
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setCreateTarget(row);
                setCreateMethod('manual_bank');
                setCreateNotes('');
              }}
            >
              {t('adminPayouts.createBatch')}
            </Button>
          ) : (
            <Badge variant="warning" size="sm">
              {t('adminPayouts.negativeBlocked')}
            </Badge>
          ),
      },
    ],
    [t]
  );

  const batchColumns = useMemo<ColumnDef<FarmerPayoutBatch>[]>(
    () => [
      {
        key: 'batch_number',
        header: t('adminPayouts.colBatchNumber'),
        render: (row) => (
          <div>
            <div className="type-label tabular-nums text-on-surface">{row.batch_number}</div>
            <div className="type-caption text-on-surface-variant">{formatShortDate(row.created_at)}</div>
          </div>
        ),
      },
      {
        key: 'farmer_name',
        header: t('adminPayouts.colFarmer'),
        render: (row) => (
          <div>
            <div className="type-caption font-medium text-on-surface">{row.farmer_name}</div>
            <div className="text-[11px] text-on-surface-variant">
              {t(`payouts.methodLabels.${row.payout_method}`, row.payout_method)}
            </div>
          </div>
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
          <div className="flex items-center justify-end gap-1.5 flex-wrap">
            {row.status === 'draft' ? (
              <>
                <Button size="sm" variant="primary" disabled={submitting} onClick={() => handleApproveBatch(row)}>
                  {t('adminPayouts.approveAction')}
                </Button>
                <Button size="sm" variant="outline" disabled={submitting} onClick={() => setCancelTarget(row)}>
                  {t('adminPayouts.cancelAction')}
                </Button>
              </>
            ) : null}
            {row.status === 'approved' ? (
              <>
                <Button
                  size="sm"
                  variant="primary"
                  disabled={submitting}
                  onClick={() => {
                    setMarkPaidTarget(row);
                    setExternalRef('');
                    setPaidNotes('');
                  }}
                >
                  {t('adminPayouts.markPaidAction')}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={submitting}
                  onClick={() => {
                    setFailTarget(row);
                    setFailureReason('');
                  }}
                >
                  {t('adminPayouts.failAction')}
                </Button>
                <Button size="sm" variant="ghost" disabled={submitting} onClick={() => setCancelTarget(row)}>
                  {t('adminPayouts.cancelAction')}
                </Button>
              </>
            ) : null}
          </div>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, locale, submitting]
  );

  const ledgerColumns = useMemo<ColumnDef<FarmerSettlementEntry>[]>(
    () => [
      {
        key: 'created_at',
        header: t('payouts.colDate'),
        render: (row) => (
          <span className="type-caption text-on-surface-variant tabular-nums whitespace-nowrap">
            {formatShortDate(row.created_at)}
          </span>
        ),
      },
      {
        key: 'farmer_name',
        header: t('adminPayouts.colFarmer'),
        render: (row) => <span className="type-caption font-medium text-on-surface">{row.farmer_name}</span>,
      },
      {
        key: 'order_number',
        header: t('payouts.colOrder'),
        render: (row) => (
          <div className="type-caption tabular-nums">
            <div>{row.order_number}</div>
            <div className="text-on-surface-variant">{t(`payouts.channelLabels.${row.payment_channel}`, row.payment_channel)}</div>
          </div>
        ),
      },
      {
        key: 'entry_type',
        header: t('payouts.colType'),
        render: (row) => (
          <Badge variant={row.entry_type === 'refund_debit' ? 'danger' : 'neutral'} size="sm">
            {t(`payouts.typeLabels.${row.entry_type}`, row.entry_type)}
          </Badge>
        ),
      },
      {
        key: 'net_amount',
        header: t('payouts.colNet'),
        align: 'right',
        render: (row) => (
          <span className={cn('type-label tabular-nums', parseNumericValue(row.net_amount) < 0 ? 'text-danger' : 'text-on-surface')}>
            {formatMoney(row.net_amount)}
          </span>
        ),
      },
      {
        key: 'status',
        header: t('payouts.colStatus'),
        render: (row) => (
          <Badge variant={ENTRY_STATUS_VARIANT[row.status] ?? 'neutral'} size="sm">
            {t(`payouts.statusLabels.${row.status}`, row.status)}
          </Badge>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, locale]
  );

  const batchPages = Math.max(1, Math.ceil(batchTotal / 20));
  const ledgerPages = Math.max(1, Math.ceil(ledgerTotal / 20));

  return (
    <WorkspacePage>
      <AdminAnalyticsNav className="mb-4" />

      <PageHeader
        title={t('adminPayouts.pageTitle')}
        description={t('adminPayouts.pageSubtitle')}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={refreshAll}
              leftIcon={<AppIcon name="refresh" size="sm" />}
            >
              {t('payouts.refresh')}
            </Button>
            <Button
              variant="primary"
              size="sm"
              isLoading={exporting}
              onClick={handleExportCsv}
              leftIcon={<AppIcon name="download" size="sm" />}
            >
              {t('adminPayouts.exportCsv')}
            </Button>
          </div>
        }
      />

      {errorMsg ? (
        <Alert variant="danger" title={t('adminPayouts.loadError')} className="mb-4">
          {errorMsg}
        </Alert>
      ) : null}

      {/* Reconciliation KPIs */}
      <div className="grid grid-cols-1 min-[600px]:grid-cols-2 min-[1200px]:grid-cols-4 gap-4 mb-5">
        <KPICard
          title={t('adminPayouts.reconEligible')}
          value={formatMoney(recon?.ledger_online_eligible ?? 0)}
          description={t('adminPayouts.reconBatched') + ': ' + formatMoney(recon?.ledger_online_batched ?? 0)}
          icon={<AppIcon name="rupee" size="md" />}
          variant="brand"
        />
        <KPICard
          title={t('adminPayouts.reconPaid')}
          value={formatMoney(recon?.ledger_online_paid ?? 0)}
          description={t('adminPayouts.reconOnlineNet') + ': ' + formatMoney(recon?.ledger_online_net ?? 0)}
          icon={<AppIcon name="check-circle" size="md" />}
          variant="emerald"
        />
        <KPICard
          title={t('adminPayouts.reconCodDirect')}
          value={formatMoney(recon?.ledger_cod_direct_total ?? 0)}
          description={t('payouts.kpiCodCollectedSub')}
          icon={<AppIcon name="bag" size="md" />}
          variant="purple"
        />
        <KPICard
          title={t('adminPayouts.reconVerifiedOrders')}
          value={formatMoney(recon?.verified_orders_net ?? 0)}
          description={
            t('adminPayouts.reconDiscrepancy') +
            ': ' +
            formatMoney(recon?.verified_vs_ledger_discrepancy ?? 0)
          }
          icon={<AppIcon name="shield-check" size="md" />}
          variant={recon?.in_sync ? 'emerald' : 'warning'}
        />
      </div>

      {/* Reconciliation & Coverage Banner */}
      <div className="mb-6 rounded-[var(--radius-card)] border border-outline-variant bg-surface-container/60 p-4 flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Badge variant={recon?.in_sync ? 'success' : 'warning'} size="sm">
              {recon?.in_sync ? t('adminPayouts.reconSynced') : t('adminPayouts.reconMismatch')}
            </Badge>
            <span className="type-caption text-on-surface-variant tabular-nums">
              {t('adminPayouts.reconTxPaid')}: {formatMoney(recon?.transactions_paid_total ?? 0)} ·{' '}
              {t('adminPayouts.reconRefunds')}: {formatMoney(recon?.refunds_processed_total ?? 0)}
            </span>
          </div>
          <span className="type-caption text-on-surface-variant tabular-nums">
            {t('payouts.commissionNote', { rate: recon?.commission_rate_default ?? '0.00' })}
          </span>
        </div>
        {(recon?.unbackfilled_online_items || 0) > 0 || (recon?.unbackfilled_cod_items || 0) > 0 ? (
          <div className="type-caption text-warning">
            {t('adminPayouts.reconUnbackfilled', {
              online: recon?.unbackfilled_online_items ?? 0,
              cod: recon?.unbackfilled_cod_items ?? 0,
            })}
          </div>
        ) : null}
        <div className="type-caption text-on-surface-variant">{t('adminPayouts.coverageNote')}</div>
      </div>

      {/* Tab Switcher */}
      <div className="flex flex-wrap items-center gap-2 mb-4">
        {(
          [
            { id: 'eligible', label: t('adminPayouts.tabEligible') },
            { id: 'batches', label: t('adminPayouts.tabBatches') },
            { id: 'ledger', label: t('adminPayouts.tabLedger') },
          ] as Array<{ id: AdminTab; label: string }>
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={cn(
              'min-h-[40px] px-4 rounded-[var(--radius-full)] type-label border transition-colors',
              tab === item.id
                ? 'bg-primary-container text-on-primary-container border-primary/30'
                : 'bg-surface border-outline-variant text-on-surface-variant hover:text-on-surface'
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'eligible' ? (
        <DataTable
          columns={eligibleColumns}
          data={eligibleRows}
          isLoading={loading}
          skeletonRows={5}
          emptyState={{
            icon: <AppIcon name="users" size="xl" className="text-on-surface-variant" />,
            title: t('adminPayouts.emptyEligibleTitle'),
            description: t('adminPayouts.emptyEligibleDesc'),
          }}
        />
      ) : null}

      {tab === 'batches' ? (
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
                <Button variant="outline" size="sm" disabled={batchPage <= 1} onClick={() => setBatchPage((p) => p - 1)}>
                  {t('payouts.prevPage')}
                </Button>
                <Button variant="outline" size="sm" disabled={batchPage >= batchPages} onClick={() => setBatchPage((p) => p + 1)}>
                  {t('payouts.nextPage')}
                </Button>
              </div>
            </div>
          ) : null}
        </>
      ) : null}

      {tab === 'ledger' ? (
        <>
          <DataTable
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
                <Button variant="outline" size="sm" disabled={ledgerPage <= 1} onClick={() => setLedgerPage((p) => p - 1)}>
                  {t('payouts.prevPage')}
                </Button>
                <Button variant="outline" size="sm" disabled={ledgerPage >= ledgerPages} onClick={() => setLedgerPage((p) => p + 1)}>
                  {t('payouts.nextPage')}
                </Button>
              </div>
            </div>
          ) : null}
        </>
      ) : null}

      {/* Create Batch Modal */}
      <Modal
        isOpen={Boolean(createTarget)}
        onClose={() => setCreateTarget(null)}
        title={t('adminPayouts.createModalTitle')}
        description={
          createTarget
            ? t('adminPayouts.createModalDesc', {
                name: createTarget.farmer_name,
                amount: formatMoney(createTarget.net_payable),
              })
            : undefined
        }
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button variant="outline" onClick={() => setCreateTarget(null)}>
              {t('common.cancel')}
            </Button>
            <Button variant="primary" isLoading={submitting} onClick={handleCreateBatch}>
              {t('adminPayouts.confirmCreate')}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Select
            label={t('adminPayouts.methodFieldLabel')}
            value={createMethod}
            onChange={(e) => setCreateMethod(e.target.value as PayoutMethod)}
            options={[
              { value: 'manual_bank', label: t('payouts.methodLabels.manual_bank') },
              { value: 'upi_manual', label: t('payouts.methodLabels.upi_manual') },
              { value: 'sandbox', label: t('payouts.methodLabels.sandbox') },
            ]}
          />
          <Textarea
            label={t('adminPayouts.notesFieldLabel')}
            placeholder={t('adminPayouts.notesPlaceholder')}
            value={createNotes}
            onChange={(e) => setCreateNotes(e.target.value)}
            rows={3}
          />
        </div>
      </Modal>

      {/* Mark Paid Modal */}
      <Modal
        isOpen={Boolean(markPaidTarget)}
        onClose={() => setMarkPaidTarget(null)}
        title={t('adminPayouts.markPaidTitle')}
        description={
          markPaidTarget
            ? t('adminPayouts.markPaidDesc', {
                batch: markPaidTarget.batch_number,
                amount: formatMoney(markPaidTarget.net_payout_amount),
                farmer: markPaidTarget.farmer_name,
              })
            : undefined
        }
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button variant="outline" onClick={() => setMarkPaidTarget(null)}>
              {t('common.cancel')}
            </Button>
            <Button variant="primary" isLoading={submitting} onClick={handleMarkPaid}>
              {t('adminPayouts.confirmMarkPaid')}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Input
            label={t('adminPayouts.referenceFieldLabel')}
            placeholder={t('adminPayouts.referencePlaceholder')}
            value={externalRef}
            onChange={(e) => setExternalRef(e.target.value)}
            required={markPaidTarget?.payout_method !== 'sandbox'}
            helperText={
              markPaidTarget?.payout_method === 'sandbox'
                ? t('adminPayouts.sandboxRefHint')
                : undefined
            }
          />
          <Textarea
            label={t('adminPayouts.notesFieldLabel')}
            value={paidNotes}
            onChange={(e) => setPaidNotes(e.target.value)}
            rows={2}
          />
        </div>
      </Modal>

      {/* Fail Batch Modal */}
      <Modal
        isOpen={Boolean(failTarget)}
        onClose={() => setFailTarget(null)}
        title={t('adminPayouts.failTitle')}
        description={
          failTarget ? t('adminPayouts.failDesc', { batch: failTarget.batch_number }) : undefined
        }
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button variant="outline" onClick={() => setFailTarget(null)}>
              {t('common.cancel')}
            </Button>
            <Button variant="danger" isLoading={submitting} onClick={handleFailBatch}>
              {t('adminPayouts.confirmFail')}
            </Button>
          </div>
        }
      >
        <Textarea
          label={t('adminPayouts.failureReasonLabel')}
          placeholder={t('adminPayouts.failureReasonPlaceholder')}
          value={failureReason}
          onChange={(e) => setFailureReason(e.target.value)}
          rows={3}
        />
      </Modal>

      {/* Cancel Batch Modal */}
      <Modal
        isOpen={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title={t('adminPayouts.cancelTitle')}
        description={
          cancelTarget
            ? t('adminPayouts.cancelDesc', { batch: cancelTarget.batch_number })
            : undefined
        }
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button variant="outline" onClick={() => setCancelTarget(null)}>
              {t('common.cancel')}
            </Button>
            <Button variant="danger" isLoading={submitting} onClick={handleCancelBatch}>
              {t('adminPayouts.confirmCancel')}
            </Button>
          </div>
        }
      />
    </WorkspacePage>
  );
};

export default AdminPayouts;
