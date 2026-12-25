import React from 'react';
import {
  Controller,
  type Control,
  type FieldErrors,
  type UseFormRegister,
} from 'react-hook-form';
import { Alert, AppIcon, Button, Card, Textarea } from '@/components/ui';
import { useI18n } from '@/i18n/I18nContext';
import type { User } from '@/types';
import { cn } from '@/lib/utils/cn';
import {
  PAYMENT_OPTIONS,
  type CheckoutFormValues,
  type PaymentMethod,
} from '../schemas/cartSchemas';
import { DeliverySlotPicker } from '@/features/orders/components/DeliverySlotPicker';
import type { DeliverySlot } from '@/features/orders/services/deliverySlotService';

export interface CheckoutAddressStepProps {
  user: User | null;
  savedAddress: string;
  checkoutFormId: string;
  register: UseFormRegister<CheckoutFormValues>;
  control: Control<CheckoutFormValues>;
  errors: FieldErrors<CheckoutFormValues>;
  currentAddress: string;
  paymentMethod: PaymentMethod;
  hasPrebookingItems: boolean;
  selectedSlotId: number | null;
  onSelectSlot: (slot: DeliverySlot | null) => void;
  onApplySavedAddress: () => void;
  onSubmitForm: (e?: React.BaseSyntheticEvent) => Promise<void>;
}

/**
 * Step 2 address, settlement preference, and delivery instructions form backed by RHF + Zod.
 */
export const CheckoutAddressStep: React.FC<CheckoutAddressStepProps> = ({
  user,
  savedAddress,
  checkoutFormId,
  register,
  control,
  errors,
  currentAddress,
  paymentMethod,
  hasPrebookingItems,
  selectedSlotId,
  onSelectSlot,
  onApplySavedAddress,
  onSubmitForm,
}) => {
  const { t } = useI18n();
  const selectedPaymentOption =
    PAYMENT_OPTIONS.find((option) => option.id === paymentMethod) ?? PAYMENT_OPTIONS[0];

  const showApplySavedButton =
    Boolean(savedAddress.trim()) && savedAddress.trim() !== currentAddress.trim();

  const addressError = errors.delivery_address?.message
    ? t(errors.delivery_address.message, errors.delivery_address.message)
    : undefined;
  const notesError = errors.notes?.message
    ? t(errors.notes.message, errors.notes.message)
    : undefined;

  return (
    <form
      id={checkoutFormId}
      onSubmit={onSubmitForm}
      noValidate
      className="flex flex-col gap-[var(--space-5)] min-w-0"
    >
      {user && (
        <Card
          variant="default"
          className="p-[var(--space-4)] flex flex-wrap items-center justify-between gap-[var(--space-3)]"
        >
          <div className="flex items-center gap-[var(--space-3)] min-w-0">
            <div className="h-[var(--size-avatar)] w-[var(--size-avatar)] rounded-full bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
              <AppIcon name="user" size="nav" />
            </div>
            <div className="min-w-0">
              <p className="type-label text-on-surface m-0 truncate">
                {user.full_name || user.username}
              </p>
              <p className="type-caption text-on-surface-variant m-0">
                {user.is_verified ? t('checkout.verifiedEmailAccount') : t('checkout.buyerAccount')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-[var(--space-4)] type-caption text-on-surface-variant flex-wrap">
            {user.email && (
              <span className="flex items-center gap-1.5 break-all">
                <AppIcon name="mail" size="xs" className="text-primary shrink-0" />
                <span>{user.email}</span>
              </span>
            )}
            {user.phone_number && (
              <span className="flex items-center gap-1.5">
                <AppIcon name="phone" size="xs" className="text-primary shrink-0" />
                <span>{user.phone_number}</span>
              </span>
            )}
          </div>
        </Card>
      )}

      {hasPrebookingItems && (
        <Alert variant="warning" title={t('checkout.preOrderAlertTitle')}>
          {t('checkout.preOrderAlertBody')}
        </Alert>
      )}

      <Card
        variant="default"
        className="p-[var(--space-5)] min-[600px]:p-[var(--space-6)] space-y-[var(--space-6)] min-w-0"
      >
        <div>
          <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)] mb-[var(--space-3)]">
            <div className="flex items-center gap-[var(--space-3)]">
              <div className="h-9 w-9 rounded-[var(--radius-chip)] bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                <AppIcon name="map-pin" size="sm" />
              </div>
              <div>
                <span className="type-caption font-medium uppercase tracking-wider text-on-surface block">
                  {t('checkout.step1Address')}
                </span>
                <p className="type-caption text-on-surface-variant m-0">
                  {t('checkout.step1Subtitle')}
                </p>
              </div>
            </div>

            {showApplySavedButton && (
              <Button
                type="button"
                variant="tonal"
                size="sm"
                onClick={onApplySavedAddress}
              >
                {t('checkout.useSavedAddress')}
              </Button>
            )}
          </div>

          <Textarea
            aria-label={t('checkout.addressAria')}
            rows={3}
            placeholder={t('checkout.addressPlaceholder')}
            helperText={t('checkout.addressHelper')}
            error={addressError}
            {...register('delivery_address')}
          />
        </div>

        <div className="pt-[var(--space-6)] border-t border-outline-variant">
          <div className="flex items-center gap-[var(--space-3)] mb-[var(--space-4)]">
            <div className="h-9 w-9 rounded-[var(--radius-chip)] bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
              <AppIcon name="credit-card" size="sm" />
            </div>
            <div>
              <span className="type-caption font-medium uppercase tracking-wider text-on-surface block">
                {t('checkout.step2Payment')}
              </span>
              <p className="type-caption text-on-surface-variant m-0">
                {t('checkout.step2Subtitle')}
              </p>
            </div>
          </div>

          <Controller
            name="payment_method"
            control={control}
            render={({ field }) => (
              <div
                role="radiogroup"
                aria-label={t('checkout.selectPaymentAria')}
                className="grid grid-cols-1 min-[600px]:grid-cols-3 gap-[var(--space-3)]"
              >
                {PAYMENT_OPTIONS.map((option) => {
                  const isSelected = field.value === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => field.onChange(option.id)}
                      className={cn(
                        'relative p-[var(--space-4)] rounded-[var(--radius-card)] border text-left transition-standard cursor-pointer flex flex-col justify-between gap-[var(--space-3)] state focus-ring touch-target min-w-0',
                        isSelected
                          ? 'border-primary bg-primary-container text-on-primary-container'
                          : 'border-outline-variant bg-surface text-on-surface hover:border-outline'
                      )}
                    >
                      <div className="flex items-center justify-between gap-[var(--space-2)]">
                        <div
                          className={cn(
                            'h-9 w-9 rounded-[var(--radius-sm)] flex items-center justify-center shrink-0',
                            isSelected
                              ? 'bg-primary text-on-primary'
                              : 'bg-surface-container text-on-surface-variant border border-outline-variant'
                          )}
                        >
                          <AppIcon name={option.icon} size="md" />
                        </div>
                        {isSelected && (
                          <AppIcon
                            name="check-circle"
                            size="sm"
                            className="text-primary shrink-0"
                          />
                        )}
                      </div>

                      <div className="min-w-0">
                        <span
                          className={cn(
                            'type-label block mb-0.5',
                            isSelected ? 'text-on-primary-container' : 'text-on-surface'
                          )}
                        >
                          {t(option.labelKey, option.label)}
                        </span>
                        <span
                          className={cn(
                            'type-caption block',
                            isSelected
                              ? 'text-on-primary-container/90'
                              : 'text-on-surface-variant'
                          )}
                        >
                          {t(option.descKey, option.desc)}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          />

          <div className="mt-[var(--space-4)] p-[var(--space-3)] rounded-[var(--radius-panel)] bg-surface-container border border-outline-variant type-caption text-on-surface-variant flex items-start gap-[var(--space-2)]">
            <AppIcon name="info" size="sm" className="text-primary shrink-0 mt-0.5" />
            <span>
              <strong className="font-medium text-on-surface">
                {t(selectedPaymentOption.labelKey, selectedPaymentOption.label)}:
              </strong>{' '}
              {t(selectedPaymentOption.clarificationKey, selectedPaymentOption.clarification)}
            </span>
          </div>
        </div>

        <div className="pt-[var(--space-6)] border-t border-outline-variant">
          <DeliverySlotPicker
            selectedSlotId={selectedSlotId}
            onSelectSlot={onSelectSlot}
            hasPrebookingItems={hasPrebookingItems}
          />
        </div>

        <div className="pt-[var(--space-6)] border-t border-outline-variant">
          <div className="flex items-center gap-[var(--space-3)] mb-[var(--space-3)]">
            <div className="h-9 w-9 rounded-[var(--radius-chip)] bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
              <AppIcon name="clipboard" size="sm" />
            </div>
            <div>
              <span className="type-caption font-medium uppercase tracking-wider text-on-surface block">
                {t('checkout.step3Notes')}
              </span>
              <p className="type-caption text-on-surface-variant m-0">
                {t('checkout.step3Subtitle')}
              </p>
            </div>
          </div>

          <Textarea
            aria-label={t('checkout.notesAria')}
            rows={2}
            placeholder={t('checkout.notesPlaceholder')}
            error={notesError}
            {...register('notes')}
          />
        </div>
      </Card>
    </form>
  );
};
