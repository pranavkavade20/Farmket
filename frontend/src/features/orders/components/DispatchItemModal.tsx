import React, { useState } from 'react';
import { Button, Input, Modal, Textarea } from '@/components/ui';
import { isSafeTrackingUrl } from '@/features/orders/services/deliverySlotService';
import type { ShipmentUpdatePayload } from '@/features/orders/services/orderService';
import { useI18n } from '@/i18n/I18nContext';
import type { OrderItem } from '@/types';

export interface DispatchItemModalProps {
  isOpen: boolean;
  mode: 'ship' | 'update';
  item: OrderItem | null;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (payload: ShipmentUpdatePayload) => Promise<void>;
}

const toLocalDateTimeInput = (iso?: string | null): string => {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
};

export const DispatchItemModal: React.FC<DispatchItemModalProps> = ({
  isOpen,
  mode,
  item,
  submitting,
  onClose,
  onSubmit,
}) => {
  const { t } = useI18n();
  const [courierName, setCourierName] = useState(item?.courier_name || '');
  const [trackingNumber, setTrackingNumber] = useState(item?.tracking_number || '');
  const [trackingUrl, setTrackingUrl] = useState(item?.tracking_url || '');
  const [eta, setEta] = useState(toLocalDateTimeInput(item?.estimated_delivery_at));
  const [notes, setNotes] = useState(item?.shipment_notes || '');
  const [urlError, setUrlError] = useState<string | null>(null);

  const handleConfirm = async () => {
    const cleanedUrl = trackingUrl.trim();
    if (cleanedUrl && !isSafeTrackingUrl(cleanedUrl)) {
      setUrlError(t('shipment.invalidUrlError'));
      return;
    }
    setUrlError(null);
    const payload: ShipmentUpdatePayload = {
      courier_name: courierName.trim(),
      tracking_number: trackingNumber.trim(),
      tracking_url: cleanedUrl,
      shipment_notes: notes.trim(),
      estimated_delivery_at: eta ? new Date(eta).toISOString() : null,
    };
    await onSubmit(payload);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={mode === 'ship' ? t('shipment.dispatchModalTitle') : t('shipment.updateModalTitle')}
      description={
        item
          ? mode === 'ship'
            ? t('shipment.dispatchModalDesc', { product: item.product_name })
            : t('shipment.updateModalDesc', { product: item.product_name })
          : undefined
      }
      footer={
        <div className="flex items-center justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            {t('common.cancel')}
          </Button>
          <Button variant="primary" isLoading={submitting} onClick={handleConfirm}>
            {mode === 'ship' ? t('shipment.confirmShipBtn') : t('shipment.saveTrackingBtn')}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <Input
          label={t('shipment.courierLabel')}
          placeholder={t('shipment.courierPlaceholder')}
          value={courierName}
          onChange={(e) => setCourierName(e.target.value)}
        />
        <Input
          label={t('shipment.trackingNumberLabel')}
          placeholder={t('shipment.trackingNumberPlaceholder')}
          value={trackingNumber}
          onChange={(e) => setTrackingNumber(e.target.value)}
        />
        <Input
          label={t('shipment.trackingUrlLabel')}
          placeholder={t('shipment.trackingUrlPlaceholder')}
          value={trackingUrl}
          onChange={(e) => {
            setTrackingUrl(e.target.value);
            if (urlError) setUrlError(null);
          }}
          error={urlError || undefined}
        />
        <Input
          type="datetime-local"
          label={t('shipment.etaLabel')}
          value={eta}
          onChange={(e) => setEta(e.target.value)}
        />
        <Textarea
          label={t('shipment.notesLabel')}
          placeholder={t('shipment.notesPlaceholder')}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={3}
        />
      </div>
    </Modal>
  );
};

export default DispatchItemModal;
