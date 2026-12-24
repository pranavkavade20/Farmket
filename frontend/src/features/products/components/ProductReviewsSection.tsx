import React from 'react';
import { Link } from 'react-router-dom';
import { AppIcon, Button, EmptyState, Textarea } from '@/components/ui';
import type { Product, User } from '@/types';
import { useI18n } from '@/i18n/I18nContext';
import { cn } from '@/lib/utils/cn';
import { formatDate } from '@/lib/utils/format';

export interface ProductReviewsSectionProps {
  product: Product;
  user: User | null;
  avgRating: string | null;
  reviewsCount: number;
  rating: number;
  onRatingChange: (value: number) => void;
  comment: string;
  onCommentChange: (value: string) => void;
  isSubmittingReview: boolean;
  onSubmitReview: (e: React.FormEvent) => void;
}

export const ProductReviewsSection: React.FC<ProductReviewsSectionProps> = ({
  product,
  user,
  avgRating,
  reviewsCount,
  rating,
  onRatingChange,
  comment,
  onCommentChange,
  isSubmittingReview,
  onSubmitReview,
}) => {
  const { t, plural, locale } = useI18n();
  return (
  <section
    aria-labelledby="reviews-heading"
    className="pt-[var(--space-10)] border-t border-outline-variant"
  >
    <div className="flex flex-col min-[600px]:flex-row min-[600px]:items-center justify-between gap-[var(--space-3)] mb-[var(--space-8)]">
      <div>
        <h2 id="reviews-heading" className="type-headline text-on-surface m-0">
          {t('product.reviewsTitle')}
        </h2>
        <p className="type-body text-on-surface-variant mt-[var(--space-1)] m-0">
          {t('product.reviewsSubtitle')}
        </p>
      </div>

      {avgRating && (
        <div className="inline-flex items-center gap-[var(--space-2)] bg-surface px-[var(--space-4)] py-[var(--space-2)] rounded-[var(--radius-card)] border border-outline-variant w-fit tabular-nums">
          <AppIcon name="star" filled size="sm" className="text-warning" />
          <span className="type-label text-on-surface">{avgRating}</span>
          <span className="type-caption text-on-surface-variant">
            ({plural('product.reviewCount', reviewsCount)})
          </span>
        </div>
      )}
    </div>

    <div className="grid grid-cols-1 min-[840px]:grid-cols-3 gap-[var(--space-6)] min-[1200px]:gap-[var(--space-8)]">
      {/* Reviews List */}
      <div className="min-[840px]:col-span-2 space-y-[var(--space-4)] min-w-0">
        {product.reviews.length === 0 ? (
          <EmptyState
            size="sm"
            icon={<AppIcon name="chat" size="xl" />}
            title={t('product.noReviewsTitle')}
            description={t('product.noReviewsDesc')}
          />
        ) : (
          product.reviews.map((rev) => (
            <div
              key={rev.id}
              className="bg-surface p-[var(--space-5)] min-[600px]:p-[var(--space-6)] rounded-[var(--radius-card)] border border-outline-variant"
            >
              <div className="flex items-center justify-between gap-[var(--space-2)] mb-[var(--space-2)]">
                <span className="type-subtitle text-on-surface">
                  {rev.buyer_name || t('product.buyerDefault')}
                </span>
                <span className="type-caption text-on-surface-variant tabular-nums">
                  {formatDate(rev.created_at, undefined, locale)}
                </span>
              </div>

              <div
                className="flex gap-[var(--space-1)] mb-[var(--space-3)]"
                aria-label={t('product.ratedAria', { rating: rev.rating })}
              >
                {[1, 2, 3, 4, 5].map((starValue) => (
                  <AppIcon
                    key={starValue}
                    name="star"
                    size="sm"
                    filled={starValue <= rev.rating}
                    className={
                      starValue <= rev.rating ? 'text-warning' : 'text-outline-variant'
                    }
                  />
                ))}
              </div>

              <p className="type-body text-on-surface-variant m-0 max-w-[75ch]">
                {rev.comment}
              </p>
            </div>
          ))
        )}
      </div>

      {/* Write a Review Card */}
      <div className="h-fit min-[840px]:sticky min-[840px]:top-24 bg-surface p-[var(--space-6)] rounded-[var(--radius-card)] border border-outline-variant min-w-0">
        <h3 className="type-title text-on-surface mb-[var(--space-4)] m-0">
          {t('product.writeReview')}
        </h3>

        {user ? (
          user.id === product.farmer ? (
            <div className="text-center py-[var(--space-6)]">
              <p className="type-body text-on-surface-variant m-0">
                {t('product.cannotReviewOwn')}
              </p>
            </div>
          ) : (
            <form onSubmit={onSubmitReview} className="space-y-[var(--space-4)]">
              <div>
                <p className="type-caption font-medium text-on-surface-variant uppercase tracking-wider mb-[var(--space-2)] m-0">
                  {t('product.yourRating')}
                </p>
                <div className="flex gap-[var(--space-1)]" role="group" aria-label={t('product.selectRatingAria')}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => onRatingChange(star)}
                      aria-pressed={star <= rating}
                      className="relative h-[var(--size-control-h)] w-[var(--size-control-h)] rounded-full inline-flex items-center justify-center state focus-ring touch-target cursor-pointer"
                      aria-label={t('product.rateStarsAria', { count: star })}
                    >
                      <AppIcon
                        name="star"
                        size="lg"
                        filled={star <= rating}
                        className={cn(
                          'transition-colors',
                          star <= rating ? 'text-warning' : 'text-outline-variant'
                        )}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <Textarea
                label={t('product.yourComment')}
                value={comment}
                onChange={(e) => onCommentChange(e.target.value)}
                rows={4}
                placeholder={t('product.reviewPlaceholder')}
              />

              <Button
                type="submit"
                variant="primary"
                size="md"
                fullWidth
                isLoading={isSubmittingReview}
              >
                {t('product.submitReview')}
              </Button>
            </form>
          )
        ) : (
          <div className="text-center py-[var(--space-6)] space-y-[var(--space-4)]">
            <p className="type-body text-on-surface-variant m-0">
              {t('product.signInToReviewDesc')}
            </p>
            <Link
              to="/login"
              className="relative inline-flex items-center justify-center w-full min-h-[var(--size-control-h)] px-[var(--space-6)] rounded-[var(--radius-button)] bg-primary text-on-primary type-label state focus-ring touch-target whitespace-nowrap"
            >
              {t('product.signInToReviewBtn')}
            </Link>
          </div>
        )}
      </div>
    </div>
  </section>
  );
};

export default ProductReviewsSection;
