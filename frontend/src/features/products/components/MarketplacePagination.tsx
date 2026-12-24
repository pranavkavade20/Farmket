import React from 'react';
import { AppIcon, Button } from '@/components/ui';
import { useI18n } from '@/i18n/I18nContext';
import { cn } from '@/lib/utils/cn';
import { formatNumber } from '@/lib/utils/format';

export interface MarketplacePaginationProps {
  page: number;
  totalPages: number;
  pageSize: number;
  total: number;
  onPageChange: (nextPage: number) => void;
}

export const MarketplacePagination: React.FC<MarketplacePaginationProps> = ({
  page,
  totalPages,
  pageSize,
  total,
  onPageChange,
}) => {
  const { t } = useI18n();
  if (totalPages <= 1) return null;

  const startItem = (page - 1) * pageSize + 1;
  const endItem = Math.min(page * pageSize, total);

  const visiblePages = Array.from({ length: totalPages }, (_, idx) => idx + 1).filter(
    (p) => p === 1 || p === totalPages || (p >= page - 1 && p <= page + 1)
  );

  return (
    <nav
      aria-label={t('marketplace.paginationAria')}
      className="pt-[var(--space-6)] border-t border-outline-variant flex flex-col min-[600px]:flex-row items-center justify-between gap-[var(--space-4)]"
    >
      <p className="type-body text-on-surface-variant m-0 tabular-nums">
        {t('marketplace.showingRange', {
          start: formatNumber(startItem, 0),
          end: formatNumber(endItem, 0),
          total: formatNumber(total, 0),
        })}
      </p>

      <div className="flex items-center gap-[var(--space-2)]">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={page <= 1}
          leftIcon={<AppIcon name="chevron-left" size="sm" />}
          onClick={() => onPageChange(Math.max(1, page - 1))}
        >
          {t('common.previous')}
        </Button>

        <div className="flex items-center gap-[var(--space-1)] px-[var(--space-1)]">
          {visiblePages.map((p, i, arr) => {
            const prevPage = arr[i - 1];
            const hasGap = Boolean(prevPage && p - prevPage > 1);
            return (
              <div key={p} className="flex items-center">
                {hasGap && (
                  <span
                    aria-hidden="true"
                    className="px-[var(--space-2)] type-body text-on-surface-variant"
                  >
                    &hellip;
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => onPageChange(p)}
                  aria-current={p === page ? 'page' : undefined}
                  aria-label={t('marketplace.pageAria', { page: p })}
                  className={cn(
                    'relative h-[var(--size-control-h)] min-w-[var(--size-control-h)] px-[var(--space-2)] rounded-full type-label transition-colors state focus-ring touch-target cursor-pointer tabular-nums',
                    p === page
                      ? 'bg-primary text-on-primary'
                      : 'text-on-surface-variant hover:text-on-surface'
                  )}
                >
                  {formatNumber(p, 0)}
                </button>
              </div>
            );
          })}
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={page >= totalPages}
          rightIcon={<AppIcon name="chevron-right" size="sm" />}
          onClick={() => onPageChange(Math.min(totalPages, page + 1))}
        >
          {t('common.next')}
        </Button>
      </div>
    </nav>
  );
};

export default MarketplacePagination;
