import React, { useId, useRef } from 'react';
import { cn } from '@/lib/utils/cn';

interface TabsContextValue {
  value: string;
  onValueChange: (value: string) => void;
  baseId: string;
}

const TabsContext = React.createContext<TabsContextValue | undefined>(undefined);

export const Tabs: React.FC<{
  value: string;
  onValueChange: (value: string) => void;
  children: React.ReactNode;
  className?: string;
}> = ({ value, onValueChange, children, className }) => {
  const baseId = useId();
  return (
    <TabsContext.Provider value={{ value, onValueChange, baseId }}>
      <div className={cn('w-full min-w-0 max-w-full', className)}>{children}</div>
    </TabsContext.Provider>
  );
};

export const TabsList: React.FC<{
  children: React.ReactNode;
  className?: string;
  'aria-label'?: string;
}> = ({ children, className, 'aria-label': ariaLabel }) => {
  const listRef = useRef<HTMLDivElement>(null);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const keys = ['ArrowRight', 'ArrowLeft', 'Home', 'End'];
    if (!keys.includes(e.key) || !listRef.current) return;

    const tabs = Array.from(
      listRef.current.querySelectorAll<HTMLButtonElement>('[role="tab"]:not(:disabled)')
    );
    if (!tabs.length) return;

    const currentIndex = tabs.indexOf(document.activeElement as HTMLButtonElement);
    if (currentIndex === -1) return;

    e.preventDefault();
    let nextIndex = currentIndex;
    if (e.key === 'ArrowRight') nextIndex = (currentIndex + 1) % tabs.length;
    else if (e.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') nextIndex = 0;
    else if (e.key === 'End') nextIndex = tabs.length - 1;

    tabs[nextIndex]?.focus();
  };

  return (
    <div
      ref={listRef}
      role="tablist"
      aria-label={ariaLabel}
      onKeyDown={handleKeyDown}
      className={cn(
        'flex items-center w-full min-w-0 max-w-full min-h-[var(--size-search-h)] border-b border-outline-variant overflow-x-auto custom-scrollbar gap-[var(--space-1)]',
        className
      )}
    >
      {children}
    </div>
  );
};

export const TabsTrigger: React.FC<{
  value: string;
  children: React.ReactNode;
  className?: string;
  id?: string;
  disabled?: boolean;
}> = ({ value, children, className, id, disabled = false }) => {
  const context = React.useContext(TabsContext);
  if (!context) throw new Error('TabsTrigger must be used within Tabs');

  const isSelected = context.value === value;
  const triggerId = id || `${context.baseId}-tab-${value}`;
  const panelId = `${context.baseId}-tabpanel-${value}`;
  const usesLegacyStyling = Boolean(className?.includes('data-[state=active]'));

  return (
    <button
      type="button"
      role="tab"
      id={triggerId}
      disabled={disabled}
      aria-controls={panelId}
      aria-selected={isSelected}
      data-state={isSelected ? 'active' : 'inactive'}
      tabIndex={isSelected ? 0 : -1}
      onClick={() => context.onValueChange(value)}
      style={{ font: 'var(--type-label)' }}
      className={cn(
        'relative inline-flex items-center justify-center gap-[var(--space-2)] min-h-[var(--size-search-h)] px-[var(--space-4)] rounded-t-[var(--radius-sm)] whitespace-nowrap shrink-0 transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)] state focus-ring touch-target cursor-pointer disabled:pointer-events-none disabled:opacity-[var(--state-disabled)]',
        !usesLegacyStyling &&
          (isSelected
            ? 'text-primary'
            : 'text-on-surface-variant hover:text-on-surface'),
        className
      )}
    >
      {children}
      {isSelected && !usesLegacyStyling && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 left-[var(--space-3)] right-[var(--space-3)] h-[3px] rounded-t-[var(--radius-xs)] bg-primary"
        />
      )}
    </button>
  );
};

export const TabsContent: React.FC<{
  value: string;
  children: React.ReactNode;
  className?: string;
  id?: string;
}> = ({ value, children, className, id }) => {
  const context = React.useContext(TabsContext);
  if (!context) throw new Error('TabsContent must be used within Tabs');

  if (context.value !== value) return null;

  const panelId = id || `${context.baseId}-tabpanel-${value}`;
  const triggerId = `${context.baseId}-tab-${value}`;

  return (
    <div
      role="tabpanel"
      id={panelId}
      aria-labelledby={triggerId}
      data-state="active"
      tabIndex={0}
      className={cn('mt-[var(--space-4)] focus-ring rounded-[var(--radius-xs)]', className)}
    >
      {children}
    </div>
  );
};
