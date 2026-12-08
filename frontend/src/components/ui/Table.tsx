import React from 'react';
import { cn } from '@/lib/utils/cn';

const Table = React.forwardRef<HTMLTableElement, React.HTMLAttributes<HTMLTableElement>>(
  ({ className, ...props }, ref) => (
    <div className="relative w-full min-w-0 overflow-auto custom-scrollbar rounded-2xl border border-outline-variant bg-surface">
      <table
        ref={ref}
        className={cn('w-full caption-bottom type-body text-on-surface border-collapse', className)}
        {...props}
      />
    </div>
  )
);
Table.displayName = 'Table';

const TableHeader = React.forwardRef<
  HTMLTableSectionElement,
  React.HTMLAttributes<HTMLTableSectionElement>
>(({ className, ...props }, ref) => (
  <thead
    ref={ref}
    className={cn(
      '[&_tr]:border-b [&_tr]:border-outline-variant bg-surface-container sticky top-0 z-10',
      className
    )}
    {...props}
  />
));
TableHeader.displayName = 'TableHeader';

const TableBody = React.forwardRef<
  HTMLTableSectionElement,
  React.HTMLAttributes<HTMLTableSectionElement>
>(({ className, ...props }, ref) => (
  <tbody ref={ref} className={cn('[&_tr:last-child]:border-0', className)} {...props} />
));
TableBody.displayName = 'TableBody';

export interface TableRowProps extends React.HTMLAttributes<HTMLTableRowElement> {
  interactive?: boolean;
}

const TableRow = React.forwardRef<HTMLTableRowElement, TableRowProps>(
  ({ className, interactive, onClick, ...props }, ref) => {
    const isInteractive = interactive ?? Boolean(onClick);
    return (
      <tr
        ref={ref}
        onClick={onClick}
        className={cn(
          'border-b border-[color-mix(in_srgb,var(--color-on-surface)_8%,transparent)] data-[state=selected]:bg-secondary-container data-[state=selected]:text-on-secondary-container',
          isInteractive &&
          'transition-colors duration-150 ease-out hover:bg-surface-container cursor-pointer',
          className
        )}
        {...props}
      />
    );
  }
);
TableRow.displayName = 'TableRow';

const TableHead = React.forwardRef<
  HTMLTableCellElement,
  React.ThHTMLAttributes<HTMLTableCellElement>
>(({ className, ...props }, ref) => (
  <th
    ref={ref}
    className={cn(
      'h-[var(--size-list-row)] px-[var(--space-4)] text-left align-middle type-caption font-semibold tracking-[0.01em] text-on-surface-variant [&:has([role=checkbox])]:pr-0',
      className
    )}
    {...props}
  />
));
TableHead.displayName = 'TableHead';

const TableCell = React.forwardRef<
  HTMLTableCellElement,
  React.TdHTMLAttributes<HTMLTableCellElement>
>(({ className, ...props }, ref) => (
  <td
    ref={ref}
    className={cn(
      'px-[var(--space-4)] py-[var(--space-3)] align-middle [&:has([role=checkbox])]:pr-0 type-body leading-snug text-on-surface',
      className
    )}
    {...props}
  />
));
TableCell.displayName = 'TableCell';

export {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
};