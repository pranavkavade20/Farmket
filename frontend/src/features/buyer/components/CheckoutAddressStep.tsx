import React from 'react';
import {
  Controller,
  type Control,
  type FieldErrors,
  type UseFormRegister,
} from 'react-hook-form';
import { Alert, Button, Card, Icon, Textarea } from '@/components/ui';
import type { User } from '@/types';
import { cn } from '@/lib/utils/cn';
import {
  PAYMENT_OPTIONS,
  type CheckoutFormValues,
  type PaymentMethod,
} from '../schemas/cartSchemas';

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
  onApplySavedAddress,
  onSubmitForm,
}) => {
  const selectedPaymentOption =
    PAYMENT_OPTIONS.find((option) => option.id === paymentMethod) ?? PAYMENT_OPTIONS[0];

  const showApplySavedButton =
    Boolean(savedAddress.trim()) && savedAddress.trim() !== currentAddress.trim();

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
              <Icon name="person" size="sm" />
            </div>
            <div className="min-w-0">
              <p className="type-label text-on-surface m-0 truncate">
                {user.full_name || user.username}
              </p>
              <p className="type-caption text-on-surface-variant m-0">
                {user.is_verified ? 'Verified Email Account' : 'Buyer Account'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-[var(--space-4)] type-caption text-on-surface-variant flex-wrap">
            {user.email && (
              <span className="flex items-center gap-1.5 break-all">
                <Icon name="mail" className="w-3.5 h-3.5 text-primary shrink-0" />
                <span>{user.email}</span>
              </span>
            )}
            {user.phone_number && (
              <span className="flex items-center gap-1.5">
                <Icon name="call" className="w-3.5 h-3.5 text-primary shrink-0" />
                <span>{user.phone_number}</span>
              </span>
            )}
          </div>
        </Card>
      )}

      {hasPrebookingItems && (
        <Alert variant="warning" title="Pre-Order Items Included">
          Your basket contains crops scheduled for upcoming harvests. The farmer will prepare and dispatch these items directly on the scheduled harvest completion date.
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
                <Icon name="location_on" size="sm" />
              </div>
              <div>
                <span className="type-caption font-medium uppercase tracking-wider text-on-surface block">
                  1. Delivery Address *
                </span>
                <p className="type-caption text-on-surface-variant m-0">
                  Where should our farm partner deliver your produce?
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
                Use Saved Address
              </Button>
            )}
          </div>

          <Textarea
            aria-label="Delivery Address"
            rows={3}
            placeholder="Enter your complete street address, house/flat number, landmark, locality, and 6-digit postal code..."
            helperText="Used by the farmer to coordinate delivery or farm pickup."
            error={errors.delivery_address?.message}
            {...register('delivery_address')}
          />
        </div>

        <div className="pt-[var(--space-6)] border-t border-outline-variant">
          <div className="flex items-center gap-[var(--space-3)] mb-[var(--space-4)]">
            <div className="h-9 w-9 rounded-[var(--radius-chip)] bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
              <Icon name="credit_card" size="sm" />
            </div>
            <div>
              <span className="type-caption font-medium uppercase tracking-wider text-on-surface block">
                2. Preferred Settlement Method *
              </span>
              <p className="type-caption text-on-surface-variant m-0">
                Records your payment preference on the order. No online payment gateway charge runs during checkout.
              </p>
            </div>
          </div>

          <Controller
            name="payment_method"
            control={control}
            render={({ field }) => (
              <div
                role="radiogroup"
                aria-label="Select Payment Method"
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
                          <Icon name={option.icon} size="sm" />
                        </div>
                        {isSelected && (
                          <Icon
                            name="check_circle"
                            filled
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
                          {option.label}
                        </span>
                        <span
                          className={cn(
                            'type-caption block',
                            isSelected
                              ? 'text-on-primary-container/90'
                              : 'text-on-surface-variant'
                          )}
                        >
                          {option.desc}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          />

          <div className="mt-[var(--space-4)] p-[var(--space-3)] rounded-[var(--radius-panel)] bg-surface-container border border-outline-variant type-caption text-on-surface-variant flex items-start gap-[var(--space-2)]">
            <Icon name="info" size="sm" className="text-primary shrink-0 mt-0.5" />
            <span>
              <strong className="font-medium text-on-surface">
                {selectedPaymentOption.label}:
              </strong>{' '}
              {selectedPaymentOption.clarification}
            </span>
          </div>
        </div>

        <div className="pt-[var(--space-6)] border-t border-outline-variant">
          <div className="flex items-center gap-[var(--space-3)] mb-[var(--space-3)]">
            <div className="h-9 w-9 rounded-[var(--radius-chip)] bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
              <Icon name="assignment" size="sm" />
            </div>
            <div>
              <span className="type-caption font-medium uppercase tracking-wider text-on-surface block">
                3. Delivery Instructions &amp; Notes (Optional)
              </span>
              <p className="type-caption text-on-surface-variant m-0">
                Special requests for the grower or logistics partner
              </p>
            </div>
          </div>

          <Textarea
            aria-label="Delivery Instructions and Notes"
            rows={2}
            placeholder="e.g. Please leave at front door, call before arrival, package carefully with dry paper..."
            error={errors.notes?.message}
            {...register('notes')}
          />
        </div>
      </Card>
    </form>
  );
};
