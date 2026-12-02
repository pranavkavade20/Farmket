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
import { Avatar, Badge, Button, Icon } from '@/components/ui';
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

  const promptSignIn = (actionText: string) => {
    toast.error(`Please sign in to ${actionText}.`, {
      action: {
        label: 'Sign In',
        onClick: () => navigate('/login'),
      },
    });
  };

  const handleLike = async () => {
    if (!user) {
      promptSignIn('like updates');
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
      toast.error('Could not update like status');
    }
  };

  const handleSave = async () => {
    if (!user) {
      promptSignIn('save farm stories');
      return;
    }
    const nextSaved = !isSaved;
    setPendingSave(nextSaved);
    try {
      if (nextSaved) {
        await savePost(post.id).unwrap();
        toast.success('Post saved to bookmarks');
      } else {
        await unsavePost(post.id).unwrap();
        toast.info('Post removed from saved collection');
      }
    } catch {
      setPendingSave(null);
      toast.error('Could not update bookmark status');
    }
  };

  const handleShare = async () => {
    const postUrl = `${window.location.origin}/feed#post-${post.id}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: post.title || 'Farmket Farmer Story',
          text: post.description || 'Check out this fresh farm update on Farmket.',
          url: postUrl,
        });
        return;
      } catch {
        // Fall back to clipboard
      }
    }
    await navigator.clipboard.writeText(postUrl);
    toast.success('Post link copied to clipboard');
  };

  const farmerName =
    post.farmer?.first_name || post.farmer?.username
      ? `${post.farmer?.first_name || ''} ${post.farmer?.last_name || ''}`.trim() ||
        post.farmer?.username ||
        'Local Producer'
      : 'Local Producer';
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
                  {post.farmer?.is_verified && (
                    <Badge
                      variant="success"
                      size="sm"
                      icon={<Icon name="verified_user" className="h-3.5 w-3.5" />}
                    >
                      <span className="hidden min-[600px]:inline">
                        Verified Producer
                      </span>
                    </Badge>
                  )}
                  {post.is_pinned && (
                    <span
                      title="Pinned Announcement"
                      aria-label="Pinned Announcement"
                      className="text-primary inline-flex items-center"
                    >
                      <Icon name="push_pin" filled size="sm" className="rotate-45" />
                    </span>
                  )}
                </div>

                <p className="type-caption text-on-surface-variant flex items-center gap-[var(--space-1)] mt-0.5 m-0 tabular-nums">
                  {post.location && (
                    <>
                      <Icon name="location_on" className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate max-w-[140px] min-[600px]:max-w-[200px]">
                        {post.location}
                      </span>
                      <span aria-hidden="true">&bull;</span>
                    </>
                  )}
                  <span>{formatRelativeTime(post.created_at)}</span>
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
                View Farm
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
                  {isCaptionExpanded ? 'Show less' : 'Read more'}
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
