import React, { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/utils/cn';
import { AppIcon, type AppIconName } from '@/components/icons';
import { useFloatingPosition } from './floatingPosition';

interface MenuContextValue {
  open: boolean;
  setOpen: (open: boolean) => void;
  triggerRef: React.MutableRefObject<HTMLElement | null>;
  menuRef: React.RefObject<HTMLDivElement | null>;
  menuId: string;
}

const MenuContext = createContext<MenuContextValue | undefined>(undefined);

const useMenuContext = () => {
  const ctx = useContext(MenuContext);
  if (!ctx) throw new Error('Menu subcomponents must be used within <Menu>');
  return ctx;
};

export interface MenuProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: React.ReactNode;
  className?: string;
}

export const Menu: React.FC<MenuProps> = ({ open: controlledOpen, onOpenChange, children, className }) => {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const triggerRef = useRef<HTMLElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const menuId = useId();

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
      const inMenu = menuRef.current?.contains(target);
      if (!inTrigger && !inMenu) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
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
    <MenuContext.Provider value={{ open, setOpen, triggerRef, menuRef, menuId }}>
      <div ref={containerRef} className={cn('relative inline-block', className)}>
        {children}
      </div>
    </MenuContext.Provider>
  );
};

export interface MenuTriggerProps extends React.HTMLAttributes<HTMLElement> {
  children: React.ReactElement<React.HTMLAttributes<HTMLElement> & { 'data-open'?: string }>;
}

export const MenuTrigger: React.FC<MenuTriggerProps> = ({ children }) => {
  const { open, setOpen, triggerRef, menuId } = useMenuContext();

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
        'aria-haspopup': 'menu',
        'aria-expanded': open,
        'aria-controls': open ? menuId : undefined,
        'data-open': open ? 'true' : undefined,
        onClick: handleClick,
      })}
    </span>
  );
};

export interface MenuContentProps extends React.HTMLAttributes<HTMLDivElement> {
  align?: 'start' | 'end';
}

export const MenuContent: React.FC<MenuContentProps> = ({
  align = 'end',
  className,
  children,
  ...props
}) => {
  const { open, menuRef, menuId, triggerRef } = useMenuContext();

  useFloatingPosition({
    open,
    triggerRef,
    floatingRef: menuRef,
    align,
    placement: 'bottom',
    gap: 8,
    margin: 16,
    widthMode: 'auto',
    maxWidthPx: 280,
  });

  useEffect(() => {
    if (!open || !menuRef.current) return;
    const firstItem = menuRef.current.querySelector<HTMLButtonElement>(
      '[role="menuitem"]:not(:disabled)'
    );
    firstItem?.focus();
  }, [open, menuRef]);

  if (!open) return null;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!menuRef.current) return;
    const items = Array.from(
      menuRef.current.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')
    );
    if (!items.length) return;

    const index = items.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      items[(index + 1) % items.length]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      items[(index - 1 + items.length) % items.length]?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      items[0]?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      items[items.length - 1]?.focus();
    }
  };

  const menuNode = (
    <div
      ref={menuRef}
      id={menuId}
      role="menu"
      aria-orientation="vertical"
      onKeyDown={handleKeyDown}
      className={cn(
        'fixed left-4 top-0 min-w-[220px] max-w-[min(280px,calc(100dvw-2rem))] p-1.5 flex flex-col gap-0.5 bg-surface-elevated text-on-surface rounded-2xl border border-outline-variant shadow-e2 z-50 focus:outline-none',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );

  if (typeof document === 'undefined') {
    return menuNode;
  }

  return createPortal(menuNode, document.body);
};

export interface MenuItemProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  icon?: AppIconName | React.ReactNode;
  trailing?: React.ReactNode;
  selected?: boolean;
  destructive?: boolean;
}

export const MenuItem = React.forwardRef<HTMLButtonElement, MenuItemProps>(
  (
    {
      icon,
      trailing,
      selected = false,
      destructive = false,
      disabled = false,
      className,
      children,
      onClick,
      style,
      ...props
    },
    ref
  ) => {
    const { setOpen, triggerRef } = useMenuContext();

    const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
      onClick?.(e);
      setOpen(false);
      triggerRef.current?.focus();
    };

    const iconNode =
      typeof icon === 'string' ? (
        <AppIcon name={icon as AppIconName} size="sm" active={selected} />
      ) : (
        icon
      );

    return (
      <button
        ref={ref}
        type="button"
        role="menuitem"
        disabled={disabled}
        onClick={handleClick}
        style={style}
        className={cn(
          'w-full flex items-center gap-[var(--space-3)] min-h-[var(--size-control-h)] px-[var(--space-3)] py-[var(--space-2)] rounded-xl text-left type-label font-medium transition-all duration-150 ease-out active:scale-[0.98] state focus-ring touch-target cursor-pointer disabled:pointer-events-none disabled:opacity-[var(--state-disabled)]',
          selected
            ? 'bg-secondary-container text-on-secondary-container font-semibold'
            : destructive
              ? 'text-error hover:bg-error-container hover:text-on-error-container'
              : 'text-on-surface hover:bg-surface-container',
          className
        )}
        {...props}
      >
        {iconNode && (
          <span
            className={cn(
              'shrink-0 inline-flex items-center justify-center [&_svg]:w-[var(--size-icon-sm)] [&_svg]:h-[var(--size-icon-sm)]',
              !selected && !destructive && 'text-on-surface-variant'
            )}
            aria-hidden="true"
          >
            {iconNode}
          </span>
        )}
        <span className="flex-1 min-w-0 truncate">{children}</span>
        {trailing && (
          <span
            className={cn(
              'shrink-0 type-caption',
              selected ? 'text-on-secondary-container opacity-80' : 'text-on-surface-variant'
            )}
          >
            {trailing}
          </span>
        )}
      </button>
    );
  }
);
MenuItem.displayName = 'MenuItem';

export const MenuSeparator: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className,
  ...props
}) => (
  <div
    role="separator"
    className={cn(
      'h-px bg-[color-mix(in_srgb,var(--color-on-surface)_10%,transparent)] mx-[var(--space-2)] my-[var(--space-1)]',
      className
    )}
    {...props}
  />
);

export const MenuLabel: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className,
  style,
  ...props
}) => (
  <div
    style={style}
    className={cn(
      'px-[var(--space-3)] pt-[var(--space-2)] pb-[var(--space-1)] type-caption font-semibold text-on-surface-variant',
      className
    )}
    {...props}
  />
);