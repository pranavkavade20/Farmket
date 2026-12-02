import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { cn } from '@/lib/utils/cn';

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
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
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
  children: React.ReactElement<React.HTMLAttributes<HTMLElement>>;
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

  useLayoutEffect(() => {
    const el = contentRef.current;
    if (!open || !el) return;

    const updatePosition = () => {
      const vw = document.documentElement.clientWidth || window.innerWidth;
      const vh = window.innerHeight || document.documentElement.clientHeight;
      const margin = 16;
      const gap = 8;

      const resolvedWidth =
        vw < 600
          ? Math.max(240, vw - margin * 2)
          : Math.max(240, Math.min(maxWidthPx, vw - margin * 2));

      el.style.width = `${resolvedWidth}px`;
      el.style.maxHeight = `${Math.max(240, vh - margin * 2)}px`;

      const panelRect = el.getBoundingClientRect();
      const triggerRect = triggerRef.current?.getBoundingClientRect();

      if (!triggerRect) {
        el.style.left = `${margin}px`;
        el.style.top = `${margin}px`;
        return;
      }

      const desiredLeft =
        vw < 600
          ? margin
          : align === 'end'
          ? triggerRect.right - panelRect.width
          : triggerRect.left;

      const clampedLeft = Math.max(
        margin,
        Math.min(desiredLeft, vw - panelRect.width - margin)
      );

      const topBelow = triggerRect.bottom + gap;
      const topAbove = triggerRect.top - panelRect.height - gap;
      const fitsBelow = topBelow + panelRect.height <= vh - margin;
      const clampedTop =
        fitsBelow || topAbove < margin
          ? Math.max(margin, Math.min(topBelow, vh - panelRect.height - margin))
          : topAbove;

      el.style.left = `${clampedLeft}px`;
      el.style.top = `${clampedTop}px`;
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open, align, maxWidthPx, contentRef, triggerRef]);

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

  return (
    <div
      ref={contentRef}
      id={popoverId}
      role="dialog"
      aria-modal="false"
      aria-label={ariaLabel}
      tabIndex={-1}
      className={cn(
        'fixed left-4 top-0 bg-surface-container text-on-surface rounded-[var(--radius-lg)] border border-outline-variant shadow-e2 z-50 overflow-hidden flex flex-col focus:outline-none',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
};
