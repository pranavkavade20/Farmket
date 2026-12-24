import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { toast } from 'sonner';
import {
  AppIcon,
  Badge,
  Button,
  Chip,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  IconButton,
  Input,
  PageHeader,
  Skeleton,
  WorkspacePage,
  WorkspaceState,
} from '@/components/ui';
import { useSEO } from '@/hooks';
import { useI18n } from '@/i18n/I18nContext';
import {
  cn,
  extractApiErrorMessage,
  formatCurrencyINR,
  formatDate,
  formatNumber,
  resolveMediaUrl,
} from '@/lib/utils';
import type { Post } from '@/types';
import { useDeletePostMutation, useGetMyPostsQuery } from '../api/socialApi';
import { PostComposer } from '../components/PostComposer';
import {
  computeStudioStats,
  filterStudioPosts,
  getStudioFilterTabs,
  type StudioFilterType,
} from '../utils/studioHelpers';

type ViewMode = 'grid' | 'feed';

const StoryMediaThumb: React.FC<{
  post: Post;
  className?: string;
}> = ({ post, className }) => {
  const { t, locale } = useI18n();
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const firstMedia = post.media && post.media.length > 0 ? post.media[0] : null;
  const resolvedUrl = firstMedia ? resolveMediaUrl(firstMedia.file) : null;
  const isVideo = firstMedia?.type === 'video';
  const showMedia = Boolean(resolvedUrl && failedSrc !== resolvedUrl);

  if (!showMedia || !resolvedUrl) {
    return (
      <div className={cn('w-full h-full flex flex-col justify-between p-4 bg-primary-container/25', className)}>
        <div className="flex items-center gap-1.5 text-primary">
          <AppIcon name="file-text" size="sm" />
          <span className="type-overline">{t('posts.storyLabel')}</span>
        </div>
        <p className="type-body text-on-surface line-clamp-3 leading-relaxed">
          {post.description}
        </p>
        <span className="type-caption text-on-surface-variant tabular-nums">
          {formatDate(post.created_at, undefined, locale)}
        </span>
      </div>
    );
  }

  if (isVideo) {
    return (
      <video
        src={resolvedUrl}
        className={cn('w-full h-full object-cover', className)}
      />
    );
  }

  return (
    <img
      src={resolvedUrl}
      alt={post.title || t('posts.farmUpdateFallback')}
      loading="lazy"
      onError={() => setFailedSrc(resolvedUrl)}
      className={cn(
        'w-full h-full object-cover transition-transform duration-[var(--motion-slow)] group-hover:scale-105',
        className
      )}
    />
  );
};

export default function MyPosts() {
  const { t, locale } = useI18n();
  useSEO({
    title: t('posts.seoTitle'),
    description: t('posts.seoDesc'),
  });

  const prefersReducedMotion = useReducedMotion();
  const { data, isLoading, isError, refetch } = useGetMyPostsQuery();
  const [deletePost, { isLoading: isDeleting }] = useDeletePostMutation();

  const posts: Post[] = useMemo(() => {
    return (data?.results || (Array.isArray(data) ? data : [])) as Post[];
  }, [data]);

  const [editingPost, setEditingPost] = useState<Post | null>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<StudioFilterType>('ALL');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [postToDelete, setPostToDelete] = useState<Post | null>(null);

  const stats = useMemo(() => computeStudioStats(posts), [posts]);

  const filteredPosts = useMemo(
    () => filterStudioPosts(posts, searchQuery, activeFilter),
    [posts, searchQuery, activeFilter]
  );

  const filterTabs = useMemo(() => getStudioFilterTabs(t), [t]);

  const confirmDelete = async () => {
    if (!postToDelete) return;
    try {
      await deletePost(postToDelete.id).unwrap();
      toast.success(t('posts.deletedToast'));
      setPostToDelete(null);
    } catch (error) {
      toast.error(extractApiErrorMessage(error, t('posts.deleteError')));
    }
  };

  if (isError) {
    return (
      <WorkspacePage>
        <WorkspaceState>
          <ErrorState
            title={t('posts.loadErrorTitle')}
            description={t('posts.loadErrorDesc')}
            onRetry={() => refetch()}
            retrying={isLoading}
          />
        </WorkspaceState>
      </WorkspacePage>
    );
  }

  return (
    <WorkspacePage>
      {/* Header */}
      <PageHeader
        title={t('posts.studioTitle')}
        description={t('posts.studioDesc')}
        badge={
          <Badge variant="brand" className="gap-1.5">
            <AppIcon name="sparkles" size="sm" />
            <span>{t('posts.storyboardBadge')}</span>
          </Badge>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2.5 w-full min-[600px]:w-auto">
            <Link
              to="/feed"
              className="relative inline-flex items-center justify-center flex-1 min-[600px]:flex-none min-h-[var(--size-control-h)] min-w-[64px] px-[var(--space-4)] gap-[var(--space-2)] rounded-[var(--radius-button)] bg-transparent text-primary shadow-[inset_0_0_0_1px_var(--color-outline)] type-label state focus-ring touch-target whitespace-nowrap transition-colors"
            >
              <AppIcon name="arrow-up-right" size="sm" />
              <span>{t('posts.publicFeedBtn')}</span>
            </Link>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => setIsCreateOpen(true)}
              leftIcon={<AppIcon name="plus" size="sm" />}
              className="flex-1 min-[600px]:flex-none"
            >
              {t('posts.newStoryBtn')}
            </Button>
          </div>
        }
      />

      {/* KPI Performance Metrics Grid */}
      <div className="grid grid-cols-2 min-[840px]:grid-cols-4 gap-3 min-[600px]:gap-4">
        <div className="rounded-[var(--radius-card)] bg-surface border border-outline-variant p-4 min-[600px]:p-5">
          <div className="flex items-start justify-between gap-2 mb-3">
            <span className="type-overline text-on-surface-variant">{t('posts.kpiTotalStories')}</span>
            <div className="h-10 w-10 rounded-[var(--radius-chip)] bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
              <AppIcon name="leaf" size="nav" />
            </div>
          </div>
          <div className="type-kpi text-on-surface tabular-nums">
            {isLoading ? <Skeleton className="h-8 w-16" /> : formatNumber(stats.totalPosts, 0)}
          </div>
        </div>

        <div className="rounded-[var(--radius-card)] bg-surface border border-outline-variant p-4 min-[600px]:p-5">
          <div className="flex items-start justify-between gap-2 mb-3">
            <span className="type-overline text-on-surface-variant">{t('posts.kpiCommunityLikes')}</span>
            <div className="h-10 w-10 rounded-[var(--radius-chip)] bg-error-container text-error flex items-center justify-center shrink-0">
              <AppIcon name="heart" filled size="nav" />
            </div>
          </div>
          <div className="type-kpi text-on-surface tabular-nums">
            {isLoading ? <Skeleton className="h-8 w-16" /> : formatNumber(stats.totalLikes, 0)}
          </div>
        </div>

        <div className="rounded-[var(--radius-card)] bg-surface border border-outline-variant p-4 min-[600px]:p-5">
          <div className="flex items-start justify-between gap-2 mb-3">
            <span className="type-overline text-on-surface-variant">{t('posts.kpiDiscussions')}</span>
            <div className="h-10 w-10 rounded-[var(--radius-chip)] bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
              <AppIcon name="chat" size="nav" />
            </div>
          </div>
          <div className="type-kpi text-on-surface tabular-nums">
            {isLoading ? <Skeleton className="h-8 w-16" /> : formatNumber(stats.totalComments, 0)}
          </div>
        </div>

        <div className="rounded-[var(--radius-card)] bg-surface border border-outline-variant p-4 min-[600px]:p-5">
          <div className="flex items-start justify-between gap-2 mb-3">
            <span className="type-overline text-on-surface-variant">{t('posts.kpiTaggedHarvests')}</span>
            <div className="h-10 w-10 rounded-[var(--radius-chip)] bg-warning-container text-warning flex items-center justify-center shrink-0">
              <AppIcon name="bag" size="nav" />
            </div>
          </div>
          <div className="type-kpi text-on-surface tabular-nums">
            {isLoading ? <Skeleton className="h-8 w-16" /> : formatNumber(stats.linkedProducts, 0)}
          </div>
        </div>
      </div>

      {/* Control Bar: Search Input, Filter Chips, View Switcher */}
      <div className="flex flex-col min-[840px]:flex-row items-stretch min-[840px]:items-center justify-between gap-3">
        <div className="flex flex-col min-[600px]:flex-row items-stretch min-[600px]:items-center gap-3 flex-1 min-w-0">
          <div className="flex-1 min-[600px]:max-w-md w-full">
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('posts.searchPlaceholder')}
              aria-label={t('posts.searchAria')}
              leftElement={<AppIcon name="search" size="sm" />}
              rightElement={
                searchQuery ? (
                  <IconButton
                    icon="close"
                    label={t('common.clearSearchAria')}
                    onClick={() => setSearchQuery('')}
                  />
                ) : undefined
              }
            />
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1 min-[600px]:pb-0 custom-scrollbar">
            {filterTabs.map((filter) => (
              <Chip
                key={filter.key}
                selected={activeFilter === filter.key}
                onClick={() => setActiveFilter(filter.key)}
              >
                {filter.label}
              </Chip>
            ))}
          </div>
        </div>

        {/* View Switcher */}
        <div
          role="tablist"
          aria-label={t('posts.viewModeAria')}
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
            title={t('posts.gridView')}
            aria-label={t('posts.gridView')}
          >
            <AppIcon name="grid" size="sm" />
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
            title={t('posts.listView')}
            aria-label={t('posts.listView')}
          >
            <AppIcon name="list" size="sm" />
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 min-[600px]:grid-cols-3 min-[840px]:grid-cols-4 gap-4">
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
          title={t('posts.emptyTitle')}
          description={t('posts.emptyDesc')}
          action={
            <Button
              type="button"
              variant="primary"
              onClick={() => setIsCreateOpen(true)}
              leftIcon={<AppIcon name="plus" size="sm" />}
            >
              {t('posts.publishFirstBtn')}
            </Button>
          }
        />
      ) : filteredPosts.length === 0 ? (
        <EmptyState
          title={t('posts.emptySearchTitle')}
          description={
            searchQuery
              ? t('posts.emptySearchDesc', { query: searchQuery })
              : t('posts.emptyFilterDesc')
          }
          action={
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setSearchQuery('');
                setActiveFilter('ALL');
              }}
            >
              {t('marketplace.clearFilters')}
            </Button>
          }
        />
      ) : viewMode === 'grid' ? (
        /* Grid Layout */
        <div className="grid grid-cols-1 sm:grid-cols-2 min-[600px]:grid-cols-3 min-[840px]:grid-cols-4 gap-4 min-[600px]:gap-5">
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
                role="button"
                tabIndex={0}
                onClick={() => setEditingPost(post)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setEditingPost(post);
                  }
                }}
                className="group relative rounded-[var(--radius-card)] bg-surface border border-outline-variant hover:border-primary/50 overflow-hidden transition-colors cursor-pointer flex flex-col select-none focus-ring"
              >
                {/* Media or Text Preview Slot */}
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-surface-container">
                  <StoryMediaThumb post={post} />

                  {/* Top-Left Badges */}
                  <div className="absolute top-2.5 left-2.5 right-20 flex flex-wrap items-center gap-1.5 pointer-events-none z-10">
                    {post.is_pinned && (
                      <span className="bg-primary text-on-primary px-2 py-0.5 rounded-[var(--radius-full)] type-caption font-medium inline-flex items-center gap-1">
                        <AppIcon name="pin" size="sm" /> {t('posts.pinned')}
                      </span>
                    )}
                    {post.product && (
                      <span className="bg-surface text-on-surface border border-outline-variant px-2 py-0.5 rounded-[var(--radius-full)] type-caption font-medium inline-flex items-center gap-1 tabular-nums">
                        <AppIcon name="bag" size="sm" className="text-primary" />{' '}
                        {formatCurrencyINR(post.product.price, { maximumFractionDigits: 2, locale })}
                      </span>
                    )}
                    {isVideo && (
                      <span className="bg-inverse-surface text-inverse-on-surface px-2 py-0.5 rounded-[var(--radius-full)] type-caption font-medium inline-flex items-center gap-1">
                        <AppIcon name="video" size="sm" />
                      </span>
                    )}
                    {hasMultipleMedia && (
                      <span className="bg-inverse-surface text-inverse-on-surface px-2 py-0.5 rounded-[var(--radius-full)] type-caption font-medium inline-flex items-center gap-1 tabular-nums">
                        <AppIcon name="layers" size="sm" /> {post.media.length}
                      </span>
                    )}
                  </div>

                  {/* Quick Action Bar */}
                  <div
                    className="absolute top-2.5 right-2.5 opacity-100 min-[840px]:opacity-0 min-[840px]:group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity z-20 flex items-center gap-1 pointer-events-auto"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <IconButton
                      icon="edit"
                      label={t('posts.editStoryAria')}
                      variant="outlined"
                      className="h-8 w-8 bg-surface"
                      onClick={() => setEditingPost(post)}
                    />
                    <IconButton
                      icon="trash"
                      label={t('posts.deleteStoryAria')}
                      variant="outlined"
                      disabled={isDeleting}
                      className="h-8 w-8 bg-surface text-error hover:bg-error-container/50"
                      onClick={() => setPostToDelete(post)}
                    />
                  </div>
                </div>

                {/* Card Body */}
                <div className="p-3.5 bg-surface flex-1 flex flex-col justify-between gap-2 border-t border-outline-variant">
                  <div className="min-w-0">
                    <h3 className="type-label text-on-surface group-hover:text-primary transition-colors truncate">
                      {post.title || t('posts.farmUpdateFallback')}
                    </h3>
                    {firstMedia && post.description && (
                      <p className="type-caption text-on-surface-variant line-clamp-1 mt-0.5">
                        {post.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 type-caption text-on-surface-variant pt-1">
                    <div className="flex items-center gap-3 tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <AppIcon name="heart" filled size="sm" className="text-error" />{' '}
                        {post.likes_count}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <AppIcon name="chat" size="sm" /> {post.comments_count}
                      </span>
                    </div>
                    <span className="tabular-nums truncate">{formatDate(post.created_at, undefined, locale)}</span>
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
                <button
                  type="button"
                  onClick={() => setEditingPost(post)}
                  aria-label={t('posts.editNamedAria', {
                    title: post.title || t('posts.farmUpdateFallback'),
                  })}
                  className="relative w-full min-[600px]:w-44 aspect-video min-[600px]:aspect-square rounded-[var(--radius-media)] bg-surface-container border border-outline-variant overflow-hidden shrink-0 cursor-pointer group text-left focus-ring"
                >
                  <StoryMediaThumb post={post} />

                  {firstMedia?.type === 'video' && (
                    <div className="absolute inset-0 bg-scrim/50 flex items-center justify-center">
                      <span className="w-10 h-10 rounded-[var(--radius-full)] bg-surface text-on-surface flex items-center justify-center border border-outline-variant">
                        <AppIcon name="video" size="sm" />
                      </span>
                    </div>
                  )}
                </button>

                {/* Details */}
                <div className="flex-1 min-w-0 flex flex-col justify-between h-full w-full">
                  <div>
                    <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                      {post.is_pinned && (
                        <Badge variant="brand" size="sm" className="gap-1">
                          <AppIcon name="pin" size="sm" />
                          <span>{t('posts.pinned')}</span>
                        </Badge>
                      )}
                      <span className="type-caption font-medium text-on-surface-variant inline-flex items-center gap-1">
                        <AppIcon name="calendar" size="sm" />
                        {formatDate(post.created_at, undefined, locale)}
                      </span>
                      {post.location && (
                        <span className="type-caption font-medium text-on-surface-variant inline-flex items-center gap-1">
                          · {post.location}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setEditingPost(post)}
                      className="text-left focus-ring rounded-[var(--radius-xs)]"
                    >
                      <h3 className="type-subtitle min-[600px]:type-title text-on-surface hover:text-primary transition-colors">
                        {post.title || t('posts.farmUpdateFallback')}
                      </h3>
                    </button>

                    <p className="type-body text-on-surface-variant mt-1 line-clamp-2 leading-relaxed">
                      {post.description}
                    </p>

                    {post.hashtags && post.hashtags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-2.5">
                        {post.hashtags.map((tag, i) => (
                          <span
                            key={i}
                            className="type-caption font-medium text-primary bg-primary-container/40 px-2.5 py-0.5 rounded-[var(--radius-full)] border border-primary/20"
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
                      <div className="inline-flex items-center gap-2 type-caption font-medium text-on-surface bg-surface-container px-3 py-1.5 rounded-[var(--radius-chip)] border border-outline-variant self-start min-[600px]:self-auto">
                        <AppIcon name="bag" size="sm" className="text-primary shrink-0" />
                        <span>{post.product.name}</span>
                        <span className="text-primary font-medium tabular-nums">
                          {formatCurrencyINR(post.product.price, { maximumFractionDigits: 2, locale })}
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-4 type-caption font-medium text-on-surface-variant tabular-nums">
                        <span className="inline-flex items-center gap-1.5">
                          <AppIcon name="heart" filled size="sm" className="text-error" />{' '}
                          {t('posts.likesCount', { count: post.likes_count })}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <AppIcon name="chat" size="sm" className="text-primary" />{' '}
                          {t('posts.commentsCount', { count: post.comments_count })}
                        </span>
                      </div>
                    )}

                    <div className="flex items-center gap-2 self-end min-[600px]:self-auto">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setEditingPost(post)}
                        leftIcon={<AppIcon name="edit" size="sm" />}
                      >
                        {t('common.edit')}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setPostToDelete(post)}
                        className="text-error hover:bg-error-container/40"
                        leftIcon={<AppIcon name="trash" size="sm" />}
                      >
                        {t('common.delete')}
                      </Button>
                    </div>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Composer Modal */}
      <PostComposer
        isOpen={isCreateOpen || Boolean(editingPost)}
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

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={Boolean(postToDelete)}
        onClose={() => setPostToDelete(null)}
        onConfirm={confirmDelete}
        title={t('posts.deleteTitle')}
        description={t('posts.deleteDesc')}
        confirmLabel={t('posts.deleteConfirmBtn')}
        cancelLabel={t('posts.keepStoryBtn')}
        variant="danger"
        isLoading={isDeleting}
      />
    </WorkspacePage>
  );
}
