import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  Alert,
  AppIcon,
  Badge,
  Button,
  DataTable,
  ErrorState,
  Input,
  Modal,
  PageHeader,
  Select,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
  WorkspacePage,
  type BadgeVariant,
  type ColumnDef,
} from '@/components/ui';
import { useSEO } from '@/hooks';
import { translateActive, useI18n } from '@/i18n/I18nContext';
import type { Category, Post } from '@/types';
import { extractApiErrorMessage, formatDate, resolveMediaUrl } from '@/lib/utils';
import { AdminAnalyticsNav } from '../components';
import { MandiBenchmarksTab } from '../components/MandiBenchmarksTab';
import {
  adminModerationService,
  type AdminCommentModerationItem,
  type AdminReviewModerationItem,
} from '../services/adminModerationService';

type ModerationTab = 'categories' | 'posts' | 'comments' | 'reviews' | 'mandi';

type CategoryFormModal =
  | { mode: 'create' }
  | { mode: 'edit'; category: Category }
  | null;

type ModerationReasonModal =
  | { type: 'deactivate_category'; category: Category }
  | { type: 'activate_category'; category: Category }
  | { type: 'archive_post'; post: Post }
  | { type: 'restore_post'; post: Post }
  | { type: 'remove_comment'; comment: AdminCommentModerationItem }
  | { type: 'remove_review'; review: AdminReviewModerationItem }
  | null;

const PAGE_SIZE = 10;

const POST_STATUS_BADGE_MAP: Record<string, { variant: BadgeVariant; labelKey: string }> = {
  active: { variant: 'success', labelKey: 'adminModeration.postStatusActive' },
  draft: { variant: 'neutral', labelKey: 'adminModeration.postStatusDraft' },
  sold: { variant: 'info', labelKey: 'adminModeration.postStatusSold' },
  archived: { variant: 'danger', labelKey: 'adminModeration.postStatusArchived' },
};

const AdminModeration: React.FC = () => {
  const { t, locale } = useI18n();
  useSEO({
    title: t('adminModeration.seoTitle'),
    description: t('adminModeration.seoDesc'),
  });

  const [activeTab, setActiveTab] = useState<ModerationTab>('categories');

  // Categories state
  const [catSearch, setCatSearch] = useState('');
  const [catActiveFilter, setCatActiveFilter] = useState('');
  const [catPage, setCatPage] = useState(1);
  const [catRefresh, setCatRefresh] = useState(0);
  const [catSettledKey, setCatSettledKey] = useState('');
  const [catRows, setCatRows] = useState<Category[]>([]);
  const [catTotal, setCatTotal] = useState(0);
  const [catErrorState, setCatErrorState] = useState<{ key: string; message: string } | null>(null);

  // Posts state
  const [postSearch, setPostSearch] = useState('');
  const [postStatusFilter, setPostStatusFilter] = useState('');
  const [postPage, setPostPage] = useState(1);
  const [postRefresh, setPostRefresh] = useState(0);
  const [postSettledKey, setPostSettledKey] = useState('');
  const [postRows, setPostRows] = useState<Post[]>([]);
  const [postTotal, setPostTotal] = useState(0);
  const [postErrorState, setPostErrorState] = useState<{ key: string; message: string } | null>(null);

  // Comments state
  const [commentSearch, setCommentSearch] = useState('');
  const [commentPage, setCommentPage] = useState(1);
  const [commentRefresh, setCommentRefresh] = useState(0);
  const [commentSettledKey, setCommentSettledKey] = useState('');
  const [commentRows, setCommentRows] = useState<AdminCommentModerationItem[]>([]);
  const [commentTotal, setCommentTotal] = useState(0);
  const [commentErrorState, setCommentErrorState] = useState<{ key: string; message: string } | null>(null);

  // Reviews state
  const [reviewSearch, setReviewSearch] = useState('');
  const [reviewRatingFilter, setReviewRatingFilter] = useState('');
  const [reviewPage, setReviewPage] = useState(1);
  const [reviewRefresh, setReviewRefresh] = useState(0);
  const [reviewSettledKey, setReviewSettledKey] = useState('');
  const [reviewRows, setReviewRows] = useState<AdminReviewModerationItem[]>([]);
  const [reviewTotal, setReviewTotal] = useState(0);
  const [reviewErrorState, setReviewErrorState] = useState<{ key: string; message: string } | null>(null);

  // Category create/edit modal state
  const [catModal, setCatModal] = useState<CategoryFormModal>(null);
  const [catNameInput, setCatNameInput] = useState('');
  const [catDescInput, setCatDescInput] = useState('');
  const [catImageFile, setCatImageFile] = useState<File | null>(null);
  const [catSubmitting, setCatSubmitting] = useState(false);
  const [catFormError, setCatFormError] = useState<string | null>(null);

  // Reason / confirm modal state
  const [modModal, setModModal] = useState<ModerationReasonModal>(null);
  const [reasonInput, setReasonInput] = useState('');
  const [modSubmitting, setModSubmitting] = useState(false);
  const [modError, setModError] = useState<string | null>(null);

  const catKey = `${catActiveFilter}:${catSearch.trim()}:${catPage}:${catRefresh}`;
  const catLoading = catSettledKey !== catKey;
  const catError = catErrorState?.key === catKey ? catErrorState.message : null;

  const postKey = `${postStatusFilter}:${postSearch.trim()}:${postPage}:${postRefresh}`;
  const postLoading = postSettledKey !== postKey;
  const postError = postErrorState?.key === postKey ? postErrorState.message : null;

  const commentKey = `${commentSearch.trim()}:${commentPage}:${commentRefresh}`;
  const commentLoading = commentSettledKey !== commentKey;
  const commentError = commentErrorState?.key === commentKey ? commentErrorState.message : null;

  const reviewKey = `${reviewRatingFilter}:${reviewSearch.trim()}:${reviewPage}:${reviewRefresh}`;
  const reviewLoading = reviewSettledKey !== reviewKey;
  const reviewError = reviewErrorState?.key === reviewKey ? reviewErrorState.message : null;

  const reloadCategories = useCallback(() => setCatRefresh((c) => c + 1), []);
  const reloadPosts = useCallback(() => setPostRefresh((c) => c + 1), []);
  const reloadComments = useCallback(() => setCommentRefresh((c) => c + 1), []);
  const reloadReviews = useCallback(() => setReviewRefresh((c) => c + 1), []);

  useEffect(() => {
    if (activeTab !== 'categories') return;
    let cancelled = false;
    adminModerationService
      .getCategories({
        is_active: catActiveFilter || undefined,
        search: catSearch.trim() || undefined,
        page: catPage,
      })
      .then((data) => {
        if (cancelled) return;
        setCatRows(data.results ?? []);
        setCatTotal(data.count ?? 0);
        setCatErrorState(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setCatErrorState({
          key: catKey,
          message: extractApiErrorMessage(err, translateActive('adminModeration.loadCatError')),
        });
      })
      .finally(() => {
        if (!cancelled) setCatSettledKey(catKey);
      });
    return () => {
      cancelled = true;
    };
  }, [activeTab, catKey, catActiveFilter, catSearch, catPage]);

  useEffect(() => {
    if (activeTab !== 'posts') return;
    let cancelled = false;
    adminModerationService
      .getModerationPosts({
        status: postStatusFilter || undefined,
        search: postSearch.trim() || undefined,
        page: postPage,
      })
      .then((data) => {
        if (cancelled) return;
        setPostRows(data.results ?? []);
        setPostTotal(data.count ?? 0);
        setPostErrorState(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setPostErrorState({
          key: postKey,
          message: extractApiErrorMessage(err, translateActive('adminModeration.loadPostError')),
        });
      })
      .finally(() => {
        if (!cancelled) setPostSettledKey(postKey);
      });
    return () => {
      cancelled = true;
    };
  }, [activeTab, postKey, postStatusFilter, postSearch, postPage]);

  useEffect(() => {
    if (activeTab !== 'comments') return;
    let cancelled = false;
    adminModerationService
      .getModerationComments({
        search: commentSearch.trim() || undefined,
        page: commentPage,
      })
      .then((data) => {
        if (cancelled) return;
        setCommentRows(data.results ?? []);
        setCommentTotal(data.count ?? 0);
        setCommentErrorState(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setCommentErrorState({
          key: commentKey,
          message: extractApiErrorMessage(err, translateActive('adminModeration.loadCommentError')),
        });
      })
      .finally(() => {
        if (!cancelled) setCommentSettledKey(commentKey);
      });
    return () => {
      cancelled = true;
    };
  }, [activeTab, commentKey, commentSearch, commentPage]);

  useEffect(() => {
    if (activeTab !== 'reviews') return;
    let cancelled = false;
    adminModerationService
      .getModerationReviews({
        rating: reviewRatingFilter || undefined,
        search: reviewSearch.trim() || undefined,
        page: reviewPage,
      })
      .then((data) => {
        if (cancelled) return;
        setReviewRows(data.results ?? []);
        setReviewTotal(data.count ?? 0);
        setReviewErrorState(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setReviewErrorState({
          key: reviewKey,
          message: extractApiErrorMessage(err, translateActive('adminModeration.loadReviewError')),
        });
      })
      .finally(() => {
        if (!cancelled) setReviewSettledKey(reviewKey);
      });
    return () => {
      cancelled = true;
    };
  }, [activeTab, reviewKey, reviewRatingFilter, reviewSearch, reviewPage]);

  const openCategoryForm = (next: CategoryFormModal) => {
    setCatModal(next);
    if (next?.mode === 'edit') {
      setCatNameInput(next.category.name);
      setCatDescInput(next.category.description || '');
    } else {
      setCatNameInput('');
      setCatDescInput('');
    }
    setCatImageFile(null);
    setCatFormError(null);
  };

  const closeCategoryForm = () => {
    if (catSubmitting) return;
    setCatModal(null);
    setCatImageFile(null);
    setCatFormError(null);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catModal) return;
    const trimmedName = catNameInput.trim();
    if (trimmedName.length < 2) {
      setCatFormError(t('adminModeration.catNameMinError'));
      return;
    }

    setCatSubmitting(true);
    setCatFormError(null);
    try {
      if (catModal.mode === 'create') {
        await adminModerationService.createCategory({
          name: trimmedName,
          description: catDescInput.trim(),
          image: catImageFile,
        });
        toast.success(t('adminModeration.catCreatedToast', { name: trimmedName }));
      } else {
        await adminModerationService.updateCategory(catModal.category.slug, {
          name: trimmedName,
          description: catDescInput.trim(),
          image: catImageFile,
        });
        toast.success(t('adminModeration.catUpdatedToast', { name: trimmedName }));
      }
      setCatModal(null);
      setCatImageFile(null);
      reloadCategories();
    } catch (err) {
      setCatFormError(extractApiErrorMessage(err, t('adminModeration.catSaveError')));
    } finally {
      setCatSubmitting(false);
    }
  };

  const openReasonModal = (next: ModerationReasonModal) => {
    setModModal(next);
    setReasonInput('');
    setModError(null);
  };

  const closeReasonModal = () => {
    if (modSubmitting) return;
    setModModal(null);
    setReasonInput('');
    setModError(null);
  };

  const requiresMandatoryReason =
    modModal?.type === 'archive_post' ||
    modModal?.type === 'restore_post' ||
    modModal?.type === 'remove_comment' ||
    modModal?.type === 'remove_review';

  const handleConfirmModeration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modModal) return;

    const trimmed = reasonInput.trim();
    if (requiresMandatoryReason && trimmed.length < 5) {
      setModError(t('adminModeration.reasonMinError'));
      return;
    }

    setModSubmitting(true);
    setModError(null);
    try {
      if (modModal.type === 'deactivate_category') {
        await adminModerationService.deactivateCategory(modModal.category.slug, trimmed);
        toast.success(t('adminModeration.catDeactivatedToast', { name: modModal.category.name }));
        reloadCategories();
      } else if (modModal.type === 'activate_category') {
        await adminModerationService.activateCategory(modModal.category.slug, trimmed);
        toast.success(t('adminModeration.catRestoredToast', { name: modModal.category.name }));
        reloadCategories();
      } else if (modModal.type === 'archive_post') {
        await adminModerationService.moderatePost(modModal.post.id, 'archive', trimmed);
        toast.success(t('adminModeration.postArchivedToast'));
        reloadPosts();
      } else if (modModal.type === 'restore_post') {
        await adminModerationService.moderatePost(modModal.post.id, 'restore', trimmed);
        toast.success(t('adminModeration.postRestoredToast'));
        reloadPosts();
      } else if (modModal.type === 'remove_comment') {
        await adminModerationService.removeComment(modModal.comment.id, trimmed);
        toast.success(t('adminModeration.commentRemovedToast'));
        reloadComments();
      } else if (modModal.type === 'remove_review') {
        await adminModerationService.removeReview(modModal.review.id, trimmed);
        toast.success(t('adminModeration.reviewRemovedToast'));
        reloadReviews();
      }
      setModModal(null);
      setReasonInput('');
    } catch (err) {
      setModError(extractApiErrorMessage(err, t('adminModeration.actionFailedError')));
    } finally {
      setModSubmitting(false);
    }
  };

  const categoryColumns = useMemo<ColumnDef<Category>[]>(
    () => [
      {
        key: 'name',
        header: t('adminModeration.colCategory'),
        render: (row) => {
          const thumb = resolveMediaUrl(row.image);
          return (
            <div className="flex items-center gap-3 min-w-0">
              {thumb ? (
                <img
                  src={thumb}
                  alt={row.name}
                  className="w-9 h-9 rounded-[var(--radius-sm)] object-cover border border-outline-variant shrink-0"
                />
              ) : (
                <div className="w-9 h-9 rounded-[var(--radius-sm)] bg-surface-container border border-outline-variant flex items-center justify-center shrink-0">
                  <AppIcon name="layers" size="sm" className="text-on-surface-variant" />
                </div>
              )}
              <div className="min-w-0">
                <div className="type-label text-on-surface truncate">{row.name}</div>
                <div className="type-caption text-on-surface-variant truncate">/{row.slug}</div>
              </div>
            </div>
          );
        },
      },
      {
        key: 'description',
        header: t('adminModeration.colDescription'),
        render: (row) => (
          <p className="type-body-small text-on-surface-variant m-0 max-w-[280px] line-clamp-2">
            {row.description || '—'}
          </p>
        ),
      },
      {
        key: 'product_count',
        header: t('adminModeration.colLinkedProducts'),
        align: 'right',
        render: (row) => (
          <span className="type-label text-on-surface tabular-nums">
            {row.product_count ?? 0}
          </span>
        ),
      },
      {
        key: 'is_active',
        header: t('adminModeration.colStatus'),
        render: (row) => (
          <Badge variant={row.is_active ? 'success' : 'pending'} size="sm">
            {row.is_active
              ? t('adminModeration.postStatusActive')
              : t('adminModeration.statusInactive')}
          </Badge>
        ),
      },
      {
        key: 'actions',
        header: t('adminGovernance.colActions'),
        align: 'right',
        render: (row) => (
          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => openCategoryForm({ mode: 'edit', category: row })}
            >
              {t('common.edit')}
            </Button>
            {row.is_active ? (
              <Button
                type="button"
                size="sm"
                variant="danger"
                onClick={() => openReasonModal({ type: 'deactivate_category', category: row })}
              >
                {t('adminModeration.btnDeactivate')}
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                variant="tonal"
                onClick={() => openReasonModal({ type: 'activate_category', category: row })}
              >
                {t('adminModeration.btnRestore')}
              </Button>
            )}
          </div>
        ),
      },
    ],
    [t]
  );

  const postColumns = useMemo<ColumnDef<Post>[]>(
    () => [
      {
        key: 'title',
        header: t('adminModeration.colPostContent'),
        render: (row) => (
          <div className="min-w-0 max-w-[320px]">
            <div className="type-label text-on-surface truncate">
              {row.title || t('adminModeration.untitledUpdate')}
            </div>
            <p className="type-caption text-on-surface-variant m-0 line-clamp-2">
              {row.description || '—'}
            </p>
          </div>
        ),
      },
      {
        key: 'farmer',
        header: t('adminModeration.colAuthor'),
        render: (row) => (
          <div className="min-w-0">
            <div className="type-body-small text-on-surface truncate">
              {row.farmer?.full_name || row.farmer?.username}
            </div>
            <div className="type-caption text-on-surface-variant truncate">
              @{row.farmer?.username} · {row.visibility ?? 'public'}
            </div>
          </div>
        ),
      },
      {
        key: 'engagement',
        header: t('adminModeration.colEngagement'),
        render: (row) => (
          <span className="type-caption text-on-surface-variant tabular-nums">
            {t('adminModeration.engagementStats', {
              likes: row.likes_count,
              comments: row.comments_count,
            })}
          </span>
        ),
      },
      {
        key: 'status',
        header: t('adminModeration.colLifecycle'),
        render: (row) => {
          const postStatus = row.status ?? 'active';
          const meta = POST_STATUS_BADGE_MAP[postStatus] ?? {
            variant: 'neutral' as BadgeVariant,
            labelKey: '',
          };
          return (
            <Badge variant={meta.variant} size="sm">
              {meta.labelKey ? t(meta.labelKey) : postStatus}
            </Badge>
          );
        },
      },
      {
        key: 'actions',
        header: t('adminNav.moderation'),
        align: 'right',
        render: (row) => (
          <div className="flex items-center justify-end gap-2">
            {row.status !== 'archived' ? (
              <Button
                type="button"
                size="sm"
                variant="danger"
                onClick={() => openReasonModal({ type: 'archive_post', post: row })}
              >
                {t('adminModeration.btnArchive')}
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                variant="tonal"
                onClick={() => openReasonModal({ type: 'restore_post', post: row })}
              >
                {t('adminModeration.btnRestoreActive')}
              </Button>
            )}
          </div>
        ),
      },
    ],
    [t]
  );

  const commentColumns = useMemo<ColumnDef<AdminCommentModerationItem>[]>(
    () => [
      {
        key: 'content',
        header: t('adminModeration.colComment'),
        render: (row) => (
          <div className="min-w-0 max-w-[340px]">
            <p className="type-body-small text-on-surface m-0 line-clamp-2 break-words">
              {row.content}
            </p>
            <span className="type-caption text-on-surface-variant">
              {t('adminModeration.onPostMeta', {
                id: row.post,
                title: row.post_title || t('adminModeration.postFallback'),
              })}
              {row.parent ? t('adminModeration.replyToMeta', { id: row.parent }) : ''}
            </span>
          </div>
        ),
      },
      {
        key: 'user',
        header: t('adminModeration.colAuthor'),
        render: (row) => (
          <div>
            <div className="type-body-small text-on-surface">
              {row.user?.full_name || row.user?.username}
            </div>
            <div className="type-caption text-on-surface-variant">@{row.user?.username}</div>
          </div>
        ),
      },
      {
        key: 'created_at',
        header: t('adminModeration.colPosted'),
        render: (row) => (
          <span className="type-caption text-on-surface-variant whitespace-nowrap">
            {formatDate(row.created_at, undefined, locale)}
          </span>
        ),
      },
      {
        key: 'actions',
        header: t('adminNav.moderation'),
        align: 'right',
        render: (row) => (
          <Button
            type="button"
            size="sm"
            variant="danger"
            onClick={() => openReasonModal({ type: 'remove_comment', comment: row })}
          >
            {t('common.remove')}
          </Button>
        ),
      },
    ],
    [t, locale]
  );

  const reviewColumns = useMemo<ColumnDef<AdminReviewModerationItem>[]>(
    () => [
      {
        key: 'product',
        header: t('adminModeration.colProductRating'),
        render: (row) => (
          <div>
            <div className="type-label text-on-surface">{row.product_name}</div>
            <div className="flex items-center gap-1.5 mt-0.5">
              <Badge variant={row.rating <= 2 ? 'warning' : 'success'} size="sm">
                {row.rating} / 5
              </Badge>
              <span className="type-caption text-on-surface-variant">@{row.farmer_username}</span>
            </div>
          </div>
        ),
      },
      {
        key: 'comment',
        header: t('adminModeration.colReviewComment'),
        render: (row) => (
          <p className="type-body-small text-on-surface m-0 max-w-[320px] line-clamp-3 break-words">
            {row.comment}
          </p>
        ),
      },
      {
        key: 'buyer',
        header: t('adminModeration.colBuyer'),
        render: (row) => (
          <div>
            <div className="type-body-small text-on-surface">@{row.buyer_username}</div>
            <div className="type-caption text-on-surface-variant">{row.buyer_email}</div>
          </div>
        ),
      },
      {
        key: 'created_at',
        header: t('adminModeration.colDate'),
        render: (row) => (
          <span className="type-caption text-on-surface-variant whitespace-nowrap">
            {formatDate(row.created_at, undefined, locale)}
          </span>
        ),
      },
      {
        key: 'actions',
        header: t('adminNav.moderation'),
        align: 'right',
        render: (row) => (
          <Button
            type="button"
            size="sm"
            variant="danger"
            onClick={() => openReasonModal({ type: 'remove_review', review: row })}
          >
            {t('common.remove')}
          </Button>
        ),
      },
    ],
    [t, locale]
  );

  const modModalTitle =
    modModal?.type === 'deactivate_category'
      ? t('adminModeration.modTitleDeactivateCat', { name: modModal.category.name })
      : modModal?.type === 'activate_category'
      ? t('adminModeration.modTitleRestoreCat', { name: modModal.category.name })
      : modModal?.type === 'archive_post'
      ? t('adminModeration.modTitleArchivePost')
      : modModal?.type === 'restore_post'
      ? t('adminModeration.modTitleRestorePost')
      : modModal?.type === 'remove_comment'
      ? t('adminModeration.modTitleRemoveComment')
      : modModal?.type === 'remove_review'
      ? t('adminModeration.modTitleRemoveReview')
      : '';

  return (
    <WorkspacePage gap="md">
      <AdminAnalyticsNav />

      <PageHeader
        title={t('adminModeration.title')}
        description={t('adminModeration.description')}
        badge={
          <Badge variant="brand" size="sm" icon={<AppIcon name="layers" size="xs" />}>
            {t('adminGovernance.portalBadge')}
          </Badge>
        }
        actions={
          activeTab === 'categories' ? (
            <Button
              type="button"
              variant="primary"
              size="sm"
              leftIcon={<AppIcon name="plus" size="sm" />}
              onClick={() => openCategoryForm({ mode: 'create' })}
            >
              {t('adminModeration.newCategoryBtn')}
            </Button>
          ) : undefined
        }
        backLink={{ to: '/dashboard/admin/executive', label: t('adminDashboard.title') }}
      />

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as ModerationTab)}>
        <TabsList aria-label={t('adminModeration.tabsAria')}>
          <TabsTrigger value="categories">{t('adminModeration.tabCategories')}</TabsTrigger>
          <TabsTrigger value="posts">{t('adminModeration.tabPosts')}</TabsTrigger>
          <TabsTrigger value="comments">{t('adminModeration.tabComments')}</TabsTrigger>
          <TabsTrigger value="reviews">{t('adminModeration.tabReviews')}</TabsTrigger>
          <TabsTrigger value="mandi">{t('adminModeration.tabMandi')}</TabsTrigger>
        </TabsList>

        <TabsContent value="categories" className="pt-[var(--space-4)] space-y-4">
          <Alert variant="info" title={t('adminModeration.catAlertTitle')}>
            {t('adminModeration.catAlertBody')}
          </Alert>

          {catError ? (
            <ErrorState description={catError} onRetry={reloadCategories} />
          ) : (
            <DataTable
              columns={categoryColumns}
              data={catRows}
              isLoading={catLoading}
              toolbar={
                <div className="flex flex-col min-[600px]:flex-row gap-[var(--space-3)] items-stretch min-[600px]:items-center justify-between">
                  <div className="flex-1 min-w-0 max-w-md">
                    <Input
                      value={catSearch}
                      onChange={(e) => {
                        setCatPage(1);
                        setCatSearch(e.target.value);
                      }}
                      placeholder={t('adminModeration.searchCatPlaceholder')}
                      leftElement={<AppIcon name="search" size="sm" />}
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <Select
                      aria-label={t('adminModeration.filterCatAria')}
                      value={catActiveFilter}
                      onChange={(e) => {
                        setCatPage(1);
                        setCatActiveFilter(e.target.value);
                      }}
                      options={[
                        { label: t('adminModeration.optAllCategories'), value: '' },
                        { label: t('adminGovernance.optActiveOnly'), value: 'true' },
                        { label: t('adminModeration.optInactiveOnly'), value: 'false' },
                      ]}
                    />
                    <Button type="button" variant="ghost" size="sm" onClick={reloadCategories}>
                      {t('common.refresh')}
                    </Button>
                  </div>
                </div>
              }
              pagination={{
                currentPage: catPage,
                totalCount: catTotal,
                pageSize: PAGE_SIZE,
                totalPages: Math.max(1, Math.ceil(catTotal / PAGE_SIZE)),
                onPageChange: setCatPage,
              }}
              emptyState={{
                title: t('adminModeration.emptyCatTitle'),
                description: t('adminModeration.emptyCatDesc'),
              }}
              renderMobileCard={(row) => (
                <div className="p-4 rounded-[var(--radius-card)] bg-surface-container border border-outline-variant space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="type-label text-on-surface">{row.name}</div>
                      <div className="type-caption text-on-surface-variant">
                        /{row.slug} · {t('adminModeration.productsCount', { count: row.product_count ?? 0 })}
                      </div>
                    </div>
                    <Badge variant={row.is_active ? 'success' : 'pending'} size="sm">
                      {row.is_active
                        ? t('adminModeration.postStatusActive')
                        : t('adminModeration.statusInactive')}
                    </Badge>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openCategoryForm({ mode: 'edit', category: row })}
                    >
                      {t('common.edit')}
                    </Button>
                    {row.is_active ? (
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => openReasonModal({ type: 'deactivate_category', category: row })}
                      >
                        {t('adminModeration.btnDeactivate')}
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="tonal"
                        onClick={() => openReasonModal({ type: 'activate_category', category: row })}
                      >
                        {t('adminModeration.btnRestore')}
                      </Button>
                    )}
                  </div>
                </div>
              )}
            />
          )}
        </TabsContent>

        <TabsContent value="posts" className="pt-[var(--space-4)]">
          {postError ? (
            <ErrorState description={postError} onRetry={reloadPosts} />
          ) : (
            <DataTable
              columns={postColumns}
              data={postRows}
              isLoading={postLoading}
              toolbar={
                <div className="flex flex-col min-[600px]:flex-row gap-[var(--space-3)] items-stretch min-[600px]:items-center justify-between">
                  <div className="flex-1 min-w-0 max-w-md">
                    <Input
                      value={postSearch}
                      onChange={(e) => {
                        setPostPage(1);
                        setPostSearch(e.target.value);
                      }}
                      placeholder={t('adminModeration.searchPostPlaceholder')}
                      leftElement={<AppIcon name="search" size="sm" />}
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <Select
                      aria-label={t('adminModeration.filterPostAria')}
                      value={postStatusFilter}
                      onChange={(e) => {
                        setPostPage(1);
                        setPostStatusFilter(e.target.value);
                      }}
                      options={[
                        { label: t('adminGovernance.optAllStatuses'), value: '' },
                        { label: t('adminModeration.postStatusActive'), value: 'active' },
                        { label: t('adminModeration.postStatusDraft'), value: 'draft' },
                        { label: t('adminModeration.postStatusSold'), value: 'sold' },
                        { label: t('adminModeration.postStatusArchived'), value: 'archived' },
                      ]}
                    />
                    <Button type="button" variant="ghost" size="sm" onClick={reloadPosts}>
                      {t('common.refresh')}
                    </Button>
                  </div>
                </div>
              }
              pagination={{
                currentPage: postPage,
                totalCount: postTotal,
                pageSize: PAGE_SIZE,
                totalPages: Math.max(1, Math.ceil(postTotal / PAGE_SIZE)),
                onPageChange: setPostPage,
              }}
              emptyState={{
                title: t('adminModeration.emptyPostTitle'),
                description: t('adminModeration.emptyPostDesc'),
              }}
              renderMobileCard={(row) => {
                const postStatus = row.status ?? 'active';
                const meta = POST_STATUS_BADGE_MAP[postStatus] ?? {
                  variant: 'neutral' as BadgeVariant,
                  labelKey: '',
                };
                return (
                  <div className="p-4 rounded-[var(--radius-card)] bg-surface-container border border-outline-variant space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="type-label text-on-surface">
                        {row.title || t('adminModeration.untitledPost')}
                      </div>
                      <Badge variant={meta.variant} size="sm">
                        {meta.labelKey ? t(meta.labelKey) : postStatus}
                      </Badge>
                    </div>
                    <p className="type-caption text-on-surface-variant m-0 line-clamp-2">
                      {row.description}
                    </p>
                    <div className="flex justify-end">
                      {row.status !== 'archived' ? (
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => openReasonModal({ type: 'archive_post', post: row })}
                        >
                          {t('adminModeration.btnArchive')}
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="tonal"
                          onClick={() => openReasonModal({ type: 'restore_post', post: row })}
                        >
                          {t('adminModeration.btnRestore')}
                        </Button>
                      )}
                    </div>
                  </div>
                );
              }}
            />
          )}
        </TabsContent>

        <TabsContent value="comments" className="pt-[var(--space-4)]">
          {commentError ? (
            <ErrorState description={commentError} onRetry={reloadComments} />
          ) : (
            <DataTable
              columns={commentColumns}
              data={commentRows}
              isLoading={commentLoading}
              toolbar={
                <div className="flex flex-col min-[600px]:flex-row gap-[var(--space-3)] items-stretch min-[600px]:items-center justify-between">
                  <div className="flex-1 min-w-0 max-w-md">
                    <Input
                      value={commentSearch}
                      onChange={(e) => {
                        setCommentPage(1);
                        setCommentSearch(e.target.value);
                      }}
                      placeholder={t('adminModeration.searchCommentPlaceholder')}
                      leftElement={<AppIcon name="search" size="sm" />}
                    />
                  </div>
                  <Button type="button" variant="ghost" size="sm" onClick={reloadComments}>
                    {t('common.refresh')}
                  </Button>
                </div>
              }
              pagination={{
                currentPage: commentPage,
                totalCount: commentTotal,
                pageSize: PAGE_SIZE,
                totalPages: Math.max(1, Math.ceil(commentTotal / PAGE_SIZE)),
                onPageChange: setCommentPage,
              }}
              emptyState={{
                title: t('adminModeration.emptyCommentTitle'),
                description: t('adminModeration.emptyCommentDesc'),
              }}
              renderMobileCard={(row) => (
                <div className="p-4 rounded-[var(--radius-card)] bg-surface-container border border-outline-variant space-y-2">
                  <div className="type-body-small text-on-surface">{row.content}</div>
                  <div className="type-caption text-on-surface-variant">
                    @{row.user?.username} · #{row.post}
                  </div>
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => openReasonModal({ type: 'remove_comment', comment: row })}
                  >
                    {t('common.remove')}
                  </Button>
                </div>
              )}
            />
          )}
        </TabsContent>

        <TabsContent value="reviews" className="pt-[var(--space-4)]">
          {reviewError ? (
            <ErrorState description={reviewError} onRetry={reloadReviews} />
          ) : (
            <DataTable
              columns={reviewColumns}
              data={reviewRows}
              isLoading={reviewLoading}
              toolbar={
                <div className="flex flex-col min-[600px]:flex-row gap-[var(--space-3)] items-stretch min-[600px]:items-center justify-between">
                  <div className="flex-1 min-w-0 max-w-md">
                    <Input
                      value={reviewSearch}
                      onChange={(e) => {
                        setReviewPage(1);
                        setReviewSearch(e.target.value);
                      }}
                      placeholder={t('adminModeration.searchReviewPlaceholder')}
                      leftElement={<AppIcon name="search" size="sm" />}
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <Select
                      aria-label={t('adminModeration.filterRatingAria')}
                      value={reviewRatingFilter}
                      onChange={(e) => {
                        setReviewPage(1);
                        setReviewRatingFilter(e.target.value);
                      }}
                      options={[
                        { label: t('adminModeration.optAllRatings'), value: '' },
                        { label: t('adminModeration.optStar', { count: 1 }), value: '1' },
                        { label: t('adminModeration.optStar', { count: 2 }), value: '2' },
                        { label: t('adminModeration.optStar', { count: 3 }), value: '3' },
                        { label: t('adminModeration.optStar', { count: 4 }), value: '4' },
                        { label: t('adminModeration.optStar', { count: 5 }), value: '5' },
                      ]}
                    />
                    <Button type="button" variant="ghost" size="sm" onClick={reloadReviews}>
                      {t('common.refresh')}
                    </Button>
                  </div>
                </div>
              }
              pagination={{
                currentPage: reviewPage,
                totalCount: reviewTotal,
                pageSize: PAGE_SIZE,
                totalPages: Math.max(1, Math.ceil(reviewTotal / PAGE_SIZE)),
                onPageChange: setReviewPage,
              }}
              emptyState={{
                title: t('adminModeration.emptyReviewTitle'),
                description: t('adminModeration.emptyReviewDesc'),
              }}
              renderMobileCard={(row) => (
                <div className="p-4 rounded-[var(--radius-card)] bg-surface-container border border-outline-variant space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="type-label text-on-surface">{row.product_name}</span>
                    <Badge variant={row.rating <= 2 ? 'warning' : 'success'} size="sm">
                      {row.rating} / 5
                    </Badge>
                  </div>
                  <p className="type-body-small text-on-surface m-0">{row.comment}</p>
                  <div className="type-caption text-on-surface-variant">@{row.buyer_username}</div>
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => openReasonModal({ type: 'remove_review', review: row })}
                  >
                    {t('common.remove')}
                  </Button>
                </div>
              )}
            />
          )}
        </TabsContent>

        <TabsContent value="mandi" className="pt-[var(--space-4)]">
          <MandiBenchmarksTab />
        </TabsContent>
      </Tabs>

      {/* Category Create / Edit Modal */}
      <Modal
        isOpen={Boolean(catModal)}
        onClose={closeCategoryForm}
        title={
          catModal?.mode === 'edit'
            ? t('adminModeration.catModalEditTitle', { name: catModal.category.name })
            : t('adminModeration.catModalCreateTitle')
        }
        size="md"
      >
        <form onSubmit={handleSaveCategory} className="space-y-4">
          {catFormError && <Alert variant="danger">{catFormError}</Alert>}
          <Input
            label={t('adminModeration.catNameLabel')}
            value={catNameInput}
            onChange={(e) => setCatNameInput(e.target.value)}
            placeholder={t('adminModeration.catNamePlaceholder')}
            required
          />
          <Textarea
            label={t('adminModeration.catDescLabel')}
            rows={3}
            value={catDescInput}
            onChange={(e) => setCatDescInput(e.target.value)}
            placeholder={t('adminModeration.catDescPlaceholder')}
          />
          <div className="space-y-1.5">
            <label className="type-label text-on-surface block">
              {t('adminModeration.catImageLabel')}
            </label>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => setCatImageFile(e.target.files?.[0] ?? null)}
              className="type-body-small text-on-surface-variant file:mr-3 file:py-1.5 file:px-3 file:rounded-[var(--radius-button)] file:border file:border-outline-variant file:bg-surface-container file:text-on-surface file:cursor-pointer"
            />
          </div>
          <div className="flex items-center justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" disabled={catSubmitting} onClick={closeCategoryForm}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" variant="primary" isLoading={catSubmitting} disabled={catSubmitting}>
              {catModal?.mode === 'edit'
                ? t('common.saveChanges')
                : t('adminModeration.createCategorySubmit')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Moderation Reason / Confirmation Modal */}
      <Modal
        isOpen={Boolean(modModal)}
        onClose={closeReasonModal}
        title={modModalTitle}
        size="md"
      >
        <form onSubmit={handleConfirmModeration} className="space-y-4">
          {modError && <Alert variant="danger">{modError}</Alert>}
          <Textarea
            label={
              requiresMandatoryReason
                ? t('adminModeration.auditReasonRequired')
                : t('adminModeration.auditReasonOptional')
            }
            rows={3}
            value={reasonInput}
            onChange={(e) => setReasonInput(e.target.value)}
            placeholder={t('adminModeration.auditReasonPlaceholder')}
          />
          <div className="flex items-center justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" disabled={modSubmitting} onClick={closeReasonModal}>
              {t('common.cancel')}
            </Button>
            <Button
              type="submit"
              variant={
                modModal?.type === 'activate_category' || modModal?.type === 'restore_post'
                  ? 'primary'
                  : 'danger'
              }
              isLoading={modSubmitting}
              disabled={modSubmitting}
            >
              {t('common.confirm')}
            </Button>
          </div>
        </form>
      </Modal>
    </WorkspacePage>
  );
};

export default AdminModeration;
