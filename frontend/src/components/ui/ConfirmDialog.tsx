import React from 'react';
import { cn } from '@/lib/utils/cn';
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
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  isLoading = false,
  icon,
}) => {
  const variantConfig = {
    danger: {
      defaultIcon: <AppIcon name="alert-circle" size="nav" />,
      iconClass: 'text-error',
      confirmButtonVariant: 'danger' as const,
    },
    warning: {
      defaultIcon: <AppIcon name="warning" size="nav" />,
      iconClass: 'text-warning',
      confirmButtonVariant: 'primary' as const,
    },
    brand: {
      defaultIcon: <AppIcon name="info" size="nav" />,
      iconClass: 'text-primary',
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
        <span className="flex items-center gap-[var(--space-2)]">
          <span className={cn('shrink-0 inline-flex items-center', currentVariant.iconClass)} aria-hidden="true">
            {icon || currentVariant.defaultIcon}
          </span>
          <span>{title}</span>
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
    />
  );
};
