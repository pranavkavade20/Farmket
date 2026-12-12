import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useGetFeedQuery } from '../api/socialApi';
import { FeedCard } from './FeedCard';
import { PostComposer } from './PostComposer';
import { CommentPanel } from './CommentPanel';
import { useAppSelector } from '@/app/hooks';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import {
  AppIcon,
  EmptyState,
  ErrorState,
  FeedCardSkeleton,
  Button,
} from '@/components/ui';
import { cn } from '@/lib/utils/cn';
import { MOTION_DURATION } from '@/styles/motion';
import type { PaginatedResponse, Post, Product } from '@/types';
import {
  extractNextFeedCursor,
  FEED_FILTER_TABS,
  filterFeedPosts,
  mergeFeedPosts,
  type FeedFilter,
} from '../utils/feedHelpers';

export const SocialFeed: React.FC = () => {
  const [cursor, setCursor] = useState<string | undefined>(undefined);
  const [posts, setPosts] = useState<Post[]>([]);
  const [lastFeedData, setLastFeedData] = useState<PaginatedResponse<Post> | undefined>(
    undefined
  );
  const [activeFilter, setActiveFilter] = useState<FeedFilter>('all');
  const [followingOnly, setFollowingOnly] = useState(false);
  const { user } = useAppSelector((state) => state.auth);
  const { data, isFetching, isError, refetch } = useGetFeedQuery(
    followingOnly ? { cursor, following_only: true } : cursor
  );
  const prefersReducedMotion = useReducedMotion();
  const navigate = useNavigate();

  const [showComposer, setShowComposer] = useState(false);
  const [activeCommentPostId, setActiveCommentPostId] = useState<number | null>(null);
  const loadMoreRef = useRef<HTMLDivElement>(null);

  if (data && data !== lastFeedData) {
    setLastFeedData(data);
    if (Array.isArray(data.results)) {
      setPosts((prev) => mergeFeedPosts(prev, data.results, Boolean(cursor)));
    }
  }

  const nextCursor = useMemo(
    () => extractNextFeedCursor(data?.next),
    [data?.next]
  );

  // IntersectionObserver infinite pagination
  useEffect(() => {
    const sentinel = loadMoreRef.current;
    if (!sentinel || !nextCursor || isFetching || isError) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setCursor(nextCursor);
        }
      },
      { rootMargin: '240px 0px' }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [nextCursor, isFetching, isError]);

  const handleBuyNowClick = (product: Product) => {
    if (product.slug) {
      navigate(`/marketplace/${product.slug}`);
    }
  };

  const filteredPosts = useMemo(
    () => filterFeedPosts(posts, activeFilter),
    [posts, activeFilter]
  );

  const activeFilterMeta =
    FEED_FILTER_TABS.find((tab) => tab.key === activeFilter) || FEED_FILTER_TABS[0];

  return (
    <div className="max-w-[var(--size-feed-max)] mx-auto min-w-0 relative">
      {/* Category Filter Chips */}
      <div
        role="region"
        aria-label="Filter community feed"
        className="flex items-center gap-[var(--space-2)] overflow-x-auto py-[var(--space-2)] mb-[var(--space-4)] custom-scrollbar select-none"
      >
        {user?.user_type === 'buyer' && (
          <button
            type="button"
            onClick={() => {
              setCursor(undefined);
              setPosts([]);
              setFollowingOnly((prev) => !prev);
            }}
            aria-pressed={followingOnly}
            className={cn(
              'relative inline-flex items-center gap-[var(--space-2)] h-[var(--size-chip-h)] px-[var(--space-3)] rounded-[var(--radius-chip)] type-label whitespace-nowrap shrink-0 border transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)] state focus-ring touch-target cursor-pointer',
              followingOnly
                ? 'bg-primary text-on-primary border-primary'
                : 'border-outline bg-surface text-on-surface-variant hover:text-on-surface'
            )}
          >
            <AppIcon name="bookmark" filled={followingOnly} size="sm" />
            <span>Followed Farms</span>
          </button>
        )}
        {FEED_FILTER_TABS.map((tab) => {
          const isActive = activeFilter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveFilter(tab.key)}
              aria-pressed={isActive}
              className={cn(
                'relative inline-flex items-center gap-[var(--space-2)] h-[var(--size-chip-h)] px-[var(--space-3)] rounded-[var(--radius-chip)] type-label whitespace-nowrap shrink-0 border transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)] state focus-ring touch-target cursor-pointer',
                isActive
                  ? 'bg-secondary-container text-on-secondary-container border-transparent'
                  : 'border-outline bg-surface text-on-surface-variant hover:text-on-surface'
              )}
            >
              <AppIcon name={tab.icon} active={isActive} size="sm" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Floating Action Button for Farmers (cleared above BottomNav on <600px) */}
      {user?.user_type === 'farmer' && (
        <>
          <AnimatePresence>
            {!showComposer && (
              <div className="fixed bottom-[calc(var(--size-navbar-h)+var(--space-4)+env(safe-area-inset-bottom))] right-[var(--space-4)] min-[600px]:bottom-[var(--space-6)] min-[600px]:right-[var(--space-6)] min-[840px]:bottom-[var(--space-8)] min-[840px]:right-[var(--space-8)] z-30">
                <motion.button
                  type="button"
                  initial={prefersReducedMotion ? false : { scale: 0, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={prefersReducedMotion ? undefined : { scale: 0, opacity: 0 }}
                  whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
                  transition={{
                    duration: prefersReducedMotion ? 0 : MOTION_DURATION.fast,
                  }}
                  onClick={() => {
                    setActiveCommentPostId(null);
                    setShowComposer(true);
                  }}
                  className="relative h-[var(--size-fab)] w-[var(--size-fab)] rounded-[var(--radius-fab)] bg-primary-container text-on-primary-container shadow-e3 flex items-center justify-center state focus-ring touch-target cursor-pointer group"
                  title="Create a new farm update"
                  aria-label="Create a new farm update"
                >
                  <AppIcon
                    name="plus"
                    size="lg"
                    className={
                      prefersReducedMotion
                        ? undefined
                        : 'transition-transform duration-[var(--motion-fast)] group-hover:rotate-90'
                    }
                  />
                </motion.button>
              </div>
            )}
          </AnimatePresence>

          <PostComposer
            isOpen={showComposer}
            onClose={() => setShowComposer(false)}
            onSuccess={() => {
              setShowComposer(false);
              setCursor(undefined);
              refetch();
            }}
          />
        </>
      )}

      {/* Initial Fetch Skeletons */}
      {isFetching && posts.length === 0 ? (
        <div className="space-y-[var(--space-6)]" aria-busy="true" aria-label="Loading community feed">
          {[1, 2].map((i) => (
            <FeedCardSkeleton key={i} />
          ))}
        </div>
      ) : isError && posts.length === 0 ? (
        <div className="py-[var(--space-8)]">
          <ErrorState
            tone="error"
            title="Unable to Load Community Feed"
            description="Could not load farm stories right now. Check your connection and try again."
            retryLabel="Try Again"
            onRetry={() => refetch()}
          />
        </div>
      ) : filteredPosts.length === 0 ? (
        <div className="py-[var(--space-8)]">
          <EmptyState
            icon={<AppIcon name="feed" size="2xl" />}
            iconVariant="brand"
            title={
              activeFilter === 'all'
                ? 'No farm stories yet'
                : `No stories found under ${activeFilterMeta.emptyLabel}`
            }
            description={
              user?.user_type === 'farmer'
                ? 'Share crop growth updates, harvest schedules, and farming milestones directly with buyers.'
                : 'Producers have not posted any updates under this filter yet. Check back soon for harvest updates.'
            }
            action={
              user?.user_type === 'farmer' && activeFilter === 'all' ? (
                <Button
                  type="button"
                  variant="primary"
                  onClick={() => setShowComposer(true)}
                  leftIcon={<AppIcon name="plus" size="sm" />}
                >
                  Share First Update
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setActiveFilter('all')}
                >
                  View All Stories
                </Button>
              )
            }
          />
        </div>
      ) : (
        <div className="space-y-[var(--space-6)]">
          {filteredPosts.map((post) => (
            <FeedCard
              key={post.id}
              post={post}
              onCommentClick={(id) =>
                setActiveCommentPostId(activeCommentPostId === id ? null : id)
              }
              onBuyNowClick={handleBuyNowClick}
              isActive={activeCommentPostId === post.id}
            />
          ))}

          {/* Sentinel element for IntersectionObserver infinite pagination */}
          <div ref={loadMoreRef} className="h-2 w-full" aria-hidden="true" />
        </div>
      )}

      {/* Infinite Scroll Fetching / Inline Pagination Retry Indicator */}
      {isFetching && posts.length > 0 && (
        <div className="flex items-center justify-center gap-[var(--space-2)] py-[var(--space-8)] type-caption font-medium text-on-surface-variant">
          <AppIcon
            name="loader"
            size="sm"
            className="text-primary"
          />
          <span>Loading more farm stories...</span>
        </div>
      )}

      {isError && posts.length > 0 && (
        <div className="flex flex-col items-center justify-center gap-[var(--space-3)] py-[var(--space-6)]">
          <p className="type-caption text-error m-0">
            Could not load older updates.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            leftIcon={<AppIcon name="refresh" size="sm" />}
          >
            Retry Loading
          </Button>
        </div>
      )}

      {/* Comment Slide-Over Panel */}
      <CommentPanel
        postId={activeCommentPostId}
        isOpen={activeCommentPostId !== null}
        onClose={() => setActiveCommentPostId(null)}
        isInline={false}
      />
    </div>
  );
};
