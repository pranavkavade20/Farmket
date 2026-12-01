import React from 'react';
import { cn } from '@/lib/utils/cn';
import { Modal } from './Modal';
import { Button } from './Button';
import { Icon } from './Icon';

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
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  isLoading = false,
  icon,
}) => {
  const iconVariants = {
    danger: {
      defaultIcon: <Icon name="error" />,
      badgeClass: 'bg-error-container text-error',
      confirmButtonVariant: 'danger' as const,
    },
    warning: {
      defaultIcon: <Icon name="warning" />,
      badgeClass: 'bg-warning-container text-warning',
      confirmButtonVariant: 'primary' as const,
    },
    brand: {
      defaultIcon: <Icon name="info" />,
      badgeClass: 'bg-primary-container text-on-primary-container',
      confirmButtonVariant: 'primary' as const,
    },
  };

  const currentVariant = iconVariants[variant];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="sm"
      showCloseButton={!isLoading}
      footer={
        <div className="flex items-center justify-end gap-[var(--space-2)] w-full">
          <Button
            variant="text"
            onClick={onClose}
            disabled={isLoading}
          >
            {cancelLabel}
          </Button>
          <Button
            variant={currentVariant.confirmButtonVariant}
            onClick={onConfirm}
            isLoading={isLoading}
          >
            {confirmLabel}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-[var(--space-4)] pt-[var(--space-1)]">
        <div
          className={cn(
            'h-[var(--size-avatar)] w-[var(--size-avatar)] rounded-full flex items-center justify-center shrink-0',
            currentVariant.badgeClass
          )}
          aria-hidden="true"
        >
          {icon || currentVariant.defaultIcon}
        </div>
        <div className="flex flex-col gap-[var(--space-2)]">
          <h3 style={{ font: 'var(--type-headline)' }} className="text-on-surface">
            {title}
          </h3>
          <p style={{ font: 'var(--type-body)' }} className="text-on-surface-variant">
            {description}
          </p>
        </div>
      </div>
    </Modal>
  );
};
