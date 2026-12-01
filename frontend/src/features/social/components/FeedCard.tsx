import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import {
  useLikePostMutation,
  useUnlikePostMutation,
  useSavePostMutation,
  useUnsavePostMutation,
} from '../api/socialApi';
import { useAppSelector } from '@/app/hooks';
import type { Post, Product } from '@/types';
import { Badge, Button, Icon } from '@/components/ui';
import { MEDIA_BASE_URL } from '@/config/env';
import { cn } from '@/lib/utils/cn';
import { toast } from 'sonner';

interface FeedCardProps {
  post: Post;
  onCommentClick: (postId: number) => void;
  onBuyNowClick: (product: Product) => void;
  isActive?: boolean;
}

interface ActionButtonsProps {
  isDesktop?: boolean;
  isLiked: boolean;
  likesCount: number;
  handleLike: () => void;
  onCommentClick: (postId: number) => void;
  post: Post;
  handleSave: () => void;
  isSaved: boolean;
  handleShare: () => void;
}

const resolveMediaUrl = (url?: string) => {
  if (!url) return '';
  if (url.startsWith('http')) return url;
  return `${MEDIA_BASE_URL}${url}`;
};

const formatTimeAgo = (dateStr: string) => {
  const date = new Date(dateStr);
  const now = new Date();
  const diffSec = Math.floor((now.getTime() - date.getTime()) / 1000);
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return date.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
};

const ActionButtons: React.FC<ActionButtonsProps> = ({
  isDesktop = false,
  isLiked,
  likesCount,
  handleLike,
  onCommentClick,
  post,
  handleSave,
  isSaved,
  handleShare,
}) => (
  <>
    {/* Like Button */}
    <button
      type="button"
      onClick={handleLike}
      aria-pressed={isLiked}
      className={cn(
        'relative inline-flex items-center justify-center transition-colors duration-[var(--motion-fast)] cursor-pointer select-none state focus-ring touch-target',
        isDesktop
          ? 'flex-col gap-[var(--space-1)] w-full py-[var(--space-1)] rounded-[var(--radius-card)]'
          : 'gap-[var(--space-1)] min-h-[var(--size-control-h)] px-[var(--space-3)] rounded-[var(--radius-button)]',
        isLiked ? 'text-error' : 'text-on-surface-variant hover:text-error'
      )}
      title="Like update"
      aria-label="Like update"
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
        <Icon name="favorite" filled={isLiked} size="sm" />
      </span>
      <span className="[font:var(--type-caption)] font-medium tabular-nums">{likesCount}</span>
    </button>

    {/* Comment Button */}
    <button
      type="button"
      onClick={() => onCommentClick(post.id)}
      className={cn(
        'relative inline-flex items-center justify-center text-on-surface-variant hover:text-primary transition-colors duration-[var(--motion-fast)] cursor-pointer select-none state focus-ring touch-target',
        isDesktop
          ? 'flex-col gap-[var(--space-1)] w-full py-[var(--space-1)] rounded-[var(--radius-card)]'
          : 'gap-[var(--space-1)] min-h-[var(--size-control-h)] px-[var(--space-3)] rounded-[var(--radius-button)]'
      )}
      title="View comments"
      aria-label="View comments"
    >
      <span
        className={cn(
          'inline-grid place-items-center transition-colors',
          isDesktop &&
            'h-10 w-10 rounded-full bg-surface border border-outline-variant text-on-surface-variant'
        )}
      >
        <Icon name="chat" size="sm" />
      </span>
      <span className="[font:var(--type-caption)] font-medium tabular-nums">
        {post.comments_count}
      </span>
    </button>

    {/* Share Button */}
    <button
      type="button"
      onClick={handleShare}
      className={cn(
        'relative inline-flex items-center justify-center text-on-surface-variant hover:text-primary transition-colors duration-[var(--motion-fast)] cursor-pointer select-none state focus-ring touch-target',
        isDesktop
          ? 'flex-col gap-[var(--space-1)] w-full py-[var(--space-1)] rounded-[var(--radius-card)]'
          : 'gap-[var(--space-1)] min-h-[var(--size-control-h)] px-[var(--space-3)] rounded-[var(--radius-button)]'
      )}
      title="Share update"
      aria-label="Share update"
    >
      <span
        className={cn(
          'inline-grid place-items-center transition-colors',
          isDesktop &&
            'h-10 w-10 rounded-full bg-surface border border-outline-variant text-on-surface-variant'
        )}
      >
        <Icon name="share" size="sm" />
      </span>
      {isDesktop && <span className="[font:var(--type-caption)] font-medium">Share</span>}
    </button>

    {/* Bookmark Button */}
    <button
      type="button"
      onClick={handleSave}
      aria-pressed={isSaved}
      className={cn(
        'relative inline-flex items-center justify-center transition-colors duration-[var(--motion-fast)] cursor-pointer select-none state focus-ring touch-target',
        isDesktop
          ? 'flex-col gap-[var(--space-1)] w-full py-[var(--space-1)] rounded-[var(--radius-card)]'
          : 'gap-[var(--space-1)] min-h-[var(--size-control-h)] px-[var(--space-3)] rounded-[var(--radius-button)]',
        isSaved ? 'text-primary' : 'text-on-surface-variant hover:text-primary'
      )}
      title="Bookmark post"
      aria-label="Bookmark post"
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
        <Icon name="bookmark" filled={isSaved} size="sm" />
      </span>
      {isDesktop && <span className="[font:var(--type-caption)] font-medium">Save</span>}
    </button>
  </>
);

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

  const [isLiked, setIsLiked] = useState(post.is_liked);
  const [likesCount, setLikesCount] = useState(post.likes_count);
  const [isSaved, setIsSaved] = useState(post.is_saved);
  const [isMuted, setIsMuted] = useState(true);
  const [currentMediaIndex, setCurrentMediaIndex] = useState(0);
  const [isCaptionExpanded, setIsCaptionExpanded] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const { user } = useAppSelector((state) => state.auth);

  const currentMedia =
    post.media && post.media.length > 0 ? post.media[currentMediaIndex] : null;
  const isVideo = currentMedia?.type === 'video';

  useEffect(() => {
    if (!videoRef.current || !isVideo) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            videoRef.current?.play().catch(() => {});
          } else {
            videoRef.current?.pause();
          }
        });
      },
      { threshold: 0.6 }
    );

    observer.observe(videoRef.current);
    return () => observer.disconnect();
  }, [post.media, currentMediaIndex, isVideo]);

  const handleLike = async () => {
    try {
      if (isLiked) {
        setIsLiked(false);
        setLikesCount((p) => Math.max(0, p - 1));
        await unlikePost(post.id).unwrap();
      } else {
        setIsLiked(true);
        setLikesCount((p) => p + 1);
        await likePost(post.id).unwrap();
      }
    } catch {
      setIsLiked(!isLiked);
      setLikesCount(isLiked ? likesCount + 1 : likesCount - 1);
    }
  };

  const handleSave = async () => {
    try {
      if (isSaved) {
        setIsSaved(false);
        await unsavePost(post.id).unwrap();
        toast.info('Post removed from saved collection');
      } else {
        setIsSaved(true);
        await savePost(post.id).unwrap();
        toast.success('Post saved to bookmarks');
      }
    } catch {
      setIsSaved(!isSaved);
    }
  };

  const handleShare = async () => {
    const postUrl = `${window.location.origin}/feed#post-${post.id}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: post.title || 'Farmket Farmer Story',
          text: post.description || 'Check out this fresh farm update on Farmket',
          url: postUrl,
        });
        return;
      } catch {
        // Fall back to clipboard
      }
    }
    navigator.clipboard.writeText(postUrl);
    toast.success('Post link copied to clipboard!');
  };

  const handleMediaClick = () => {
    if (isVideo) {
      setIsMuted(!isMuted);
    }
  };

  const farmerName =
    post.farmer?.first_name || post.farmer?.username
      ? `${post.farmer?.first_name || ''} ${post.farmer?.last_name || ''}`.trim()
      : 'Local Producer';
  const farmerInitials = (farmerName || 'F').charAt(0).toUpperCase();

  const captionText = post.description || '';
  const isLongCaption = captionText.length > 140;
  const displayCaption =
    isLongCaption && !isCaptionExpanded ? `${captionText.slice(0, 140)}...` : captionText;

  const navigateToFarmerProfile = () => {
    if (post.farmer?.id) {
      navigate(`/farmers/${post.farmer.id}`);
    }
  };

  return (
    <motion.article
      initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: prefersReducedMotion ? 0 : 0.18 }}
      className={cn(
        'bg-surface rounded-[var(--radius-card)] border overflow-hidden transition-colors duration-[var(--motion-fast)] min-w-0',
        isActive ? 'border-primary ring-1 ring-primary' : 'border-outline-variant hover:border-outline'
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
              className="flex items-center gap-[var(--space-3)] text-left min-w-0 cursor-pointer group/author focus-ring rounded-[var(--radius-sm)]"
            >
              {/* Farmer Avatar */}
              <div className="h-[var(--size-avatar)] w-[var(--size-avatar)] rounded-full bg-primary-container text-on-primary-container border border-outline-variant flex items-center justify-center [font:var(--type-label)] font-semibold shrink-0 overflow-hidden">
                {post.farmer?.profile_picture ? (
                  <img
                    src={resolveMediaUrl(post.farmer.profile_picture)}
                    alt={farmerName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span>{farmerInitials}</span>
                )}
              </div>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-[var(--space-2)] min-w-0">
                  <h3 className="[font:var(--type-subtitle)] text-on-surface group-hover/author:text-primary transition-colors truncate m-0">
                    {farmerName}
                  </h3>
                  <Badge
                    variant="success"
                    size="sm"
                    icon={<Icon name="verified_user" className="h-3.5 w-3.5" />}
                  >
                    <span className="hidden min-[600px]:inline">Verified Producer</span>
                  </Badge>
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

                <p className="[font:var(--type-caption)] text-on-surface-variant flex items-center gap-[var(--space-1)] mt-0.5 m-0">
                  {post.location && (
                    <>
                      <Icon name="location_on" className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate max-w-[140px] min-[600px]:max-w-[200px]">
                        {post.location}
                      </span>
                      <span aria-hidden="true">•</span>
                    </>
                  )}
                  <span>{formatTimeAgo(post.created_at)}</span>
                </p>
              </div>
            </button>

            {/* Visit Storefront Quick Action */}
            {post.farmer?.id && (
              <Button
                type="button"
                variant="text"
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
              <h4 className="[font:var(--type-title)] text-on-surface m-0">
                {post.title}
              </h4>
            )}

            <div className="[font:var(--type-body)] text-on-surface-variant whitespace-pre-wrap break-words">
              {displayCaption}
              {isLongCaption && (
                <button
                  type="button"
                  onClick={() => setIsCaptionExpanded(!isCaptionExpanded)}
                  className="ml-1.5 [font:var(--type-label)] text-primary hover:underline cursor-pointer focus-ring rounded-[var(--radius-xs)]"
                >
                  {isCaptionExpanded ? 'Show less' : 'Read more'}
                </button>
              )}
            </div>

            {/* Hashtag chips */}
            {post.hashtags && post.hashtags.length > 0 && (
              <div className="flex flex-wrap gap-[var(--space-2)] pt-[var(--space-1)]">
                {post.hashtags.map((tag: string, i: number) => (
                  <span
                    key={i}
                    className="inline-flex items-center min-h-6 px-[var(--space-2)] rounded-[var(--radius-chip)] bg-secondary-container text-on-secondary-container [font:var(--type-caption)] font-medium select-none"
                  >
                    #{tag.replace(/^#/, '')}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Media Showcase Area */}
          {currentMedia && (
            <div
              className="relative w-full bg-surface-container overflow-hidden group select-none aspect-[4/3] min-[600px]:aspect-[16/10]"
              onClick={handleMediaClick}
            >
              {isVideo ? (
                <>
                  <video
                    key={currentMedia.id}
                    ref={videoRef}
                    src={resolveMediaUrl(currentMedia.file)}
                    autoPlay
                    loop
                    muted={isMuted}
                    playsInline
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute bottom-[var(--space-4)] right-[var(--space-4)] z-20">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsMuted(!isMuted);
                      }}
                      className="relative h-9 w-9 rounded-full bg-surface/90 text-on-surface border border-outline-variant shadow-e2 grid place-items-center state focus-ring touch-target cursor-pointer"
                      title={isMuted ? 'Unmute audio' : 'Mute audio'}
                      aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
                    >
                      <Icon name={isMuted ? 'volume_off' : 'volume_up'} size="sm" />
                    </button>
                  </div>
                </>
              ) : (
                <img
                  key={currentMedia.id}
                  src={resolveMediaUrl(currentMedia.file)}
                  alt={post.title || 'Produce update'}
                  loading="lazy"
                  className="w-full h-full object-cover"
                />
              )}

              {/* Multi-Media Navigation Arrows */}
              {post.media.length > 1 && (
                <>
                  <AnimatePresence>
                    {currentMediaIndex > 0 && (
                      <div className="absolute left-[var(--space-3)] top-1/2 -translate-y-1/2 z-20">
                        <motion.button
                          initial={prefersReducedMotion ? false : { opacity: 0, x: -8 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={prefersReducedMotion ? undefined : { opacity: 0, x: -8 }}
                          transition={{ duration: prefersReducedMotion ? 0 : 0.15 }}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setCurrentMediaIndex((p) => p - 1);
                          }}
                          className="relative h-9 w-9 rounded-full bg-surface/90 text-on-surface border border-outline-variant shadow-e2 grid place-items-center state focus-ring touch-target cursor-pointer"
                          aria-label="Previous image"
                        >
                          <Icon name="chevron_left" size="sm" />
                        </motion.button>
                      </div>
                    )}
                  </AnimatePresence>

                  <AnimatePresence>
                    {currentMediaIndex < post.media.length - 1 && (
                      <div className="absolute right-[var(--space-3)] top-1/2 -translate-y-1/2 z-20">
                        <motion.button
                          initial={prefersReducedMotion ? false : { opacity: 0, x: 8 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={prefersReducedMotion ? undefined : { opacity: 0, x: 8 }}
                          transition={{ duration: prefersReducedMotion ? 0 : 0.15 }}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setCurrentMediaIndex((p) => p + 1);
                          }}
                          className="relative h-9 w-9 rounded-full bg-surface/90 text-on-surface border border-outline-variant shadow-e2 grid place-items-center state focus-ring touch-target cursor-pointer"
                          aria-label="Next image"
                        >
                          <Icon name="chevron_right" size="sm" />
                        </motion.button>
                      </div>
                    )}
                  </AnimatePresence>

                  {/* Pagination Dots */}
                  <div className="absolute bottom-[var(--space-4)] left-0 right-0 flex justify-center gap-1.5 z-10 pointer-events-none">
                    {post.media.map((_, idx: number) => (
                      <div
                        key={idx}
                        className={cn(
                          'h-1.5 rounded-full transition-all duration-[var(--motion-base)]',
                          idx === currentMediaIndex
                            ? 'bg-primary w-5 ring-1 ring-surface'
                            : 'bg-surface/80 w-1.5 border border-outline-variant'
                        )}
                      />
                    ))}
                  </div>

                  {/* Counter Badge */}
                  <div className="absolute top-[var(--space-4)] right-[var(--space-4)] bg-surface/90 text-on-surface border border-outline-variant shadow-e1 [font:var(--type-caption)] font-medium px-[var(--space-2)] py-0.5 rounded-[var(--radius-chip)] z-20 pointer-events-none tabular-nums">
                    {currentMediaIndex + 1} / {post.media.length}
                  </div>
                </>
              )}
            </div>
          )}

          {/* Commerce Section: Pinned Harvest Product */}
          {post.product && (
            <div className="m-[var(--space-4)] min-[600px]:m-[var(--space-5)] bg-surface-container border border-outline-variant p-[var(--space-4)] rounded-[var(--radius-panel)]">
              <div className="flex flex-col min-[600px]:flex-row min-[600px]:items-center justify-between gap-[var(--space-3)]">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-[var(--space-2)]">
                    <p className="[font:var(--type-subtitle)] text-on-surface truncate m-0">
                      {post.product.name}
                    </p>
                    {post.product.is_prebookable && (
                      <Badge variant="submitted" size="sm" autoIcon={false}>
                        Pre-book
                      </Badge>
                    )}
                  </div>

                  <p className="[font:var(--type-title)] text-primary mt-0.5 mb-0 tabular-nums">
                    ₹{post.product.price}
                    <span className="[font:var(--type-caption)] text-on-surface-variant ml-1">
                      / {post.product.unit || 'kg'}
                    </span>
                  </p>

                  <p className="[font:var(--type-caption)] text-on-surface-variant mt-0.5 m-0">
                    {post.product.market_state === 'READY_FOR_PREBOOKING'
                      ? 'Harvest pre-booking currently open'
                      : `${post.product.stock_quantity ?? 0} in stock ready for dispatch`}
                  </p>
                </div>

                {user?.user_type === 'buyer' && (
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => onBuyNowClick(post.product!)}
                    leftIcon={
                      <Icon
                        name={post.product.is_prebookable ? 'calendar_month' : 'shopping_bag'}
                        size="sm"
                      />
                    }
                    className="w-full min-[600px]:w-auto shrink-0"
                  >
                    {post.product.is_prebookable ? 'Pre-Book Harvest' : 'Buy Fresh'}
                  </Button>
                )}
              </div>

              {/* Crop Stage & Harvest Countdown Progress */}
              {post.product.crop_stage && (
                <div className="bg-surface p-[var(--space-3)] rounded-[var(--radius-input)] border border-outline-variant mt-[var(--space-3)] space-y-[var(--space-2)]">
                  <div className="flex flex-wrap justify-between items-center gap-[var(--space-2)]">
                    <span className="[font:var(--type-caption)] font-medium text-primary flex items-center gap-1.5 uppercase tracking-wider">
                      <Icon name="eco" className="w-3.5 h-3.5 shrink-0" />
                      <span>{post.product.crop_stage.replace(/_/g, ' ')}</span>
                    </span>
                    <span className="[font:var(--type-caption)] text-on-surface-variant flex items-center gap-1 tabular-nums">
                      <Icon name="calendar_month" className="w-3.5 h-3.5 shrink-0" />
                      <span>{post.product.harvest_countdown ?? 0} days to harvest</span>
                    </span>
                  </div>

                  <div
                    className="w-full bg-surface-variant rounded-full h-1.5 overflow-hidden"
                    role="progressbar"
                    aria-valuenow={Math.round(Math.min(100, post.product.progress_percentage || 0))}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label="Crop growth progress"
                  >
                    <div
                      className="bg-primary h-full rounded-full transition-all duration-[var(--motion-slow)] ease-[var(--ease-standard)]"
                      style={{ width: `${Math.min(100, post.product.progress_percentage || 0)}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Mobile Action Bar (Horizontal at the bottom) */}
          <div className="min-[600px]:hidden flex items-center justify-between px-[var(--space-2)] py-[var(--space-2)] border-t border-outline-variant bg-surface">
            <ActionButtons
              isDesktop={false}
              isLiked={isLiked}
              likesCount={likesCount}
              handleLike={handleLike}
              onCommentClick={onCommentClick}
              post={post}
              handleSave={handleSave}
              isSaved={isSaved}
              handleShare={handleShare}
            />
          </div>
        </div>

        {/* Desktop Vertical Action Column (on the right) */}
        <div className="hidden min-[600px]:flex flex-col items-center justify-center p-[var(--space-3)] border-l border-outline-variant w-20 bg-surface-container gap-[var(--space-4)] shrink-0">
          <ActionButtons
            isDesktop={true}
            isLiked={isLiked}
            likesCount={likesCount}
            handleLike={handleLike}
            onCommentClick={onCommentClick}
            post={post}
            handleSave={handleSave}
            isSaved={isSaved}
            handleShare={handleShare}
          />
        </div>
      </div>
    </motion.article>
  );
};
