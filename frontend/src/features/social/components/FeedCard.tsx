import React, { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import {
  useLikePostMutation,
  useUnlikePostMutation,
  useSavePostMutation,
  useUnsavePostMutation,
} from '../api/socialApi';
import { useAppSelector } from '@/app/hooks';
import type { Post, Product } from '@/types';
import { AppIcon, Avatar, Badge, Button } from '@/components/ui';
import { useI18n } from '@/i18n/I18nContext';
import { cn } from '@/lib/utils/cn';
import { formatRelativeTime } from '@/lib/utils/format';
import { resolveMediaUrl } from '@/lib/utils/media';
import { MOTION_DURATION } from '@/styles/motion';
import { toast } from 'sonner';
import { FeedActionButtons } from './FeedActionButtons';
import { FeedMediaCarousel } from './FeedMediaCarousel';
import { FeedPinnedProductCard } from './FeedPinnedProductCard';

interface FeedCardProps {
  post: Post;
  onCommentClick: (postId: number) => void;
  onBuyNowClick: (product: Product) => void;
  isActive?: boolean;
}

export const FeedCard: React.FC<FeedCardProps> = ({
  post,
  onCommentClick,
  onBuyNowClick,
  isActive = false,
}) => {
  const { t, locale } = useI18n();
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();
  const [likePost] = useLikePostMutation();
  const [unlikePost] = useUnlikePostMutation();
  const [savePost] = useSavePostMutation();
  const [unsavePost] = useUnsavePostMutation();

  const [pendingLike, setPendingLike] = useState<boolean | null>(null);
  const [syncedLikeProp, setSyncedLikeProp] = useState(post.is_liked);
  const [pendingSave, setPendingSave] = useState<boolean | null>(null);
  const [syncedSaveProp, setSyncedSaveProp] = useState(post.is_saved);
  const [isCaptionExpanded, setIsCaptionExpanded] = useState(false);

  if (post.is_liked !== syncedLikeProp) {
    setSyncedLikeProp(post.is_liked);
    setPendingLike(null);
  }
  if (post.is_saved !== syncedSaveProp) {
    setSyncedSaveProp(post.is_saved);
    setPendingSave(null);
  }

  const { user } = useAppSelector((state) => state.auth);

  const isLiked = pendingLike !== null ? pendingLike : post.is_liked;
  const likesCount =
    pendingLike === null || pendingLike === post.is_liked
      ? post.likes_count
      : Math.max(0, post.likes_count + (pendingLike ? 1 : -1));
  const isSaved = pendingSave !== null ? pendingSave : post.is_saved;

  const promptSignIn = (messageKey: string) => {
    toast.error(t(messageKey), {
      action: {
        label: t('auth.signInBtn'),
        onClick: () => navigate('/login'),
      },
    });
  };

  const handleLike = async () => {
    if (!user) {
      promptSignIn('socialFeed.signInToLike');
      return;
    }
    const nextLiked = !isLiked;
    setPendingLike(nextLiked);
    try {
      if (nextLiked) {
        await likePost(post.id).unwrap();
      } else {
        await unlikePost(post.id).unwrap();
      }
    } catch {
      setPendingLike(null);
      toast.error(t('socialFeed.likeErrorToast'));
    }
  };

  const handleSave = async () => {
    if (!user) {
      promptSignIn('socialFeed.signInToSave');
      return;
    }
    const nextSaved = !isSaved;
    setPendingSave(nextSaved);
    try {
      if (nextSaved) {
        await savePost(post.id).unwrap();
        toast.success(t('socialFeed.savedToast'));
      } else {
        await unsavePost(post.id).unwrap();
        toast.info(t('socialFeed.unsavedToast'));
      }
    } catch {
      setPendingSave(null);
      toast.error(t('socialFeed.saveErrorToast'));
    }
  };

  const handleShare = async () => {
    const postUrl = `${window.location.origin}/feed#post-${post.id}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: post.title || t('socialFeed.shareTitleFallback'),
          text: post.description || t('socialFeed.shareTextFallback'),
          url: postUrl,
        });
        return;
      } catch {
        // Fall back to clipboard
      }
    }
    await navigator.clipboard.writeText(postUrl);
    toast.success(t('socialFeed.shareCopiedToast'));
  };

  const farmerName =
    post.farmer?.first_name || post.farmer?.username
      ? `${post.farmer?.first_name || ''} ${post.farmer?.last_name || ''}`.trim() ||
        post.farmer?.username ||
        t('socialFeed.localProducerFallback')
      : t('socialFeed.localProducerFallback');
  const farmerInitials = (farmerName || 'F').charAt(0).toUpperCase();
  const farmerAvatarUrl = resolveMediaUrl(post.farmer?.profile_picture);

  const captionText = post.description || '';
  const isLongCaption = captionText.length > 140;
  const displayCaption =
    isLongCaption && !isCaptionExpanded
      ? `${captionText.slice(0, 140)}...`
      : captionText;

  const navigateToFarmerProfile = () => {
    if (post.farmer?.id) {
      navigate(`/farmers/${post.farmer.id}`);
    }
  };

  return (
    <motion.article
      id={`post-${post.id}`}
      initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: prefersReducedMotion ? 0 : MOTION_DURATION.fast,
      }}
      className={cn(
        'bg-surface rounded-[var(--radius-card)] border overflow-hidden transition-colors duration-[var(--motion-fast)] min-w-0',
        isActive
          ? 'border-primary ring-1 ring-primary'
          : 'border-outline-variant hover:border-outline'
      )}
    >
      <div className="flex flex-col min-[600px]:flex-row min-w-0">
        {/* Main Feed Content Column */}
        <div className="flex-1 min-w-0">
          {/* Farmer Header Strip */}
          <div className="p-[var(--space-4)] min-[600px]:px-[var(--space-5)] flex items-center justify-between gap-[var(--space-3)] border-b border-outline-variant">
            <button
              type="button"
              onClick={navigateToFarmerProfile}
              disabled={!post.farmer?.id}
              className="flex items-center gap-[var(--space-3)] text-left min-w-0 cursor-pointer disabled:cursor-default group/author focus-ring rounded-[var(--radius-sm)]"
            >
              <Avatar
                src={farmerAvatarUrl ?? undefined}
                alt={farmerName}
                fallback={farmerInitials}
                size="md"
              />

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-[var(--space-2)] min-w-0">
                  <h3 className="type-subtitle text-on-surface group-hover/author:text-primary transition-colors truncate m-0">
                    {farmerName}
                  </h3>
                  {post.farmer?.is_farmer_verified && (
                    <Badge
                      variant="success"
                      size="sm"
                      icon={<AppIcon name="shield-check" size="xs" />}
                    >
                      <span className="hidden min-[600px]:inline">
                        {t('socialFeed.verifiedProducer')}
                      </span>
                    </Badge>
                  )}
                  {post.is_pinned && (
                    <span
                      title={t('socialFeed.pinnedAnnouncement')}
                      aria-label={t('socialFeed.pinnedAnnouncement')}
                      className="text-primary inline-flex items-center"
                    >
                      <AppIcon name="pin" active size="sm" className="rotate-45" />
                    </span>
                  )}
                </div>

                <p className="type-caption text-on-surface-variant flex items-center gap-[var(--space-1)] mt-0.5 m-0 tabular-nums">
                  {post.location && (
                    <>
                      <AppIcon name="map-pin" size="xs" className="shrink-0" />
                      <span className="truncate max-w-[140px] min-[600px]:max-w-[200px]">
                        {post.location}
                      </span>
                      <span aria-hidden="true">&bull;</span>
                    </>
                  )}
                  <span>{formatRelativeTime(post.created_at, { locale, t })}</span>
                </p>
              </div>
            </button>

            {/* Visit Storefront Quick Action */}
            {post.farmer?.id && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={navigateToFarmerProfile}
                className="hidden min-[600px]:inline-flex shrink-0"
              >
                {t('socialFeed.viewFarmBtn')}
              </Button>
            )}
          </div>

          {/* Caption & Post Body */}
          <div className="px-[var(--space-4)] min-[600px]:px-[var(--space-5)] py-[var(--space-4)] space-y-[var(--space-2)]">
            {post.title && (
              <h4 className="type-title text-on-surface m-0">{post.title}</h4>
            )}

            <div className="type-body text-on-surface-variant whitespace-pre-wrap break-words max-w-[75ch]">
              {displayCaption}
              {isLongCaption && (
                <button
                  type="button"
                  onClick={() => setIsCaptionExpanded((e) => !e)}
                  className="ml-1.5 type-label text-primary hover:underline cursor-pointer focus-ring rounded-[var(--radius-xs)]"
                >
                  {isCaptionExpanded ? t('socialFeed.showLess') : t('socialFeed.readMore')}
                </button>
              )}
            </div>

            {post.hashtags && post.hashtags.length > 0 && (
              <div className="flex flex-wrap gap-[var(--space-2)] pt-[var(--space-1)]">
                {post.hashtags.map((tag: string, i: number) => (
                  <span
                    key={`${tag}-${i}`}
                    className="inline-flex items-center min-h-6 px-[var(--space-2)] rounded-[var(--radius-chip)] bg-secondary-container text-on-secondary-container type-caption font-medium select-none"
                  >
                    #{tag.replace(/^#/, '')}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Media Showcase Area */}
          {post.media && post.media.length > 0 && (
            <FeedMediaCarousel media={post.media} title={post.title} />
          )}

          {/* Commerce Section: Pinned Harvest Product */}
          {post.product && (
            <FeedPinnedProductCard
              product={post.product}
              user={user}
              onActionClick={onBuyNowClick}
            />
          )}

          {/* Mobile Action Bar */}
          <div className="min-[600px]:hidden flex items-center justify-between px-[var(--space-2)] py-[var(--space-2)] border-t border-outline-variant bg-surface">
            <FeedActionButtons
              isDesktop={false}
              isLiked={isLiked}
              likesCount={likesCount}
              commentsCount={post.comments_count}
              isSaved={isSaved}
              onLike={handleLike}
              onComment={() => onCommentClick(post.id)}
              onSave={handleSave}
              onShare={handleShare}
            />
          </div>
        </div>

        {/* Desktop Vertical Action Column */}
        <div className="hidden min-[600px]:flex flex-col items-center justify-center p-[var(--space-3)] border-l border-outline-variant w-20 bg-surface-container gap-[var(--space-4)] shrink-0">
          <FeedActionButtons
            isDesktop
            isLiked={isLiked}
            likesCount={likesCount}
            commentsCount={post.comments_count}
            isSaved={isSaved}
            onLike={handleLike}
            onComment={() => onCommentClick(post.id)}
            onSave={handleSave}
            onShare={handleShare}
          />
        </div>
      </div>
    </motion.article>
  );
};
