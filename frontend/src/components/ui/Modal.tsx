import React, { useCallback, useEffect, useId, useRef } from 'react';
import { cn } from '@/lib/utils/cn';
import { IconButton } from './IconButton';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'full';
  variant?: 'dialog' | 'sheet';
  showCloseButton?: boolean;
  className?: string;
  closeOnBackdropClick?: boolean;
}

const sizeClasses: Record<NonNullable<ModalProps['size']>, string> = {
  sm: 'max-w-[440px]',
  md: 'max-w-[560px]',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
  full: 'max-w-6xl',
};

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
  variant = 'dialog',
  showCloseButton = true,
  className,
  closeOnBackdropClick = true,
}) => {
  const modalRef = useRef<HTMLDivElement>(null);
  const previouslyFocusedElement = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const descriptionId = useId();

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }

      if (e.key === 'Tab' && modalRef.current) {
        const focusableElements = modalRef.current.querySelectorAll<HTMLElement>(
          'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'
        );
        if (focusableElements.length === 0) return;

        const firstElement = focusableElements[0];
        const lastElement = focusableElements[focusableElements.length - 1];

        if (e.shiftKey && document.activeElement === firstElement) {
          lastElement.focus();
          e.preventDefault();
        } else if (!e.shiftKey && document.activeElement === lastElement) {
          firstElement.focus();
          e.preventDefault();
        }
      }
    },
    [onClose]
  );

  useEffect(() => {
    if (!isOpen) return;

    previouslyFocusedElement.current = document.activeElement as HTMLElement | null;
    document.addEventListener('keydown', handleKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const timer = window.setTimeout(() => {
      if (!modalRef.current) return;
      const firstFocusable = modalRef.current.querySelector<HTMLElement>(
        'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'
      );
      if (firstFocusable) {
        firstFocusable.focus();
      } else {
        modalRef.current.focus();
      }
    }, 30);

    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
      previouslyFocusedElement.current?.focus();
    };
  }, [isOpen, handleKeyDown]);

  if (!isOpen) return null;

  const isSheet = variant === 'sheet';

  return (
    <div
      className={cn(
        'fixed inset-0 z-50 flex justify-center',
        isSheet
          ? 'items-end p-0 min-[600px]:items-center min-[600px]:p-6'
          : 'items-end min-[600px]:items-center p-0 min-[600px]:p-6'
      )}
      role="dialog"
      aria-modal="true"
      aria-labelledby={title ? titleId : undefined}
      aria-describedby={description ? descriptionId : undefined}
    >
      {/* Scrim Backdrop */}
      <div
        className="fixed inset-0 bg-scrim transition-opacity duration-[var(--motion-base)] ease-[var(--ease-decelerate)]"
        onClick={closeOnBackdropClick ? onClose : undefined}
        aria-hidden="true"
      />

      {/* Dialog / Bottom Sheet Surface Container */}
      <div
        ref={modalRef}
        tabIndex={-1}
        className={cn(
          'relative z-10 w-full bg-surface-container text-on-surface border border-outline-variant shadow-e3 overflow-hidden flex flex-col max-h-[90dvh] focus:outline-none',
          'rounded-t-[var(--radius-sheet)] min-[600px]:rounded-[var(--radius-dialog)]',
          sizeClasses[size],
          className
        )}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Bottom Sheet Drag Handle (<600px or explicit sheet) */}
        <div
          aria-hidden="true"
          className={cn(
            'w-8 h-1 rounded-full bg-[color-mix(in_srgb,var(--color-on-surface-variant)_40%,transparent)] mx-auto mt-[var(--space-4)] shrink-0',
            !isSheet && 'min-[600px]:hidden'
          )}
        />

        {/* Header */}
        {(title || description || showCloseButton) && (
          <div className="flex items-start justify-between gap-[var(--space-4)] px-[var(--space-6)] pt-[var(--space-5)] pb-[var(--space-3)] shrink-0">
            <div className="min-w-0 flex-1">
              {title && (
                <h2
                  id={titleId}
                  style={{ font: 'var(--type-headline)' }}
                  className="text-on-surface break-words"
                >
                  {title}
                </h2>
              )}
              {description && (
                <p
                  id={descriptionId}
                  style={{ font: 'var(--type-body)' }}
                  className="text-on-surface-variant mt-1"
                >
                  {description}
                </p>
              )}
            </div>
            {showCloseButton && (
              <IconButton
                icon="close"
                label="Close dialog"
                onClick={onClose}
                className="-mr-2 -mt-1 shrink-0"
              />
            )}
          </div>
        )}

        {/* Content Body */}
        <div className="px-[var(--space-6)] py-[var(--space-3)] overflow-y-auto custom-scrollbar flex-1">
          {children}
        </div>

        {/* Footer Actions */}
        {footer && (
          <div className="px-[var(--space-6)] pb-[var(--space-6)] pt-[var(--space-3)] flex flex-wrap items-center justify-end gap-[var(--space-2)] shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

export type SheetProps = Omit<ModalProps, 'variant'>;

export const Sheet: React.FC<SheetProps> = (props) => (
  <Modal {...props} variant="sheet" />
);

export const ModalHeader: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className,
  ...props
}) => (
  <div
    className={cn(
      'flex flex-col gap-[var(--space-1)] px-[var(--space-6)] pt-[var(--space-6)] pb-[var(--space-3)] shrink-0',
      className
    )}
    {...props}
  />
);

export const ModalTitle: React.FC<React.HTMLAttributes<HTMLHeadingElement>> = ({
  className,
  style,
  ...props
}) => (
  <h2
    style={{ font: 'var(--type-headline)', ...style }}
    className={cn('text-on-surface', className)}
    {...props}
  />
);

export const ModalDescription: React.FC<React.HTMLAttributes<HTMLParagraphElement>> = ({
  className,
  style,
  ...props
}) => (
  <p
    style={{ font: 'var(--type-body)', ...style }}
    className={cn('text-on-surface-variant', className)}
    {...props}
  />
);

export const ModalContent: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className,
  ...props
}) => (
  <div
    className={cn(
      'px-[var(--space-6)] py-[var(--space-3)] overflow-y-auto custom-scrollbar flex-1',
      className
    )}
    {...props}
  />
);

export const ModalFooter: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className,
  ...props
}) => (
  <div
    className={cn(
      'px-[var(--space-6)] pb-[var(--space-6)] pt-[var(--space-3)] flex flex-wrap items-center justify-end gap-[var(--space-2)] shrink-0',
      className
    )}
    {...props}
  />
);
