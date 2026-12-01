import React, { useState, useEffect, useMemo } from 'react';
import { useGetFeedQuery } from '../api/socialApi';
import { FeedCard } from './FeedCard';
import { PostComposer } from './PostComposer';
import { CommentPanel } from './CommentPanel';
import { useAppSelector } from '@/app/hooks';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { EmptyState, FeedCardSkeleton, Button, Icon, type IconName } from '@/components/ui';
import { cn } from '@/lib/utils/cn';
import type { Post, Product } from '@/types';

type FeedFilter = 'all' | 'prebooking' | 'harvest' | 'organic' | 'pinned';

export const SocialFeed: React.FC = () => {
  const [cursor, setCursor] = useState<string | void>(undefined);
  const [posts, setPosts] = useState<Post[]>([]);
  const [activeFilter, setActiveFilter] = useState<FeedFilter>('all');
  const { data, isFetching } = useGetFeedQuery(cursor);
  const { user } = useAppSelector((state) => state.auth);
  const prefersReducedMotion = useReducedMotion();
  const navigate = useNavigate();

  const [showComposer, setShowComposer] = useState(false);
  const [activeCommentPostId, setActiveCommentPostId] = useState<number | null>(null);

  useEffect(() => {
    if (data && data.results) {
      if (cursor) {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setPosts((prev) => {
          const newPosts = data.results.filter(
            (newPost: Post) => !prev.some((p: Post) => p.id === newPost.id)
          );
          return [...prev, ...newPosts];
        });
      } else {
        setPosts(data.results);
      }
    }
  }, [data, cursor]);

  const handleScroll = () => {
    if (
      window.innerHeight + document.documentElement.scrollTop <
        document.documentElement.offsetHeight - 200 ||
      isFetching
    ) {
      return;
    }
    if (data?.next) {
      try {
        const url = new URL(data.next);
        const nextCursor = url.searchParams.get('cursor');
        if (nextCursor) setCursor(nextCursor);
      } catch {
        // ignore invalid URL
      }
    }
  };

  useEffect(() => {
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, isFetching]);

  const handleBuyNowClick = (product: Product) => {
    if (product.slug) {
      navigate(`/marketplace/${product.slug}`);
    }
  };

  // Client-side filtering by category / hashtag / pinned status
  const filteredPosts = useMemo(() => {
    return posts.filter((post) => {
      if (activeFilter === 'pinned') return post.is_pinned;
      if (activeFilter === 'prebooking') return post.product?.is_prebookable;
      if (activeFilter === 'harvest') {
        return (
          Boolean(post.product?.crop_stage) ||
          post.hashtags?.some((t) => t.toLowerCase().includes('harvest')) ||
          post.title?.toLowerCase().includes('harvest')
        );
      }
      if (activeFilter === 'organic') {
        return (
          post.hashtags?.some((t) => t.toLowerCase().includes('organic')) ||
          post.description?.toLowerCase().includes('organic')
        );
      }
      return true;
    });
  }, [posts, activeFilter]);

  const filterTabs: { key: FeedFilter; label: string; icon: IconName }[] = [
    { key: 'all', label: 'All Stories', icon: 'auto_awesome' },
    { key: 'prebooking', label: 'Pre-Bookings', icon: 'sell' },
    { key: 'harvest', label: 'Harvest Ready', icon: 'eco' },
    { key: 'pinned', label: 'Announcements', icon: 'push_pin' },
  ];

  return (
    <div className="max-w-[var(--size-feed-max)] mx-auto min-w-0 relative">
      {/* Category Filter Chips */}
      <div className="flex items-center gap-[var(--space-2)] overflow-x-auto py-[var(--space-2)] mb-[var(--space-4)] custom-scrollbar select-none">
        {filterTabs.map((tab) => {
          const isActive = activeFilter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveFilter(tab.key)}
              aria-pressed={isActive}
              className={cn(
                'relative inline-flex items-center gap-[var(--space-2)] h-[var(--size-chip-h)] px-[var(--space-3)] rounded-[var(--radius-chip)] [font:var(--type-label)] whitespace-nowrap shrink-0 border transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)] state focus-ring touch-target cursor-pointer',
                isActive
                  ? 'bg-secondary-container text-on-secondary-container border-transparent'
                  : 'border-outline bg-surface text-on-surface-variant hover:text-on-surface'
              )}
            >
              <Icon name={tab.icon} filled={isActive} size="sm" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Floating Action Button for Verified Farmers */}
      {user?.user_type === 'farmer' && (
        <>
          <AnimatePresence>
            {!showComposer && (
              <div className="fixed bottom-[var(--space-6)] right-[var(--space-6)] min-[840px]:bottom-[var(--space-8)] min-[840px]:right-[var(--space-8)] z-40">
                <motion.button
                  type="button"
                  initial={prefersReducedMotion ? false : { scale: 0, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={prefersReducedMotion ? undefined : { scale: 0, opacity: 0 }}
                  whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
                  transition={{ duration: prefersReducedMotion ? 0 : 0.18 }}
                  onClick={() => {
                    setActiveCommentPostId(null);
                    setShowComposer(true);
                  }}
                  className="relative h-[var(--size-fab)] w-[var(--size-fab)] rounded-[var(--radius-fab)] bg-primary-container text-on-primary-container shadow-e3 flex items-center justify-center state focus-ring touch-target cursor-pointer group"
                  title="Create a new farm update"
                  aria-label="Create a new farm update"
                >
                  <Icon
                    name="add"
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

          {/* Post Composer Modal */}
          <AnimatePresence>
            {showComposer && (
              <motion.div
                initial={prefersReducedMotion ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={prefersReducedMotion ? undefined : { opacity: 0 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.18 }}
                className="fixed inset-0 bg-scrim z-50 flex items-end min-[600px]:items-center justify-center p-0 min-[600px]:p-[var(--space-6)]"
                onClick={(e) => {
                  if (e.target === e.currentTarget) setShowComposer(false);
                }}
              >
                <PostComposer
                  onClose={() => setShowComposer(false)}
                  onSuccess={() => {
                    setShowComposer(false);
                    setCursor(undefined); // Reset feed to top
                  }}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </>
      )}

      {/* Feed Cards Column */}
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
      </div>

      {/* Realistic Skeletons while Initial Fetch */}
      {isFetching && posts.length === 0 && (
        <div className="space-y-[var(--space-6)]">
          {[1, 2].map((i) => (
            <FeedCardSkeleton key={i} />
          ))}
        </div>
      )}

      {/* Empty State */}
      {!isFetching && filteredPosts.length === 0 && (
        <div className="py-[var(--space-8)]">
          <EmptyState
            icon={<Icon name="newspaper" className="w-12 h-12" />}
            iconVariant="brand"
            title={
              activeFilter === 'all'
                ? 'No farm stories yet'
                : `No stories found for ${activeFilter}`
            }
            description={
              user?.user_type === 'farmer'
                ? 'Be the first producer to share crop growth updates, harvest schedules, and farming milestones with buyers.'
                : 'Producers haven’t posted any updates under this filter yet. Check back soon for fresh harvest announcements.'
            }
            action={
              user?.user_type === 'farmer' ? (
                <Button
                  variant="primary"
                  onClick={() => setShowComposer(true)}
                  leftIcon={<Icon name="add" size="sm" />}
                >
                  Share First Update
                </Button>
              ) : (
                <Button variant="outline" onClick={() => setActiveFilter('all')}>
                  View All Updates
                </Button>
              )
            }
          />
        </div>
      )}

      {/* Infinite Scroll Fetching Indicator */}
      {isFetching && posts.length > 0 && (
        <div className="flex items-center justify-center gap-[var(--space-2)] py-[var(--space-8)] [font:var(--type-caption)] font-medium text-on-surface-variant">
          <Icon
            name="progress_activity"
            size="sm"
            className="animate-spin motion-reduce:animate-none text-primary"
          />
          <span>Loading more farm stories...</span>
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
