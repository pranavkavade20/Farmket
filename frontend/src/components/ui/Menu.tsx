import React, { createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils/cn';
import { Icon, type IconName } from './Icon';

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
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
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
  children: React.ReactElement<React.HTMLAttributes<HTMLElement>>;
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

  useLayoutEffect(() => {
    const el = menuRef.current;
    if (!open || !el) return;

    const updatePosition = () => {
      const vw = document.documentElement.clientWidth || window.innerWidth;
      const vh = window.innerHeight || document.documentElement.clientHeight;
      const margin = 16;
      const gap = 8;
      const maxWidth = Math.max(160, Math.min(280, vw - margin * 2));
      el.style.maxWidth = `${maxWidth}px`;

      const menuRect = el.getBoundingClientRect();
      const triggerRect = triggerRef.current?.getBoundingClientRect();
      if (!triggerRect) {
        el.style.left = `${margin}px`;
        el.style.top = `${margin}px`;
        return;
      }

      const desiredLeft =
        align === 'end' ? triggerRect.right - menuRect.width : triggerRect.left;
      const clampedLeft = Math.max(
        margin,
        Math.min(desiredLeft, vw - menuRect.width - margin)
      );

      const topBelow = triggerRect.bottom + gap;
      const topAbove = triggerRect.top - menuRect.height - gap;
      const fitsBelow = topBelow + menuRect.height <= vh - margin;
      const clampedTop =
        fitsBelow || topAbove < margin
          ? Math.max(margin, Math.min(topBelow, vh - menuRect.height - margin))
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
  }, [open, align, menuRef, triggerRef]);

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

  return (
    <div
      ref={menuRef}
      id={menuId}
      role="menu"
      aria-orientation="vertical"
      onKeyDown={handleKeyDown}
      className={cn(
        'fixed left-4 top-0 min-w-[200px] max-w-[min(280px,calc(100dvw-2rem))] py-[var(--space-2)] bg-surface-container text-on-surface rounded-[var(--radius-card)] border border-outline-variant shadow-e2 z-50 focus:outline-none',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
};

export interface MenuItemProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  icon?: IconName | React.ReactNode;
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
        <Icon name={icon as IconName} size="sm" filled={selected} />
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
        style={{ font: 'var(--type-label)', ...style }}
        className={cn(
          'w-full flex items-center gap-[var(--space-3)] min-h-[var(--size-search-h)] px-[var(--space-4)] text-left transition-colors duration-[var(--motion-fast)] state focus-ring touch-target cursor-pointer disabled:pointer-events-none disabled:opacity-[var(--state-disabled)]',
          selected
            ? 'bg-secondary-container text-on-secondary-container'
            : destructive
            ? 'text-error'
            : 'text-on-surface',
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
          <span style={{ font: 'var(--type-caption)' }} className="shrink-0 text-on-surface-variant">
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
    className={cn('h-px bg-outline-variant my-[var(--space-1)]', className)}
    {...props}
  />
);

export const MenuLabel: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className,
  style,
  ...props
}) => (
  <div
    style={{ font: 'var(--type-caption)', fontWeight: 500, ...style }}
    className={cn('px-[var(--space-4)] py-[var(--space-1)] text-on-surface-variant', className)}
    {...props}
  />
);
