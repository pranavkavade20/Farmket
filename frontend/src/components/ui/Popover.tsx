import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/utils/cn';
import { useFloatingPosition } from './floatingPosition';

interface PopoverContextValue {
  open: boolean;
  setOpen: (open: boolean) => void;
  triggerRef: React.MutableRefObject<HTMLElement | null>;
  contentRef: React.RefObject<HTMLDivElement | null>;
  popoverId: string;
}

const PopoverContext = createContext<PopoverContextValue | undefined>(undefined);

const usePopoverContext = () => {
  const ctx = useContext(PopoverContext);
  if (!ctx) throw new Error('Popover subcomponents must be used within <Popover>');
  return ctx;
};

export interface PopoverProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: React.ReactNode;
  className?: string;
}

export const Popover: React.FC<PopoverProps> = ({
  open: controlledOpen,
  onOpenChange,
  children,
  className,
}) => {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const triggerRef = useRef<HTMLElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const popoverId = useId();

  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : uncontrolledOpen;

  const setOpen = useCallback(
    (next: boolean) => {
      if (!isControlled) setUncontrolledOpen(next);
      onOpenChange?.(next);
    },
    [isControlled, onOpenChange]
  );

  useEffect(() => {
    if (!open) return;

    const handleMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      const inTrigger = containerRef.current?.contains(target);
      const inContent = contentRef.current?.contains(target);
      if (!inTrigger && !inContent) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, setOpen]);

  return (
    <PopoverContext.Provider value={{ open, setOpen, triggerRef, contentRef, popoverId }}>
      <div ref={containerRef} className={cn('relative inline-block', className)}>
        {children}
      </div>
    </PopoverContext.Provider>
  );
};

export interface PopoverTriggerProps {
  children: React.ReactElement<React.HTMLAttributes<HTMLElement> & { 'data-open'?: string }>;
}

export const PopoverTrigger: React.FC<PopoverTriggerProps> = ({ children }) => {
  const { open, setOpen, triggerRef, popoverId } = usePopoverContext();

  const handleClick = (e: React.MouseEvent<HTMLElement>) => {
    children.props.onClick?.(e);
    setOpen(!open);
  };

  return (
    <span
      ref={(node) => {
        triggerRef.current = node?.firstElementChild as HTMLElement | null;
      }}
      className="inline-flex"
    >
      {React.cloneElement(children, {
        'aria-haspopup': 'dialog',
        'aria-expanded': open,
        'aria-controls': open ? popoverId : undefined,
        'data-open': open ? 'true' : undefined,
        onClick: handleClick,
      })}
    </span>
  );
};

export interface PopoverContentProps extends React.HTMLAttributes<HTMLDivElement> {
  align?: 'start' | 'end';
  maxWidthPx?: number;
  ariaLabel?: string;
}

export const PopoverContent: React.FC<PopoverContentProps> = ({
  align = 'end',
  maxWidthPx = 384,
  ariaLabel,
  className,
  children,
  ...props
}) => {
  const { open, contentRef, popoverId, triggerRef } = usePopoverContext();

  useFloatingPosition({
    open,
    triggerRef,
    floatingRef: contentRef,
    align,
    placement: 'bottom',
    gap: 8,
    margin: 16,
    widthMode: 'popover',
    maxWidthPx,
  });

  useEffect(() => {
    if (!open || !contentRef.current) return;
    const autofocusTarget = contentRef.current.querySelector<HTMLElement>('[data-autofocus]');
    if (autofocusTarget) {
      autofocusTarget.focus();
    } else {
      contentRef.current.focus();
    }
  }, [open, contentRef]);

  if (!open) return null;

  const popoverNode = (
    <div
      ref={contentRef}
      id={popoverId}
      role="dialog"
      aria-modal="false"
      aria-label={ariaLabel}
      tabIndex={-1}
      className={cn(
        'fixed left-4 top-0 bg-surface-elevated text-on-surface rounded-[var(--radius-lg)] border border-outline-variant shadow-e2 z-50 overflow-hidden flex flex-col focus:outline-none',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );

  if (typeof document === 'undefined') {
    return popoverNode;
  }

  return createPortal(popoverNode, document.body);
};
