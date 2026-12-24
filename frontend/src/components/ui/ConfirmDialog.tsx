import React from 'react';
import { cn } from '@/lib/utils/cn';
import { useI18n } from '@/i18n/I18nContext';
import { Modal } from './Modal';
import { Button } from './Button';
import { AppIcon } from '@/components/icons';

export interface ConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'brand' | 'warning';
  isLoading?: boolean;
  icon?: React.ReactNode;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel,
  cancelLabel,
  variant = 'danger',
  isLoading = false,
  icon,
}) => {
  const { t } = useI18n();
  const resolvedConfirmLabel = confirmLabel ?? t('common.confirm');
  const resolvedCancelLabel = cancelLabel ?? t('common.cancel');
  const variantConfig = {
    danger: {
      defaultIcon: <AppIcon name="alert-circle" size="nav" />,
      badgeClass: 'bg-error-container text-on-error-container',
      confirmButtonVariant: 'danger' as const,
    },
    warning: {
      defaultIcon: <AppIcon name="warning" size="nav" />,
      badgeClass: 'bg-warning-container text-on-warning-container',
      confirmButtonVariant: 'primary' as const,
    },
    brand: {
      defaultIcon: <AppIcon name="info" size="nav" />,
      badgeClass: 'bg-primary-container text-on-primary-container',
      confirmButtonVariant: 'primary' as const,
    },
  };

  const currentVariant = variantConfig[variant];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="sm"
      showCloseButton={!isLoading}
      title={
        <span className="flex items-center gap-[var(--space-3)]">
          <span
            className={cn(
              'h-9 w-9 rounded-full shrink-0 inline-flex items-center justify-center border border-[color-mix(in_srgb,currentColor_10%,transparent)]',
              currentVariant.badgeClass
            )}
            aria-hidden="true"
          >
            {icon || currentVariant.defaultIcon}
          </span>
          <span className="font-semibold tracking-[-0.015em] leading-snug">{title}</span>
        </span>
      }
      description={description}
      footer={
        <div className="flex items-center justify-end gap-[var(--space-2)] w-full">
          <Button
            variant="ghost"
            onClick={onClose}
            disabled={isLoading}
          >
            {resolvedCancelLabel}
          </Button>
          <Button
            variant={currentVariant.confirmButtonVariant}
            onClick={onConfirm}
            isLoading={isLoading}
          >
            {resolvedConfirmLabel}
          </Button>
        </div>
      }
    />
  );
};