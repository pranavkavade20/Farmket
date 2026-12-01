import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useGetMyPostsQuery, useDeletePostMutation } from '../api/socialApi';
import { PostComposer } from '../components/PostComposer';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { Button, IconButton, Badge, EmptyState, PageHeader, ConfirmDialog, Skeleton, Icon } from '@/components/ui';
import { cn } from '@/lib/utils/cn';
import { useSEO } from '@/hooks';
import { toast } from 'sonner';
import type { Post } from '@/types';
import { MEDIA_BASE_URL } from '@/config/env';

type FilterType = 'ALL' | 'PHOTO' | 'VIDEO' | 'COMMERCE';
type ViewMode = 'grid' | 'feed';

const resolveMediaUrl = (url?: string) => {
  if (!url) return '';
  if (url.startsWith('http')) return url;
  return `${MEDIA_BASE_URL}${url}`;
};

const formatDate = (isoString: string) => {
  try {
    return new Date(isoString).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return isoString;
  }
};

export default function MyPosts() {
  useSEO({
    title: 'My Published Updates | Farmket Community',
    description: 'Manage your farm updates, customer interactions, and community engagement.',
  });

  const prefersReducedMotion = useReducedMotion();
  const { data, isLoading } = useGetMyPostsQuery();
  const [deletePost, { isLoading: isDeleting }] = useDeletePostMutation();

  const posts: Post[] = useMemo(() => {
    return (data?.results || (Array.isArray(data) ? data : [])) as Post[];
  }, [data]);

  const [editingPost, setEditingPost] = useState<Post | null>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<FilterType>('ALL');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');

  // Delete modal state
  const [postToDelete, setPostToDelete] = useState<Post | null>(null);

  // Compute stats across all user posts
  const stats = useMemo(() => {
    const totalLikes = posts.reduce((sum, p) => sum + (p.likes_count || 0), 0);
    const totalComments = posts.reduce((sum, p) => sum + (p.comments_count || 0), 0);
    const linkedProducts = posts.filter((p) => Boolean(p.product)).length;

    return {
      totalPosts: posts.length,
      totalLikes,
      totalComments,
      linkedProducts,
    };
  }, [posts]);

  // Filtered posts based on search & media filter
  const filteredPosts = useMemo(() => {
    return posts.filter((post) => {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        post.title?.toLowerCase().includes(q) ||
        post.description?.toLowerCase().includes(q) ||
        post.hashtags?.some((tag) => tag.toLowerCase().includes(q));

      let matchesType = true;
      if (activeFilter === 'PHOTO') {
        matchesType = Boolean(post.media?.some((m) => m.type === 'image'));
      } else if (activeFilter === 'VIDEO') {
        matchesType = Boolean(post.media?.some((m) => m.type === 'video'));
      } else if (activeFilter === 'COMMERCE') {
        matchesType = Boolean(post.product);
      }

      return matchesSearch && matchesType;
    });
  }, [posts, searchQuery, activeFilter]);

  const confirmDelete = async () => {
    if (!postToDelete) return;

    try {
      await deletePost(postToDelete.id).unwrap();
      toast.success('Post removed from community feed');
      setPostToDelete(null);
    } catch {
      toast.error('Failed to delete post. Please try again.');
    }
  };

  return (
    <div className="mx-auto max-w-7xl w-full pb-20 space-y-6 min-[600px]:space-y-8">
      {/* Standardized PageHeader */}
      <PageHeader
        title="Community Stories & Updates"
        description="Publish crop lifecycle milestones, harvest dates, and transparent agricultural updates to local buyers."
        badge={
          <Badge variant="brand" className="gap-1.5">
            <Icon name="auto_awesome" size="sm" />
            <span>Farmer Storyboard</span>
          </Badge>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2.5 w-full min-[600px]:w-auto">
            <Link
              to="/feed"
              className="relative inline-flex items-center justify-center flex-1 min-[600px]:flex-none min-h-[var(--size-control-h)] min-w-[64px] px-[var(--space-4)] gap-[var(--space-2)] rounded-[var(--radius-button)] bg-transparent text-primary shadow-[inset_0_0_0_1px_var(--color-outline)] [font:var(--type-label)] state focus-ring touch-target whitespace-nowrap transition-colors"
            >
              <Icon name="north_east" size="sm" />
              <span>Public Feed</span>
            </Link>
            <Button
              variant="filled"
              size="sm"
              onClick={() => setIsCreateOpen(true)}
              leftIcon={<Icon name="add" size="sm" />}
              className="flex-1 min-[600px]:flex-none"
            >
              New Story
            </Button>
          </div>
        }
      />

      {/* KPI Performance Metrics Grid */}
      <div className="grid grid-cols-2 min-[840px]:grid-cols-4 gap-3 min-[600px]:gap-4">
        {/* Total Posts */}
        <div className="rounded-[var(--radius-card)] bg-surface border border-outline-variant p-4 min-[600px]:p-5">
          <div className="flex items-start justify-between gap-2 mb-3">
            <span className="[font:var(--type-caption)] font-medium text-on-surface-variant uppercase tracking-wider">
              Total Stories
            </span>
            <div className="h-10 w-10 rounded-[var(--radius-chip)] bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
              <Icon name="eco" size="sm" />
            </div>
          </div>
          <div className="[font:var(--type-title)] min-[840px]:[font:var(--type-headline)] font-medium text-on-surface tabular-nums">
            {isLoading ? <Skeleton className="h-8 w-16" /> : stats.totalPosts}
          </div>
        </div>

        {/* Total Likes */}
        <div className="rounded-[var(--radius-card)] bg-surface border border-outline-variant p-4 min-[600px]:p-5">
          <div className="flex items-start justify-between gap-2 mb-3">
            <span className="[font:var(--type-caption)] font-medium text-on-surface-variant uppercase tracking-wider">
              Community Likes
            </span>
            <div className="h-10 w-10 rounded-[var(--radius-chip)] bg-error-container text-error flex items-center justify-center shrink-0">
              <Icon name="favorite" filled size="sm" />
            </div>
          </div>
          <div className="[font:var(--type-title)] min-[840px]:[font:var(--type-headline)] font-medium text-on-surface tabular-nums">
            {isLoading ? <Skeleton className="h-8 w-16" /> : stats.totalLikes}
          </div>
        </div>

        {/* Total Comments */}
        <div className="rounded-[var(--radius-card)] bg-surface border border-outline-variant p-4 min-[600px]:p-5">
          <div className="flex items-start justify-between gap-2 mb-3">
            <span className="[font:var(--type-caption)] font-medium text-on-surface-variant uppercase tracking-wider">
              Discussions
            </span>
            <div className="h-10 w-10 rounded-[var(--radius-chip)] bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
              <Icon name="comment" size="sm" />
            </div>
          </div>
          <div className="[font:var(--type-title)] min-[840px]:[font:var(--type-headline)] font-medium text-on-surface tabular-nums">
            {isLoading ? <Skeleton className="h-8 w-16" /> : stats.totalComments}
          </div>
        </div>

        {/* Linked Produce */}
        <div className="rounded-[var(--radius-card)] bg-surface border border-outline-variant p-4 min-[600px]:p-5">
          <div className="flex items-start justify-between gap-2 mb-3">
            <span className="[font:var(--type-caption)] font-medium text-on-surface-variant uppercase tracking-wider">
              Tagged Harvests
            </span>
            <div className="h-10 w-10 rounded-[var(--radius-chip)] bg-warning-container text-warning flex items-center justify-center shrink-0">
              <Icon name="shopping_bag" size="sm" />
            </div>
          </div>
          <div className="[font:var(--type-title)] min-[840px]:[font:var(--type-headline)] font-medium text-on-surface tabular-nums">
            {isLoading ? <Skeleton className="h-8 w-16" /> : stats.linkedProducts}
          </div>
        </div>
      </div>

      {/* Control Bar: Search Input, Category Filter Chips, View Switcher */}
      <div className="flex flex-col min-[840px]:flex-row items-stretch min-[840px]:items-center justify-between gap-3">
        <div className="flex flex-col min-[600px]:flex-row items-stretch min-[600px]:items-center gap-3 flex-1 min-w-0">
          {/* Search Box */}
          <div className="relative flex-1 min-[600px]:max-w-md w-full flex items-center h-[var(--size-search-h)] rounded-[var(--radius-search)] bg-surface-container border border-outline-variant focus-within:border-primary px-3.5 gap-2 transition-colors">
            <Icon name="search" size="sm" className="text-on-surface-variant shrink-0 pointer-events-none" />
            <input
              type="text"
              placeholder="Search by title, description, #hashtag..."
              aria-label="Search stories by title, description, or hashtag"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full min-w-0 bg-transparent [font:var(--type-body)] text-on-surface placeholder:text-on-surface-variant focus:outline-none"
            />
            {searchQuery && (
              <IconButton
                icon="close"
                label="Clear search"
                onClick={() => setSearchQuery('')}
              />
            )}
          </div>

          {/* Quick Filter Chips */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 min-[600px]:pb-0 custom-scrollbar">
            {(
              [
                { key: 'ALL', label: 'All Stories' },
                { key: 'PHOTO', label: 'Photos' },
                { key: 'VIDEO', label: 'Videos' },
                { key: 'COMMERCE', label: 'Harvests' },
              ] as { key: FilterType; label: string }[]
            ).map((filter) => {
              const isSelected = activeFilter === filter.key;
              return (
                <button
                  key={filter.key}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setActiveFilter(filter.key)}
                  className={cn(
                    'state focus-ring touch-target inline-flex items-center min-h-[var(--size-chip-h)] px-3.5 rounded-[var(--radius-chip)] [font:var(--type-label)] border transition-colors cursor-pointer whitespace-nowrap shrink-0',
                    isSelected
                      ? 'bg-secondary-container text-on-secondary-container border-transparent'
                      : 'bg-surface-container text-on-surface-variant border-outline-variant hover:text-on-surface'
                  )}
                >
                  {filter.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* View Switcher: Grid vs Feed/List */}
        <div
          role="tablist"
          aria-label="Story display mode"
          className="inline-flex items-center gap-1 bg-surface-container border border-outline-variant p-0.5 rounded-[var(--radius-chip)] self-end min-[840px]:self-auto shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'grid'}
            onClick={() => setViewMode('grid')}
            className={cn(
              'state focus-ring touch-target h-[var(--size-chip-h)] w-10 inline-flex items-center justify-center rounded-[var(--radius-sm)] transition-colors cursor-pointer',
              viewMode === 'grid'
                ? 'bg-secondary-container text-on-secondary-container'
                : 'text-on-surface-variant hover:text-on-surface'
            )}
            title="Grid View"
            aria-label="Grid View"
          >
            <Icon name="grid_view" size="sm" />
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'feed'}
            onClick={() => setViewMode('feed')}
            className={cn(
              'state focus-ring touch-target h-[var(--size-chip-h)] w-10 inline-flex items-center justify-center rounded-[var(--radius-sm)] transition-colors cursor-pointer',
              viewMode === 'feed'
                ? 'bg-secondary-container text-on-secondary-container'
                : 'text-on-surface-variant hover:text-on-surface'
            )}
            title="List View"
            aria-label="List View"
          >
            <Icon name="view_list" size="sm" />
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      {isLoading ? (
        <div className="grid grid-cols-1 min-[420px]:grid-cols-2 min-[600px]:grid-cols-3 min-[840px]:grid-cols-4 gap-4">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <div
              key={i}
              className="rounded-[var(--radius-card)] bg-surface border border-outline-variant overflow-hidden flex flex-col"
            >
              <div className="aspect-[4/3] bg-surface-container skeleton-pulse" />
              <div className="p-3.5 space-y-2">
                <Skeleton className="h-4 w-3/4 rounded-[var(--radius-xs)]" />
                <Skeleton className="h-3 w-1/2 rounded-[var(--radius-xs)]" />
              </div>
            </div>
          ))}
        </div>
      ) : posts.length === 0 ? (
        <EmptyState
          title="No farm updates published yet"
          description="Share your first crop lifecycle milestone, harvest schedule, or farming announcement to connect with local buyers."
          action={
            <Button
              variant="filled"
              onClick={() => setIsCreateOpen(true)}
              leftIcon={<Icon name="add" size="sm" />}
            >
              Publish First Story
            </Button>
          }
        />
      ) : filteredPosts.length === 0 ? (
        <EmptyState
          title="No matching posts found"
          description={`No updates match "${searchQuery}". Try searching with different keywords or reset your filter.`}
          action={
            <Button
              variant="outline"
              onClick={() => {
                setSearchQuery('');
                setActiveFilter('ALL');
              }}
            >
              Clear Filters
            </Button>
          }
        />
      ) : viewMode === 'grid' ? (
        /* Grid Layout */
        <div className="grid grid-cols-1 min-[420px]:grid-cols-2 min-[600px]:grid-cols-3 min-[840px]:grid-cols-4 gap-4 min-[600px]:gap-5">
          {filteredPosts.map((post) => {
            const firstMedia = post.media && post.media.length > 0 ? post.media[0] : null;
            const hasMultipleMedia = (post.media?.length || 0) > 1;
            const isVideo = firstMedia?.type === 'video';

            return (
              <motion.div
                key={post.id}
                layout={!prefersReducedMotion}
                initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.18 }}
                onClick={() => setEditingPost(post)}
                className="group relative rounded-[var(--radius-card)] bg-surface border border-outline-variant hover:border-primary/50 overflow-hidden transition-colors cursor-pointer flex flex-col select-none"
              >
                {/* Media or Text Preview Slot */}
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-surface-container">
                  {firstMedia ? (
                    isVideo ? (
                      <video
                        src={resolveMediaUrl(firstMedia.file)}
                        className="w-full h-full object-cover transition-transform duration-[var(--motion-slow)] group-hover:scale-105"
                      />
                    ) : (
                      <img
                        src={resolveMediaUrl(firstMedia.file)}
                        alt={post.title || 'Farm update'}
                        loading="lazy"
                        className="w-full h-full object-cover transition-transform duration-[var(--motion-slow)] group-hover:scale-105"
                      />
                    )
                  ) : (
                    <div className="w-full h-full flex flex-col justify-between p-4 bg-primary-container/25">
                      <div className="flex items-center gap-1.5 text-primary">
                        <Icon name="description" size="sm" />
                        <span className="[font:var(--type-caption)] font-medium uppercase tracking-wider">
                          Story
                        </span>
                      </div>
                      <p className="[font:var(--type-body)] text-on-surface line-clamp-3 leading-relaxed">
                        {post.description}
                      </p>
                      <span className="[font:var(--type-caption)] text-on-surface-variant tabular-nums">
                        {formatDate(post.created_at)}
                      </span>
                    </div>
                  )}

                  {/* Top-Left Badges */}
                  <div className="absolute top-2.5 left-2.5 right-20 flex flex-wrap items-center gap-1.5 pointer-events-none z-10">
                    {post.is_pinned && (
                      <span className="bg-primary text-on-primary px-2 py-0.5 rounded-[var(--radius-full)] [font:var(--type-caption)] font-medium inline-flex items-center gap-1">
                        <Icon name="push_pin" size="sm" /> Pinned
                      </span>
                    )}
                    {post.product && (
                      <span className="bg-surface text-on-surface border border-outline-variant px-2 py-0.5 rounded-[var(--radius-full)] [font:var(--type-caption)] font-medium inline-flex items-center gap-1 tabular-nums">
                        <Icon name="shopping_bag" size="sm" className="text-primary" /> ₹{post.product.price}
                      </span>
                    )}
                    {isVideo && (
                      <span className="bg-inverse-surface text-inverse-on-surface px-2 py-0.5 rounded-[var(--radius-full)] [font:var(--type-caption)] font-medium inline-flex items-center gap-1">
                        <Icon name="videocam" size="sm" />
                      </span>
                    )}
                    {hasMultipleMedia && (
                      <span className="bg-inverse-surface text-inverse-on-surface px-2 py-0.5 rounded-[var(--radius-full)] [font:var(--type-caption)] font-medium inline-flex items-center gap-1 tabular-nums">
                        <Icon name="layers" size="sm" /> {post.media.length}
                      </span>
                    )}
                  </div>

                  {/* Top-Right Quick Action Bar (always visible on touch/focus, hover-revealed on desktop) */}
                  <div className="absolute top-2.5 right-2.5 opacity-100 min-[840px]:opacity-0 min-[840px]:group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity z-20 flex items-center gap-1 pointer-events-auto">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingPost(post);
                      }}
                      className="state focus-ring h-8 w-8 rounded-[var(--radius-full)] bg-surface border border-outline-variant flex items-center justify-center text-on-surface hover:text-primary transition-colors cursor-pointer"
                      title="Edit Post"
                      aria-label="Edit Post"
                    >
                      <Icon name="edit" size="sm" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setPostToDelete(post);
                      }}
                      disabled={isDeleting}
                      className="state focus-ring h-8 w-8 rounded-[var(--radius-full)] bg-surface border border-outline-variant flex items-center justify-center text-error hover:bg-error hover:text-on-error transition-colors cursor-pointer"
                      title="Delete Post"
                      aria-label="Delete Post"
                    >
                      <Icon name="delete" size="sm" />
                    </button>
                  </div>
                </div>

                {/* Card Body */}
                <div className="p-3.5 bg-surface flex-1 flex flex-col justify-between gap-2 border-t border-outline-variant">
                  <div className="min-w-0">
                    <h3 className="[font:var(--type-label)] text-on-surface group-hover:text-primary transition-colors truncate">
                      {post.title || 'Farm Update'}
                    </h3>
                    {firstMedia && post.description && (
                      <p className="[font:var(--type-caption)] text-on-surface-variant line-clamp-1 mt-0.5">
                        {post.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 [font:var(--type-caption)] text-on-surface-variant pt-1">
                    <div className="flex items-center gap-3 tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Icon name="favorite" filled size="sm" className="text-error" /> {post.likes_count}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Icon name="comment" size="sm" /> {post.comments_count}
                      </span>
                    </div>
                    <span className="tabular-nums truncate">{formatDate(post.created_at)}</span>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      ) : (
        /* Feed / List Layout */
        <div className="space-y-4">
          {filteredPosts.map((post) => {
            const firstMedia = post.media && post.media.length > 0 ? post.media[0] : null;

            return (
              <motion.div
                key={post.id}
                layout={!prefersReducedMotion}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.2 }}
                className="rounded-[var(--radius-card)] bg-surface border border-outline-variant hover:border-primary/40 p-4 min-[600px]:p-5 transition-colors flex flex-col min-[600px]:flex-row gap-4 min-[600px]:gap-5 items-start"
              >
                {/* Thumbnail */}
                <div
                  onClick={() => setEditingPost(post)}
                  className="relative w-full min-[600px]:w-44 aspect-video min-[600px]:aspect-square rounded-[var(--radius-media)] bg-surface-container border border-outline-variant overflow-hidden shrink-0 cursor-pointer group"
                >
                  {firstMedia ? (
                    firstMedia.type === 'video' ? (
                      <video
                        src={resolveMediaUrl(firstMedia.file)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <img
                        src={resolveMediaUrl(firstMedia.file)}
                        alt={post.title || 'Post thumbnail'}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-[var(--motion-slow)]"
                      />
                    )
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-primary-container/35 text-primary">
                      <Icon name="eco" size="md" className="h-8 w-8 opacity-75" />
                    </div>
                  )}

                  {firstMedia?.type === 'video' && (
                    <div className="absolute inset-0 bg-scrim flex items-center justify-center">
                      <span className="w-10 h-10 rounded-[var(--radius-full)] bg-surface text-on-surface flex items-center justify-center border border-outline-variant">
                        <Icon name="videocam" size="sm" />
                      </span>
                    </div>
                  )}
                </div>

                {/* Details */}
                <div className="flex-1 min-w-0 flex flex-col justify-between h-full w-full">
                  <div>
                    <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                      {post.is_pinned && (
                        <Badge variant="brand" size="sm" className="gap-1">
                          <Icon name="push_pin" size="sm" />
                          <span>Pinned</span>
                        </Badge>
                      )}
                      <span className="[font:var(--type-caption)] font-medium text-on-surface-variant inline-flex items-center gap-1">
                        <Icon name="calendar_month" size="sm" />
                        {formatDate(post.created_at)}
                      </span>
                      {post.location && (
                        <span className="[font:var(--type-caption)] font-medium text-on-surface-variant inline-flex items-center gap-1">
                          • {post.location}
                        </span>
                      )}
                    </div>

                    <h3
                      onClick={() => setEditingPost(post)}
                      className="[font:var(--type-subtitle)] min-[600px]:[font:var(--type-title)] text-on-surface hover:text-primary transition-colors cursor-pointer"
                    >
                      {post.title || 'Farm Update'}
                    </h3>

                    <p className="[font:var(--type-body)] text-on-surface-variant mt-1 line-clamp-2 leading-relaxed">
                      {post.description}
                    </p>

                    {/* Hashtags */}
                    {post.hashtags && post.hashtags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-2.5">
                        {post.hashtags.map((tag, i) => (
                          <span
                            key={i}
                            className="[font:var(--type-caption)] font-medium text-primary bg-primary-container/40 px-2.5 py-0.5 rounded-[var(--radius-full)] border border-primary/20"
                          >
                            #{tag.replace(/^#/, '')}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Commerce Attachment & Actions Row */}
                  <div className="flex flex-col min-[600px]:flex-row min-[600px]:items-center justify-between gap-3 mt-4 pt-4 border-t border-outline-variant">
                    {post.product ? (
                      <div className="inline-flex items-center gap-2 [font:var(--type-caption)] font-medium text-on-surface bg-surface-container px-3 py-1.5 rounded-[var(--radius-chip)] border border-outline-variant self-start min-[600px]:self-auto">
                        <Icon name="shopping_bag" size="sm" className="text-primary shrink-0" />
                        <span>{post.product.name}</span>
                        <span className="text-primary font-medium tabular-nums">₹{post.product.price}</span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-4 [font:var(--type-caption)] font-medium text-on-surface-variant tabular-nums">
                        <span className="inline-flex items-center gap-1.5">
                          <Icon name="favorite" filled size="sm" className="text-error" /> {post.likes_count} likes
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <Icon name="comment" size="sm" className="text-primary" /> {post.comments_count} comments
                        </span>
                      </div>
                    )}

                    <div className="flex items-center gap-2 self-end min-[600px]:self-auto">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setEditingPost(post)}
                        leftIcon={<Icon name="edit" size="sm" />}
                      >
                        Edit
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setPostToDelete(post)}
                        className="text-error hover:bg-error-container/40"
                        leftIcon={<Icon name="delete" size="sm" />}
                      >
                        Delete
                      </Button>
                    </div>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Composer Modal (For both Create and Edit) */}
      <AnimatePresence>
        {(isCreateOpen || editingPost) && (
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={prefersReducedMotion ? { opacity: 1 } : { opacity: 0 }}
            transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.2 }}
            className="fixed inset-0 bg-scrim z-50 flex items-center justify-center p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setIsCreateOpen(false);
                setEditingPost(null);
              }
            }}
          >
            <PostComposer
              existingPost={editingPost || undefined}
              onClose={() => {
                setIsCreateOpen(false);
                setEditingPost(null);
              }}
              onSuccess={() => {
                setIsCreateOpen(false);
                setEditingPost(null);
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={Boolean(postToDelete)}
        onClose={() => setPostToDelete(null)}
        onConfirm={confirmDelete}
        title="Delete Farm Post"
        description="Are you sure you want to delete this update? This action cannot be undone and will permanently remove this story and its comments from the community feed."
        confirmLabel="Delete Post"
        cancelLabel="Keep Story"
        variant="danger"
        isLoading={isDeleting}
      />
    </div>
  );
}
