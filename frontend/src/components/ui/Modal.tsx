import React, { useCallback, useEffect, useId, useRef } from 'react';
import { cn } from '@/lib/utils/cn';
import { IconButton } from './IconButton';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  description?: React.ReactNode;
  header?: React.ReactNode;
  ariaLabel?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'full';
  variant?: 'dialog' | 'sheet';
  side?: 'bottom' | 'right';
  showCloseButton?: boolean;
  className?: string;
  headerClassName?: string;
  bodyClassName?: string;
  footerClassName?: string;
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
  header,
  ariaLabel,
  children,
  footer,
  size = 'md',
  variant = 'dialog',
  side = 'bottom',
  showCloseButton = true,
  className,
  headerClassName,
  bodyClassName,
  footerClassName,
  closeOnBackdropClick = true,
}) => {
  const modalRef = useRef<HTMLDivElement>(null);
  const previouslyFocusedElement = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const descriptionId = useId();

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      // Only handle keyboard navigation when this overlay is the topmost active dialog
      const openSurfaces = document.querySelectorAll<HTMLElement>('[data-modal-surface="true"]');
      if (
        openSurfaces.length > 0 &&
        openSurfaces[openSurfaces.length - 1] !== modalRef.current
      ) {
        return;
      }

      if (e.key === 'Escape') {
        onClose();
        return;
      }

      if (e.key === 'Tab' && modalRef.current) {
        const focusableElements = modalRef.current.querySelectorAll<HTMLElement>(
          'button:not(:disabled), [href], input:not(:disabled):not([type="hidden"]), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'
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
    const hadOpenOverlayBefore =
      document.querySelectorAll('[data-modal-surface="true"]').length > 1;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const timer = window.setTimeout(() => {
      if (!modalRef.current) return;
      const focusTarget =
        modalRef.current.querySelector<HTMLElement>('[data-autofocus]:not(:disabled)') ??
        modalRef.current.querySelector<HTMLElement>(
          'input:not(:disabled):not([type="hidden"]), select:not(:disabled), textarea:not(:disabled)'
        ) ??
        modalRef.current.querySelector<HTMLElement>(
          '[data-modal-body="true"] button:not(:disabled), [data-modal-body="true"] [href], [data-modal-footer="true"] button:not(:disabled)'
        );
      if (focusTarget) {
        focusTarget.focus();
      } else {
        modalRef.current.focus();
      }
    }, 30);

    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('keydown', handleKeyDown);
      if (!hadOpenOverlayBefore) {
        document.body.style.overflow = prevOverflow;
      }
      previouslyFocusedElement.current?.focus();
    };
  }, [isOpen, handleKeyDown]);

  if (!isOpen) return null;

  const isSheet = variant === 'sheet';
  const isRightDrawer = isSheet && side === 'right';

  return (
    <div
      className={cn(
        'fixed inset-0 z-50 flex',
        isRightDrawer
          ? 'items-end justify-end p-0 min-[600px]:items-stretch'
          : isSheet
          ? 'items-end justify-center p-0 min-[600px]:items-center min-[600px]:p-6'
          : 'items-end justify-center min-[600px]:items-center p-0 min-[600px]:p-6'
      )}
      role="dialog"
      aria-modal="true"
      aria-label={!title ? ariaLabel : undefined}
      aria-labelledby={title ? titleId : undefined}
      aria-describedby={description ? descriptionId : undefined}
    >
      {/* Scrim Backdrop */}
      <div
        className="fixed inset-0 bg-scrim transition-opacity duration-[var(--motion-base)] ease-[var(--ease-decelerate)]"
        onClick={closeOnBackdropClick ? onClose : undefined}
        aria-hidden="true"
      />

      {/* Dialog / Sheet / Right-Drawer Surface Container */}
      <div
        ref={modalRef}
        tabIndex={-1}
        data-modal-surface="true"
        className={cn(
          'relative z-10 w-full bg-surface-container text-on-surface border border-outline-variant shadow-e3 overflow-hidden flex flex-col focus:outline-none',
          isRightDrawer
            ? 'max-h-[90dvh] rounded-t-[var(--radius-sheet)] min-[600px]:max-h-dvh min-[600px]:h-full min-[600px]:rounded-l-[var(--radius-dialog)] min-[600px]:rounded-r-none min-[600px]:border-y-0 min-[600px]:border-r-0'
            : 'max-h-[90dvh] rounded-t-[var(--radius-sheet)] min-[600px]:rounded-[var(--radius-dialog)]',
          sizeClasses[size],
          className
        )}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Bottom Sheet Drag Handle (<600px or bottom sheet) */}
        <div
          aria-hidden="true"
          className={cn(
            'w-8 h-1 rounded-full bg-[color-mix(in_srgb,var(--color-on-surface-variant)_40%,transparent)] mx-auto mt-[var(--space-4)] shrink-0',
            isRightDrawer
              ? 'min-[600px]:hidden'
              : !isSheet && 'min-[600px]:hidden'
          )}
        />

        {/* Header */}
        {(title || description || header || showCloseButton) && (
          <div
            className={cn(
              'flex items-start justify-between gap-[var(--space-4)] px-[var(--space-6)] pt-[var(--space-5)] pb-[var(--space-3)] shrink-0',
              headerClassName
            )}
          >
            <div className="min-w-0 flex-1">
              {header ?? (
                <>
                  {title && (
                    <h2
                      id={titleId}
                      className="type-headline text-on-surface break-words m-0"
                    >
                      {title}
                    </h2>
                  )}
                  {description && (
                    <p
                      id={descriptionId}
                      className="type-body text-on-surface-variant mt-1 m-0"
                    >
                      {description}
                    </p>
                  )}
                </>
              )}
            </div>
            {showCloseButton && (
              <IconButton
                icon="close"
                label="Close dialog"
                onClick={onClose}
                data-modal-close="true"
                className="-mr-2 -mt-1 shrink-0"
              />
            )}
          </div>
        )}

        {/* Content Body */}
        <div
          data-modal-body="true"
          className={cn(
            'px-[var(--space-6)] py-[var(--space-3)] overflow-y-auto custom-scrollbar flex-1 min-h-0',
            bodyClassName
          )}
        >
          {children}
        </div>

        {/* Footer Actions */}
        {footer && (
          <div
            data-modal-footer="true"
            className={cn(
              'px-[var(--space-6)] pb-[var(--space-6)] pt-[var(--space-3)] flex flex-wrap items-center justify-end gap-[var(--space-2)] shrink-0',
              footerClassName
            )}
          >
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
  ...props
}) => (
  <h2
    className={cn('type-headline text-on-surface', className)}
    {...props}
  />
);

export const ModalDescription: React.FC<React.HTMLAttributes<HTMLParagraphElement>> = ({
  className,
  ...props
}) => (
  <p
    className={cn('type-body text-on-surface-variant', className)}
    {...props}
  />
);

export const ModalContent: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className,
  ...props
}) => (
  <div
    data-modal-body="true"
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
    data-modal-footer="true"
    className={cn(
      'px-[var(--space-6)] pb-[var(--space-6)] pt-[var(--space-3)] flex flex-wrap items-center justify-end gap-[var(--space-2)] shrink-0',
      className
    )}
    {...props}
  />
);
