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
  WorkspacePage,
  type ColumnDef,
} from '@/components/ui';
import { KPICard } from '@/components/charts';
import {
  deliverySlotService,
  formatSlotWindow,
  type AdminDeliverySlotSummary,
  type DeliverySlot,
} from '@/features/orders/services/deliverySlotService';
import { useSEO } from '@/hooks';
import { useI18n } from '@/i18n/I18nContext';
import { extractApiErrorMessage, formatDate } from '@/lib/utils';
import { AdminAnalyticsNav } from '../components';

export const AdminDeliverySlots: React.FC = () => {
  const { t, locale } = useI18n();
  useSEO({
    title: t('adminDeliverySlots.seoTitle'),
    description: t('adminDeliverySlots.seoDesc'),
  });

  const [slots, setSlots] = useState<DeliverySlot[]>([]);
  const [summary, setSummary] = useState<AdminDeliverySlotSummary | null>(null);
  const [settledKey, setSettledKey] = useState(-1);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);
  const loading = settledKey !== reloadTick;

  // Create modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newDate, setNewDate] = useState('');
  const [newWindow, setNewWindow] = useState<'morning' | 'afternoon' | 'evening' | 'custom'>('morning');
  const [newLabel, setNewLabel] = useState('');
  const [newStart, setNewStart] = useState('07:00');
  const [newEnd, setNewEnd] = useState('10:00');
  const [newCapacity, setNewCapacity] = useState('20');
  const [newCutoff, setNewCutoff] = useState('2');

  // Edit modal
  const [editTarget, setEditTarget] = useState<DeliverySlot | null>(null);
  const [editCapacity, setEditCapacity] = useState('20');
  const [editCutoff, setEditCutoff] = useState('2');
  const [editLabel, setEditLabel] = useState('');

  useEffect(() => {
    let cancelled = false;
    deliverySlotService
      .getAdminSlots()
      .then((res) => {
        if (cancelled) return;
        setSlots(res.results || []);
        setSummary(res.summary);
        setErrorMsg(null);
      })
      .catch((err) => {
        if (!cancelled) setErrorMsg(extractApiErrorMessage(err, t('adminDeliverySlots.loadError')));
      })
      .finally(() => {
        if (!cancelled) setSettledKey(reloadTick);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadTick, t]);

  const handleGenerate = async (days: number) => {
    setBusy(true);
    try {
      const res = await deliverySlotService.generateDefaultSlots({ days, capacity: 20, cutoff_hours: 2 });
      toast.success(
        t('adminDeliverySlots.generateSuccess', {
          created: res.created,
          skipped: res.skipped,
        })
      );
      setReloadTick((p) => p + 1);
    } catch (err) {
      toast.error(extractApiErrorMessage(err, t('adminDeliverySlots.actionError')));
    } finally {
      setBusy(false);
    }
  };

  const handleCreate = async () => {
    setBusy(true);
    try {
      await deliverySlotService.createAdminSlot({
        slot_date: newDate,
        window_code: newWindow,
        label: newLabel.trim(),
        start_time: newStart,
        end_time: newEnd,
        capacity: Number(newCapacity),
        cutoff_hours: Number(newCutoff),
      });
      toast.success(t('adminDeliverySlots.createSuccess'));
      setCreateOpen(false);
      setReloadTick((p) => p + 1);
    } catch (err) {
      toast.error(extractApiErrorMessage(err, t('adminDeliverySlots.actionError')));
    } finally {
      setBusy(false);
    }
  };

  const handleToggleActive = async (slot: DeliverySlot) => {
    setBusy(true);
    try {
      await deliverySlotService.updateAdminSlot(slot.id, { is_active: !slot.is_active });
      toast.success(t('adminDeliverySlots.updateSuccess'));
      setReloadTick((p) => p + 1);
    } catch (err) {
      toast.error(extractApiErrorMessage(err, t('adminDeliverySlots.actionError')));
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!editTarget) return;
    setBusy(true);
    try {
      await deliverySlotService.updateAdminSlot(editTarget.id, {
        capacity: Number(editCapacity),
        cutoff_hours: Number(editCutoff),
        label: editLabel.trim(),
      });
      toast.success(t('adminDeliverySlots.updateSuccess'));
      setEditTarget(null);
      setReloadTick((p) => p + 1);
    } catch (err) {
      toast.error(extractApiErrorMessage(err, t('adminDeliverySlots.actionError')));
    } finally {
      setBusy(false);
    }
  };

  const columns = useMemo<ColumnDef<DeliverySlot>[]>(
    () => [
      {
        key: 'slot_date',
        header: t('adminDeliverySlots.colDate'),
        render: (row) => (
          <span className="type-label tabular-nums text-on-surface">
            {formatDate(`${row.slot_date}T12:00:00+05:30`, { day: 'numeric', month: 'short', year: 'numeric' }, locale)}
          </span>
        ),
      },
      {
        key: 'window_code',
        header: t('adminDeliverySlots.colWindow'),
        render: (row) => (
          <div>
            <div className="type-caption font-medium text-on-surface">
              {row.window_code === 'custom' && row.label
                ? row.label
                : t(`deliverySlots.windows.${row.window_code}`, row.label || row.window_code)}
            </div>
            <div className="text-[11px] text-on-surface-variant tabular-nums">
              {formatSlotWindow(row.start_time, row.end_time)} {t('deliverySlots.istLabel')}
            </div>
          </div>
        ),
      },
      {
        key: 'reserved_count',
        header: t('adminDeliverySlots.colUsage'),
        align: 'right',
        render: (row) => (
          <span className="type-label tabular-nums">
            {row.reserved_count} / {row.capacity}
          </span>
        ),
      },
      {
        key: 'cutoff_hours',
        header: t('adminDeliverySlots.colCutoff'),
        align: 'right',
        render: (row) => <span className="type-caption tabular-nums">{row.cutoff_hours}h</span>,
      },
      {
        key: 'is_active',
        header: t('adminDeliverySlots.colStatus'),
        render: (row) => {
          if (!row.is_active) return <Badge variant="neutral" size="sm">{t('adminDeliverySlots.statusInactive')}</Badge>;
          if (row.is_expired) return <Badge variant="neutral" size="sm">{t('adminDeliverySlots.statusExpired')}</Badge>;
          if (row.reserved_count >= row.capacity) return <Badge variant="danger" size="sm">{t('adminDeliverySlots.statusFull')}</Badge>;
          return <Badge variant="success" size="sm">{t('adminDeliverySlots.statusActive')}</Badge>;
        },
      },
      {
        key: 'actions',
        header: t('adminDeliverySlots.colActions'),
        align: 'right',
        render: (row) => (
          <div className="flex items-center justify-end gap-2">
            <Button
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() => {
                setEditTarget(row);
                setEditCapacity(String(row.capacity));
                setEditCutoff(String(row.cutoff_hours));
                setEditLabel(row.label || '');
              }}
            >
              {t('adminDeliverySlots.editCapacity')}
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => handleToggleActive(row)}
            >
              {row.is_active ? t('adminDeliverySlots.deactivate') : t('adminDeliverySlots.activate')}
            </Button>
          </div>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, locale, busy]
  );

  return (
    <WorkspacePage>
      <AdminAnalyticsNav className="mb-4" />
      <PageHeader
        title={t('adminDeliverySlots.pageTitle')}
        description={t('adminDeliverySlots.pageSubtitle')}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" isLoading={busy} onClick={() => handleGenerate(7)}>
              {t('adminDeliverySlots.generateBtn')}
            </Button>
            <Button variant="outline" size="sm" isLoading={busy} onClick={() => handleGenerate(14)}>
              {t('adminDeliverySlots.generate14Btn')}
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setCreateOpen(true)}
              leftIcon={<AppIcon name="plus" size="sm" />}
            >
              {t('adminDeliverySlots.createBtn')}
            </Button>
          </div>
        }
      />

      {errorMsg ? (
        <Alert variant="danger" title={t('adminDeliverySlots.loadError')} className="mb-4">
          {errorMsg}
        </Alert>
      ) : null}

      <div className="grid grid-cols-2 min-[1200px]:grid-cols-4 gap-4 mb-6">
        <KPICard title={t('adminDeliverySlots.kpiActive')} value={summary?.active_slots ?? 0} icon={<AppIcon name="calendar" size="md" />} variant="brand" />
        <KPICard title={t('adminDeliverySlots.kpiFull')} value={summary?.full_slots ?? 0} icon={<AppIcon name="warning" size="md" />} variant="warning" />
        <KPICard title={t('adminDeliverySlots.kpiReserved')} value={summary?.total_reserved ?? 0} icon={<AppIcon name="cart" size="md" />} variant="info" />
        <KPICard title={t('adminDeliverySlots.kpiCapacity')} value={summary?.total_capacity ?? 0} icon={<AppIcon name="layers" size="md" />} variant="emerald" />
      </div>

      <DataTable
        columns={columns}
        data={slots}
        isLoading={loading}
        skeletonRows={6}
        emptyState={{
          icon: <AppIcon name="calendar" size="xl" className="text-on-surface-variant" />,
          title: t('adminDeliverySlots.emptyTitle'),
          description: t('adminDeliverySlots.emptyDesc'),
        }}
      />

      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title={t('adminDeliverySlots.createModalTitle')}
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>{t('common.cancel')}</Button>
            <Button variant="primary" isLoading={busy} onClick={handleCreate}>{t('adminDeliverySlots.createBtn')}</Button>
          </div>
        }
      >
        <div className="space-y-3">
          <Input type="date" label={t('adminDeliverySlots.dateField')} value={newDate} onChange={(e) => setNewDate(e.target.value)} />
          <Select
            label={t('adminDeliverySlots.windowField')}
            value={newWindow}
            onChange={(e) => setNewWindow(e.target.value as 'morning' | 'afternoon' | 'evening' | 'custom')}
            options={[
              { value: 'morning', label: t('deliverySlots.windows.morning') },
              { value: 'afternoon', label: t('deliverySlots.windows.afternoon') },
              { value: 'evening', label: t('deliverySlots.windows.evening') },
              { value: 'custom', label: t('deliverySlots.windows.custom') },
            ]}
          />
          <Input label={t('adminDeliverySlots.labelField')} value={newLabel} onChange={(e) => setNewLabel(e.target.value)} />
          <div className="grid grid-cols-2 gap-3">
            <Input type="time" label={t('adminDeliverySlots.startTimeField')} value={newStart} onChange={(e) => setNewStart(e.target.value)} />
            <Input type="time" label={t('adminDeliverySlots.endTimeField')} value={newEnd} onChange={(e) => setNewEnd(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input type="number" label={t('adminDeliverySlots.capacityField')} value={newCapacity} onChange={(e) => setNewCapacity(e.target.value)} />
            <Input type="number" label={t('adminDeliverySlots.cutoffField')} value={newCutoff} onChange={(e) => setNewCutoff(e.target.value)} />
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title={t('adminDeliverySlots.editModalTitle')}
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button variant="outline" onClick={() => setEditTarget(null)}>{t('common.cancel')}</Button>
            <Button variant="primary" isLoading={busy} onClick={handleSaveEdit}>{t('common.save')}</Button>
          </div>
        }
      >
        <div className="space-y-3">
          <Input label={t('adminDeliverySlots.labelField')} value={editLabel} onChange={(e) => setEditLabel(e.target.value)} />
          <Input type="number" label={t('adminDeliverySlots.capacityField')} value={editCapacity} onChange={(e) => setEditCapacity(e.target.value)} />
          <Input type="number" label={t('adminDeliverySlots.cutoffField')} value={editCutoff} onChange={(e) => setEditCutoff(e.target.value)} />
        </div>
      </Modal>
    </WorkspacePage>
  );
};

export default AdminDeliverySlots;
