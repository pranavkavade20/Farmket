import React from 'react';
import { AppIcon } from '@/components/ui';
import { useI18n } from '@/i18n/I18nContext';
import { cn } from '@/lib/utils/cn';
import { formatNumber } from '@/lib/utils/format';

export interface FeedActionButtonsProps {
  isDesktop?: boolean;
  isLiked: boolean;
  likesCount: number;
  commentsCount: number;
  isSaved: boolean;
  onLike: () => void;
  onComment: () => void;
  onSave: () => void;
  onShare: () => void;
}

export const FeedActionButtons: React.FC<FeedActionButtonsProps> = ({
  isDesktop = false,
  isLiked,
  likesCount,
  commentsCount,
  isSaved,
  onLike,
  onComment,
  onSave,
  onShare,
}) => {
  const { t } = useI18n();
  return (
  <>
    {/* Like Button */}
    <button
      type="button"
      onClick={onLike}
      aria-pressed={isLiked}
      className={cn(
        'relative inline-flex items-center justify-center transition-colors duration-[var(--motion-fast)] cursor-pointer select-none state focus-ring touch-target',
        isDesktop
          ? 'flex-col gap-[var(--space-1)] w-full py-[var(--space-1)] rounded-[var(--radius-card)]'
          : 'gap-[var(--space-1)] min-h-[var(--size-control-h)] px-[var(--space-3)] rounded-[var(--radius-button)]',
        isLiked ? 'text-error' : 'text-on-surface-variant hover:text-error'
      )}
      title={t('socialFeed.likeAria')}
      aria-label={t('socialFeed.likeAria')}
    >
      <span
        className={cn(
          'inline-grid place-items-center transition-colors',
          isDesktop &&
            cn(
              'h-10 w-10 rounded-full border',
              isLiked
                ? 'bg-error-container text-error border-transparent'
                : 'bg-surface border-outline-variant text-on-surface-variant'
            )
        )}
      >
        <AppIcon name="heart" filled={isLiked} size="md" className="transition-transform duration-150 active:scale-90" />
      </span>
      <span className="type-caption font-medium tabular-nums">
        {formatNumber(likesCount, 0)}
      </span>
    </button>

    {/* Comment Button */}
    <button
      type="button"
      onClick={onComment}
      className={cn(
        'relative inline-flex items-center justify-center text-on-surface-variant hover:text-primary transition-colors duration-[var(--motion-fast)] cursor-pointer select-none state focus-ring touch-target',
        isDesktop
          ? 'flex-col gap-[var(--space-1)] w-full py-[var(--space-1)] rounded-[var(--radius-card)]'
          : 'gap-[var(--space-1)] min-h-[var(--size-control-h)] px-[var(--space-3)] rounded-[var(--radius-button)]'
      )}
      title={t('socialFeed.commentsAria')}
      aria-label={t('socialFeed.commentsAria')}
    >
      <span
        className={cn(
          'inline-grid place-items-center transition-colors',
          isDesktop &&
            'h-10 w-10 rounded-full bg-surface border border-outline-variant text-on-surface-variant'
        )}
      >
        <AppIcon name="chat" size="md" />
      </span>
      <span className="type-caption font-medium tabular-nums">
        {formatNumber(commentsCount, 0)}
      </span>
    </button>

    {/* Share Button */}
    <button
      type="button"
      onClick={onShare}
      className={cn(
        'relative inline-flex items-center justify-center text-on-surface-variant hover:text-primary transition-colors duration-[var(--motion-fast)] cursor-pointer select-none state focus-ring touch-target',
        isDesktop
          ? 'flex-col gap-[var(--space-1)] w-full py-[var(--space-1)] rounded-[var(--radius-card)]'
          : 'gap-[var(--space-1)] min-h-[var(--size-control-h)] px-[var(--space-3)] rounded-[var(--radius-button)]'
      )}
      title={t('socialFeed.shareAria')}
      aria-label={t('socialFeed.shareAria')}
    >
      <span
        className={cn(
          'inline-grid place-items-center transition-colors',
          isDesktop &&
            'h-10 w-10 rounded-full bg-surface border border-outline-variant text-on-surface-variant'
        )}
      >
        <AppIcon name="share" size="md" />
      </span>
      {isDesktop && <span className="type-caption font-medium text-center leading-tight break-words max-w-full">{t('socialFeed.shareLabel')}</span>}
    </button>

    {/* Bookmark Button */}
    <button
      type="button"
      onClick={onSave}
      aria-pressed={isSaved}
      className={cn(
        'relative inline-flex items-center justify-center transition-colors duration-[var(--motion-fast)] cursor-pointer select-none state focus-ring touch-target',
        isDesktop
          ? 'flex-col gap-[var(--space-1)] w-full py-[var(--space-1)] rounded-[var(--radius-card)]'
          : 'gap-[var(--space-1)] min-h-[var(--size-control-h)] px-[var(--space-3)] rounded-[var(--radius-button)]',
        isSaved ? 'text-primary' : 'text-on-surface-variant hover:text-primary'
      )}
      title={isSaved ? t('socialFeed.removeBookmarkAria') : t('socialFeed.bookmarkAria')}
      aria-label={isSaved ? t('socialFeed.removeBookmarkAria') : t('socialFeed.bookmarkAria')}
    >
      <span
        className={cn(
          'inline-grid place-items-center transition-colors',
          isDesktop &&
            cn(
              'h-10 w-10 rounded-full border',
              isSaved
                ? 'bg-primary-container text-on-primary-container border-transparent'
                : 'bg-surface border-outline-variant text-on-surface-variant'
            )
        )}
      >
        <AppIcon name="bookmark" filled={isSaved} size="md" className="transition-transform duration-150 active:scale-90" />
      </span>
      {isDesktop && <span className="type-caption font-medium text-center leading-tight break-words max-w-full">{t('socialFeed.saveLabel')}</span>}
    </button>
  </>
  );
};

export default FeedActionButtons;
