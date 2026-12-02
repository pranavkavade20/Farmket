import React, { useState, useMemo } from 'react';
import { cn } from '@/lib/utils/cn';
import { Icon } from './Icon';
import { Skeleton, TableRowSkeleton } from './Skeleton';
import { EmptyState, type EmptyStateActionConfig } from './EmptyState';
import { Button } from './Button';

export interface ColumnDef<T> {
  key: string;
  header: React.ReactNode;
  render?: (row: T, index: number) => React.ReactNode;
  sortable?: boolean;
  align?: 'left' | 'center' | 'right';
  className?: string;
  headerClassName?: string;
}

export interface PaginationConfig {
  currentPage: number;
  totalPages: number;
  totalCount?: number;
  pageSize?: number;
  onPageChange: (page: number) => void;
}

export interface DataTableProps<T> {
  columns: ColumnDef<T>[];
  data: T[];
  isLoading?: boolean;
  skeletonRows?: number;
  onRowClick?: (row: T) => void;
  pagination?: PaginationConfig;
  sortKey?: string;
  sortDirection?: 'asc' | 'desc';
  onSort?: (key: string, direction: 'asc' | 'desc') => void;
  /** Render a stacked card view on viewports < 600px */
  renderMobileCard?: (row: T, index: number) => React.ReactNode;
  /** Alias for renderMobileCard for semantic clarity */
  renderMobileRow?: (row: T, index: number) => React.ReactNode;
  /** Optional toolbar rendered cleanly above both mobile cards and desktop table */
  toolbar?: React.ReactNode;
  emptyState?: {
    icon?: React.ReactNode;
    title?: string;
    description?: string;
    action?: React.ReactNode | EmptyStateActionConfig;
  };
  className?: string;
}

const UnsortedIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
    className={cn('w-[var(--size-icon-sm)] h-[var(--size-icon-sm)] shrink-0', className)}
  >
    <path d="M12 5.83 15.17 9l1.41-1.41L12 3 7.41 7.59 8.83 9 12 5.83zm0 12.34L8.83 15l-1.41 1.41L12 21l4.59-4.59L15.17 15 12 18.17z" />
  </svg>
);

export function DataTable<T extends Record<string, unknown> | { id?: string | number }>({
  columns,
  data,
  isLoading = false,
  skeletonRows = 4,
  onRowClick,
  pagination,
  sortKey: controlledSortKey,
  sortDirection: controlledSortDirection,
  onSort,
  renderMobileCard,
  renderMobileRow,
  toolbar,
  emptyState,
  className,
}: DataTableProps<T>) {
  const mobileRowRenderer = renderMobileCard ?? renderMobileRow;
  // Internal sort state fallback
  const [internalSortKey, setInternalSortKey] = useState<string | null>(null);
  const [internalSortDir, setInternalSortDir] = useState<'asc' | 'desc'>('asc');

  const activeSortKey = controlledSortKey ?? internalSortKey;
  const activeSortDir = controlledSortDirection ?? internalSortDir;

  const handleSort = (key: string) => {
    let nextDir: 'asc' | 'desc' = 'asc';
    if (activeSortKey === key && activeSortDir === 'asc') {
      nextDir = 'desc';
    }

    if (onSort) {
      onSort(key, nextDir);
    } else {
      setInternalSortKey(key);
      setInternalSortDir(nextDir);
    }
  };

  // Client-side sort fallback if unhandled externally
  const sortedData = useMemo(() => {
    if (onSort || !activeSortKey) return data;
    return [...data].sort((a, b) => {
      const valA = (a as Record<string, unknown>)[activeSortKey];
      const valB = (b as Record<string, unknown>)[activeSortKey];

      if (valA === valB) return 0;
      if (valA === null || valA === undefined) return 1;
      if (valB === null || valB === undefined) return -1;

      if (typeof valA === 'number' && typeof valB === 'number') {
        return activeSortDir === 'asc' ? valA - valB : valB - valA;
      }

      const strA = String(valA).toLowerCase();
      const strB = String(valB).toLowerCase();
      return activeSortDir === 'asc' ? strA.localeCompare(strB) : strB.localeCompare(strA);
    });
  }, [data, activeSortKey, activeSortDir, onSort]);

  const alignClasses = {
    left: 'text-left justify-start',
    center: 'text-center justify-center',
    right: 'text-right justify-end',
  };

  const isEmpty = !isLoading && sortedData.length === 0;

  return (
    <div className={cn('w-full min-w-0 flex flex-col gap-[var(--space-4)]', className)}>
      {toolbar && (
        <div className="w-full min-w-0 flex flex-col min-[600px]:flex-row min-[600px]:items-center justify-between gap-[var(--space-3)]">
          {toolbar}
        </div>
      )}

      {/* Mobile Card Stack Fallback (<600px when renderMobileCard or renderMobileRow is provided) */}
      {mobileRowRenderer && (
        <div className="block min-[600px]:hidden space-y-[var(--space-3)] min-w-0">
          {isLoading ? (
            Array.from({ length: skeletonRows }).map((_, i) => (
              <div
                key={i}
                role="status"
                aria-busy="true"
                aria-label="Loading row"
                className="p-[var(--space-4)] rounded-[var(--radius-card)] bg-surface border border-outline-variant space-y-[var(--space-3)]"
              >
                <div className="flex items-center justify-between gap-[var(--space-3)]">
                  <Skeleton rounded="sm" className="h-4 w-2/5" />
                  <Skeleton rounded="chip" className="h-6 w-16" />
                </div>
                <Skeleton rounded="sm" className="h-3.5 w-3/5" />
                <Skeleton rounded="sm" className="h-3.5 w-1/3" />
              </div>
            ))
          ) : isEmpty ? (
            <EmptyState
              icon={emptyState?.icon}
              title={emptyState?.title || 'No data found'}
              description={emptyState?.description || 'There are no records to display at this time.'}
              action={emptyState?.action}
              size="sm"
            />
          ) : (
            sortedData.map((row, idx) => (
              <div
                key={(row as { id?: string | number }).id ?? idx}
                role={onRowClick ? 'button' : undefined}
                tabIndex={onRowClick ? 0 : undefined}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                onKeyDown={
                  onRowClick
                    ? (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onRowClick(row);
                        }
                      }
                    : undefined
                }
                className={cn(
                  'min-w-0 rounded-[var(--radius-card)] transition-standard',
                  onRowClick && 'state focus-ring cursor-pointer'
                )}
              >
                {mobileRowRenderer(row, idx)}
              </div>
            ))
          )}
        </div>
      )}

      {/* Standard Table + Shared Pagination Shell */}
      <div
        className={cn(
          'w-full min-w-0 rounded-[var(--radius-card)] border border-outline-variant bg-surface overflow-hidden',
          mobileRowRenderer && !pagination && 'hidden min-[600px]:block',
          mobileRowRenderer && pagination && pagination.totalPages <= 1 && 'hidden min-[600px]:block'
        )}
      >
        <div
          className={cn(
            'w-full overflow-x-auto custom-scrollbar',
            mobileRowRenderer ? 'hidden min-[600px]:block' : 'block'
          )}
        >
          <table className="w-full text-left border-collapse type-body text-on-surface">
            {/* Header */}
            <thead>
              <tr className="border-b border-outline-variant bg-surface-container">
                {columns.map((col) => {
                  const isSorted = activeSortKey === col.key;
                  const align = col.align || 'left';

                  return (
                    <th
                      key={col.key}
                      aria-sort={
                        col.sortable
                          ? isSorted
                            ? activeSortDir === 'asc'
                              ? 'ascending'
                              : 'descending'
                            : 'none'
                          : undefined
                      }
                      className={cn(
                        'h-[var(--size-list-row)] px-[var(--space-4)] type-label text-on-surface-variant select-none whitespace-nowrap',
                        align === 'right' && 'text-right',
                        align === 'center' && 'text-center',
                        align === 'left' && 'text-left',
                        col.headerClassName
                      )}
                    >
                      {col.sortable ? (
                        <button
                          type="button"
                          onClick={() => handleSort(col.key)}
                          className={cn(
                            'state touch-target focus-ring inline-flex items-center gap-[var(--space-1)] px-[var(--space-2)] py-[var(--space-1)] rounded-[var(--radius-xs)] text-on-surface-variant hover:text-on-surface cursor-pointer',
                            align === 'left' && '-ml-2',
                            align === 'right' && '-mr-2',
                            alignClasses[align]
                          )}
                        >
                          <span>{col.header}</span>
                          <span className="inline-flex items-center">
                            {isSorted ? (
                              <Icon
                                name="expand_more"
                                size="sm"
                                className={cn(
                                  'text-primary transition-transform duration-[var(--motion-fast)]',
                                  activeSortDir === 'asc' && 'rotate-180'
                                )}
                              />
                            ) : (
                              <UnsortedIcon className="text-on-surface-variant" />
                            )}
                          </span>
                        </button>
                      ) : (
                        <div className={cn('flex items-center', alignClasses[align])}>
                          {col.header}
                        </div>
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>

            {/* Body */}
            {(isLoading || sortedData.length > 0) && (
              <tbody className="divide-y divide-outline-variant">
                {isLoading ? (
                  <TableRowSkeleton columns={columns.length} rows={skeletonRows} />
                ) : (
                  sortedData.map((row, rIdx) => (
                    <tr
                      key={(row as { id?: string | number }).id ?? rIdx}
                      tabIndex={onRowClick ? 0 : undefined}
                      onClick={onRowClick ? () => onRowClick(row) : undefined}
                      onKeyDown={
                        onRowClick
                          ? (e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                onRowClick(row);
                              }
                            }
                          : undefined
                      }
                      className={cn(
                        'transition-standard',
                        onRowClick
                          ? 'focus-ring cursor-pointer hover:bg-state-hover active:bg-state-active'
                          : 'hover:bg-state-hover'
                      )}
                    >
                      {columns.map((col) => {
                        const align = col.align || 'left';
                        const cellContent = col.render
                          ? col.render(row, rIdx)
                          : (row as Record<string, unknown>)[col.key] != null
                          ? String((row as Record<string, unknown>)[col.key])
                          : null;

                        return (
                          <td
                            key={col.key}
                            className={cn(
                              'px-[var(--space-4)] py-[var(--space-3)] align-middle type-body text-on-surface',
                              align === 'right' && 'text-right',
                              align === 'center' && 'text-center',
                              align === 'left' && 'text-left',
                              col.className
                            )}
                          >
                            {cellContent}
                          </td>
                        );
                      })}
                    </tr>
                  ))
                )}
              </tbody>
            )}
          </table>

          {isEmpty && (
            <div className="p-[var(--space-2)] min-[600px]:p-[var(--space-4)]">
              <EmptyState
                icon={emptyState?.icon}
                title={emptyState?.title || 'No data found'}
                description={emptyState?.description || 'There are no records to display at this time.'}
                action={emptyState?.action}
                size="sm"
                className="border-0"
              />
            </div>
          )}
        </div>

        {/* Pagination Footer (visible on both mobile and desktop) */}
        {pagination && pagination.totalPages > 1 && (
          <div
            className={cn(
              'flex flex-col min-[600px]:flex-row items-center justify-between gap-[var(--space-3)] px-[var(--space-4)] py-[var(--space-3)] bg-surface-container type-body text-on-surface-variant',
              mobileRowRenderer ? 'min-[600px]:border-t min-[600px]:border-outline-variant' : 'border-t border-outline-variant'
            )}
          >
            <div>
              {pagination.totalCount !== undefined ? (
                <span>
                  Showing{' '}
                  <strong className="font-medium text-on-surface tabular-nums">
                    {Math.min(
                      (pagination.currentPage - 1) * (pagination.pageSize || 10) + 1,
                      pagination.totalCount
                    )}
                  </strong>{' '}
                  to{' '}
                  <strong className="font-medium text-on-surface tabular-nums">
                    {Math.min(
                      pagination.currentPage * (pagination.pageSize || 10),
                      pagination.totalCount
                    )}
                  </strong>{' '}
                  of{' '}
                  <strong className="font-medium text-on-surface tabular-nums">
                    {pagination.totalCount}
                  </strong>{' '}
                  results
                </span>
              ) : (
                <span>
                  Page <strong className="font-medium text-on-surface tabular-nums">{pagination.currentPage}</strong> of{' '}
                  <strong className="font-medium text-on-surface tabular-nums">{pagination.totalPages}</strong>
                </span>
              )}
            </div>

            <div className="flex items-center gap-[var(--space-2)]">
              <Button
                variant="outline"
                size="sm"
                disabled={pagination.currentPage <= 1 || isLoading}
                onClick={() => pagination.onPageChange(pagination.currentPage - 1)}
                leftIcon={<Icon name="chevron_left" size="sm" />}
              >
                Previous
              </Button>
              <span className="px-[var(--space-2)] type-label text-on-surface tabular-nums">
                {pagination.currentPage} / {pagination.totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={pagination.currentPage >= pagination.totalPages || isLoading}
                onClick={() => pagination.onPageChange(pagination.currentPage + 1)}
                rightIcon={<Icon name="chevron_right" size="sm" />}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
