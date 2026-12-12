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

const POST_STATUS_BADGE_MAP: Record<string, { variant: BadgeVariant; label: string }> = {
  active: { variant: 'success', label: 'Active' },
  draft: { variant: 'neutral', label: 'Draft' },
  sold: { variant: 'info', label: 'Sold Out' },
  archived: { variant: 'danger', label: 'Archived' },
};

const AdminModeration: React.FC = () => {
  useSEO({
    title: 'Catalog & Content Moderation | Farmket Admin',
    description:
      'Manage marketplace categories and moderate community posts, comments, and product reviews.',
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
          message: extractApiErrorMessage(err, 'Failed to load marketplace categories.'),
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
          message: extractApiErrorMessage(err, 'Failed to load posts moderation queue.'),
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
          message: extractApiErrorMessage(err, 'Failed to load comments moderation queue.'),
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
          message: extractApiErrorMessage(err, 'Failed to load reviews moderation queue.'),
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
      setCatFormError('Category name must be at least 2 characters.');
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
        toast.success(`Category "${trimmedName}" created.`);
      } else {
        await adminModerationService.updateCategory(catModal.category.slug, {
          name: trimmedName,
          description: catDescInput.trim(),
          image: catImageFile,
        });
        toast.success(`Category "${trimmedName}" updated.`);
      }
      setCatModal(null);
      setCatImageFile(null);
      reloadCategories();
    } catch (err) {
      setCatFormError(extractApiErrorMessage(err, 'Could not save category.'));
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
      setModError('Please enter a moderation reason of at least 5 characters.');
      return;
    }

    setModSubmitting(true);
    setModError(null);
    try {
      if (modModal.type === 'deactivate_category') {
        await adminModerationService.deactivateCategory(modModal.category.slug, trimmed);
        toast.success(`Deactivated "${modModal.category.name}". Linked products remain preserved.`);
        reloadCategories();
      } else if (modModal.type === 'activate_category') {
        await adminModerationService.activateCategory(modModal.category.slug, trimmed);
        toast.success(`Restored "${modModal.category.name}" to active catalog.`);
        reloadCategories();
      } else if (modModal.type === 'archive_post') {
        await adminModerationService.moderatePost(modModal.post.id, 'archive', trimmed);
        toast.success('Post archived and recorded in AdminAuditLog.');
        reloadPosts();
      } else if (modModal.type === 'restore_post') {
        await adminModerationService.moderatePost(modModal.post.id, 'restore', trimmed);
        toast.success('Post restored to active status.');
        reloadPosts();
      } else if (modModal.type === 'remove_comment') {
        await adminModerationService.removeComment(modModal.comment.id, trimmed);
        toast.success('Comment removed and recorded in AdminAuditLog.');
        reloadComments();
      } else if (modModal.type === 'remove_review') {
        await adminModerationService.removeReview(modModal.review.id, trimmed);
        toast.success('Product review removed and recorded in AdminAuditLog.');
        reloadReviews();
      }
      setModModal(null);
      setReasonInput('');
    } catch (err) {
      setModError(extractApiErrorMessage(err, 'Moderation action failed.'));
    } finally {
      setModSubmitting(false);
    }
  };

  const categoryColumns = useMemo<ColumnDef<Category>[]>(
    () => [
      {
        key: 'name',
        header: 'Category',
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
        header: 'Description',
        render: (row) => (
          <p className="type-body-small text-on-surface-variant m-0 max-w-[280px] line-clamp-2">
            {row.description || '—'}
          </p>
        ),
      },
      {
        key: 'product_count',
        header: 'Linked Products',
        align: 'right',
        render: (row) => (
          <span className="type-label text-on-surface tabular-nums">
            {row.product_count ?? 0}
          </span>
        ),
      },
      {
        key: 'is_active',
        header: 'Status',
        render: (row) => (
          <Badge variant={row.is_active ? 'success' : 'pending'} size="sm">
            {row.is_active ? 'Active' : 'Inactive'}
          </Badge>
        ),
      },
      {
        key: 'actions',
        header: 'Actions',
        align: 'right',
        render: (row) => (
          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => openCategoryForm({ mode: 'edit', category: row })}
            >
              Edit
            </Button>
            {row.is_active ? (
              <Button
                type="button"
                size="sm"
                variant="danger"
                onClick={() => openReasonModal({ type: 'deactivate_category', category: row })}
              >
                Deactivate
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                variant="tonal"
                onClick={() => openReasonModal({ type: 'activate_category', category: row })}
              >
                Restore
              </Button>
            )}
          </div>
        ),
      },
    ],
    []
  );

  const postColumns = useMemo<ColumnDef<Post>[]>(
    () => [
      {
        key: 'title',
        header: 'Post & Content',
        render: (row) => (
          <div className="min-w-0 max-w-[320px]">
            <div className="type-label text-on-surface truncate">
              {row.title || 'Untitled Update'}
            </div>
            <p className="type-caption text-on-surface-variant m-0 line-clamp-2">
              {row.description || '—'}
            </p>
          </div>
        ),
      },
      {
        key: 'farmer',
        header: 'Author',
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
        header: 'Engagement',
        render: (row) => (
          <span className="type-caption text-on-surface-variant tabular-nums">
            {row.likes_count} likes · {row.comments_count} comments
          </span>
        ),
      },
      {
        key: 'status',
        header: 'Lifecycle',
        render: (row) => {
          const postStatus = row.status ?? 'active';
          const meta = POST_STATUS_BADGE_MAP[postStatus] ?? {
            variant: 'neutral' as BadgeVariant,
            label: postStatus,
          };
          return (
            <Badge variant={meta.variant} size="sm">
              {meta.label}
            </Badge>
          );
        },
      },
      {
        key: 'actions',
        header: 'Moderation',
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
                Archive
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                variant="tonal"
                onClick={() => openReasonModal({ type: 'restore_post', post: row })}
              >
                Restore Active
              </Button>
            )}
          </div>
        ),
      },
    ],
    []
  );

  const commentColumns = useMemo<ColumnDef<AdminCommentModerationItem>[]>(
    () => [
      {
        key: 'content',
        header: 'Comment',
        render: (row) => (
          <div className="min-w-0 max-w-[340px]">
            <p className="type-body-small text-on-surface m-0 line-clamp-2 break-words">
              {row.content}
            </p>
            <span className="type-caption text-on-surface-variant">
              On post #{row.post} ({row.post_title || 'Post'})
              {row.parent ? ` · Reply to #${row.parent}` : ''}
            </span>
          </div>
        ),
      },
      {
        key: 'user',
        header: 'Author',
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
        header: 'Posted',
        render: (row) => (
          <span className="type-caption text-on-surface-variant whitespace-nowrap">
            {formatDate(row.created_at)}
          </span>
        ),
      },
      {
        key: 'actions',
        header: 'Moderation',
        align: 'right',
        render: (row) => (
          <Button
            type="button"
            size="sm"
            variant="danger"
            onClick={() => openReasonModal({ type: 'remove_comment', comment: row })}
          >
            Remove
          </Button>
        ),
      },
    ],
    []
  );

  const reviewColumns = useMemo<ColumnDef<AdminReviewModerationItem>[]>(
    () => [
      {
        key: 'product',
        header: 'Product & Rating',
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
        header: 'Review Comment',
        render: (row) => (
          <p className="type-body-small text-on-surface m-0 max-w-[320px] line-clamp-3 break-words">
            {row.comment}
          </p>
        ),
      },
      {
        key: 'buyer',
        header: 'Buyer',
        render: (row) => (
          <div>
            <div className="type-body-small text-on-surface">@{row.buyer_username}</div>
            <div className="type-caption text-on-surface-variant">{row.buyer_email}</div>
          </div>
        ),
      },
      {
        key: 'created_at',
        header: 'Date',
        render: (row) => (
          <span className="type-caption text-on-surface-variant whitespace-nowrap">
            {formatDate(row.created_at)}
          </span>
        ),
      },
      {
        key: 'actions',
        header: 'Moderation',
        align: 'right',
        render: (row) => (
          <Button
            type="button"
            size="sm"
            variant="danger"
            onClick={() => openReasonModal({ type: 'remove_review', review: row })}
          >
            Remove
          </Button>
        ),
      },
    ],
    []
  );

  const modModalTitle =
    modModal?.type === 'deactivate_category'
      ? `Deactivate Category "${modModal.category.name}"`
      : modModal?.type === 'activate_category'
      ? `Restore Category "${modModal.category.name}"`
      : modModal?.type === 'archive_post'
      ? 'Archive Community Post'
      : modModal?.type === 'restore_post'
      ? 'Restore Post to Active'
      : modModal?.type === 'remove_comment'
      ? 'Remove Community Comment'
      : modModal?.type === 'remove_review'
      ? 'Remove Product Review'
      : '';

  return (
    <WorkspacePage gap="md">
      <AdminAnalyticsNav />

      <PageHeader
        title="Catalog & Content Moderation"
        description="Manage produce categories without breaking product links and moderate posts, comments, and product reviews with immutable audit logging."
        badge={
          <Badge variant="brand" size="sm" icon={<AppIcon name="layers" size="xs" />}>
            Web Admin Portal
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
              New Category
            </Button>
          ) : undefined
        }
        backLink={{ to: '/dashboard/admin/executive', label: 'Executive Overview' }}
      />

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as ModerationTab)}>
        <TabsList aria-label="Moderation sections">
          <TabsTrigger value="categories">Categories</TabsTrigger>
          <TabsTrigger value="posts">Posts</TabsTrigger>
          <TabsTrigger value="comments">Comments</TabsTrigger>
          <TabsTrigger value="reviews">Product Reviews</TabsTrigger>
          <TabsTrigger value="mandi">Mandi Benchmarks</TabsTrigger>
        </TabsList>

        <TabsContent value="categories" className="pt-[var(--space-4)] space-y-4">
          <Alert variant="info" title="Non-Destructive Category Lifecycle">
            Categories are soft-deactivated so existing products preserve their category links and historical records remain intact.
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
                      placeholder="Search category name, slug, or description..."
                      leftElement={<AppIcon name="search" size="sm" />}
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <Select
                      aria-label="Filter category status"
                      value={catActiveFilter}
                      onChange={(e) => {
                        setCatPage(1);
                        setCatActiveFilter(e.target.value);
                      }}
                      options={[
                        { label: 'All Categories', value: '' },
                        { label: 'Active Only', value: 'true' },
                        { label: 'Inactive Only', value: 'false' },
                      ]}
                    />
                    <Button type="button" variant="ghost" size="sm" onClick={reloadCategories}>
                      Refresh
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
                title: 'No categories found',
                description: 'Create a produce category or adjust your active/inactive filter.',
              }}
              renderMobileCard={(row) => (
                <div className="p-4 rounded-[var(--radius-card)] bg-surface-container border border-outline-variant space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="type-label text-on-surface">{row.name}</div>
                      <div className="type-caption text-on-surface-variant">
                        /{row.slug} · {row.product_count ?? 0} products
                      </div>
                    </div>
                    <Badge variant={row.is_active ? 'success' : 'pending'} size="sm">
                      {row.is_active ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openCategoryForm({ mode: 'edit', category: row })}
                    >
                      Edit
                    </Button>
                    {row.is_active ? (
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => openReasonModal({ type: 'deactivate_category', category: row })}
                      >
                        Deactivate
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="tonal"
                        onClick={() => openReasonModal({ type: 'activate_category', category: row })}
                      >
                        Restore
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
                      placeholder="Search post title, content, or farmer..."
                      leftElement={<AppIcon name="search" size="sm" />}
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <Select
                      aria-label="Filter post lifecycle status"
                      value={postStatusFilter}
                      onChange={(e) => {
                        setPostPage(1);
                        setPostStatusFilter(e.target.value);
                      }}
                      options={[
                        { label: 'All Statuses', value: '' },
                        { label: 'Active', value: 'active' },
                        { label: 'Draft', value: 'draft' },
                        { label: 'Sold Out', value: 'sold' },
                        { label: 'Archived', value: 'archived' },
                      ]}
                    />
                    <Button type="button" variant="ghost" size="sm" onClick={reloadPosts}>
                      Refresh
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
                title: 'No posts matched',
                description: 'Try clearing status or search filters.',
              }}
              renderMobileCard={(row) => {
                const postStatus = row.status ?? 'active';
                const meta = POST_STATUS_BADGE_MAP[postStatus] ?? {
                  variant: 'neutral' as BadgeVariant,
                  label: postStatus,
                };
                return (
                  <div className="p-4 rounded-[var(--radius-card)] bg-surface-container border border-outline-variant space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="type-label text-on-surface">
                        {row.title || 'Untitled Post'}
                      </div>
                      <Badge variant={meta.variant} size="sm">
                        {meta.label}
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
                          Archive
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="tonal"
                          onClick={() => openReasonModal({ type: 'restore_post', post: row })}
                        >
                          Restore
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
                      placeholder="Search comment text, author, or post title..."
                      leftElement={<AppIcon name="search" size="sm" />}
                    />
                  </div>
                  <Button type="button" variant="ghost" size="sm" onClick={reloadComments}>
                    Refresh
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
                title: 'No comments found',
                description: 'No community comments matched your search.',
              }}
              renderMobileCard={(row) => (
                <div className="p-4 rounded-[var(--radius-card)] bg-surface-container border border-outline-variant space-y-2">
                  <div className="type-body-small text-on-surface">{row.content}</div>
                  <div className="type-caption text-on-surface-variant">
                    @{row.user?.username} · Post #{row.post}
                  </div>
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => openReasonModal({ type: 'remove_comment', comment: row })}
                  >
                    Remove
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
                      placeholder="Search review comment, product, or buyer..."
                      leftElement={<AppIcon name="search" size="sm" />}
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <Select
                      aria-label="Filter review rating"
                      value={reviewRatingFilter}
                      onChange={(e) => {
                        setReviewPage(1);
                        setReviewRatingFilter(e.target.value);
                      }}
                      options={[
                        { label: 'All Ratings', value: '' },
                        { label: '1 Star', value: '1' },
                        { label: '2 Stars', value: '2' },
                        { label: '3 Stars', value: '3' },
                        { label: '4 Stars', value: '4' },
                        { label: '5 Stars', value: '5' },
                      ]}
                    />
                    <Button type="button" variant="ghost" size="sm" onClick={reloadReviews}>
                      Refresh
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
                title: 'No product reviews found',
                description: 'Adjust rating or search filters to view product reviews.',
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
                    Remove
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
        title={catModal?.mode === 'edit' ? `Edit Category "${catModal.category.name}"` : 'Create Produce Category'}
        size="md"
      >
        <form onSubmit={handleSaveCategory} className="space-y-4">
          {catFormError && <Alert variant="danger">{catFormError}</Alert>}
          <Input
            label="Category Name"
            value={catNameInput}
            onChange={(e) => setCatNameInput(e.target.value)}
            placeholder="e.g., Seasonal Berries"
            required
          />
          <Textarea
            label="Description (Optional)"
            rows={3}
            value={catDescInput}
            onChange={(e) => setCatDescInput(e.target.value)}
            placeholder="Describe produce items grouped under this category..."
          />
          <div className="space-y-1.5">
            <label className="type-label text-on-surface block">
              Category Image (Optional, JPG/PNG/WebP max 5 MB)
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
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={catSubmitting} disabled={catSubmitting}>
              {catModal?.mode === 'edit' ? 'Save Changes' : 'Create Category'}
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
            label={requiresMandatoryReason ? 'Audit Reason (Required, min 5 characters)' : 'Audit Reason (Optional)'}
            rows={3}
            value={reasonInput}
            onChange={(e) => setReasonInput(e.target.value)}
            placeholder="Record the operational or policy basis for this moderation action..."
          />
          <div className="flex items-center justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" disabled={modSubmitting} onClick={closeReasonModal}>
              Cancel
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
              Confirm
            </Button>
          </div>
        </form>
      </Modal>
    </WorkspacePage>
  );
};

export default AdminModeration;
