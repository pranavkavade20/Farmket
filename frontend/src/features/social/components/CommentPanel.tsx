import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useGetCommentsQuery, useAddCommentMutation } from '../api/socialApi';
import { useAppSelector } from '@/app/hooks';
import {
  AppIcon,
  Avatar,
  Button,
  EmptyState,
  ErrorState,
  IconButton,
  Input,
  Sheet,
} from '@/components/ui';
import { useI18n } from '@/i18n/I18nContext';
import { formatRelativeTime } from '@/lib/utils/format';
import { resolveMediaUrl } from '@/lib/utils/media';
import { toast } from 'sonner';

interface CommentPanelProps {
  postId: number | null;
  isOpen: boolean;
  onClose: () => void;
  isInline?: boolean;
}

interface CommentType {
  id: number | string;
  user?: {
    id?: number;
    first_name?: string;
    last_name?: string;
    username?: string;
    profile_picture?: string;
  };
  created_at: string;
  content: string;
}

export const CommentPanel: React.FC<CommentPanelProps> = ({
  postId,
  isOpen,
  onClose,
  isInline = false,
}) => {
  const { t, locale } = useI18n();
  const navigate = useNavigate();
  const { user: currentUser } = useAppSelector((state) => state.auth);
  const {
    data: comments,
    isLoading,
    isError,
    refetch,
  } = useGetCommentsQuery(postId as number, {
    skip: !isOpen || postId === null,
  });
  const [addComment, { isLoading: isAdding }] = useAddCommentMutation();
  const [commentText, setCommentText] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  // Focus input on open when signed in
  useEffect(() => {
    if (!isOpen || !currentUser) return;
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 200);
    return () => window.clearTimeout(timer);
  }, [isOpen, currentUser]);

  const promptSignIn = (messageKey: string) => {
    toast.error(t(messageKey), {
      action: {
        label: t('auth.signInBtn'),
        onClick: () => navigate('/login'),
      },
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      promptSignIn('comments.signInToComment');
      return;
    }
    const trimmed = commentText.trim();
    if (!trimmed || postId === null || isAdding) return;

    try {
      await addComment({ post: postId, content: trimmed }).unwrap();
      setCommentText('');
      toast.success(t('comments.addedToast'));
    } catch {
      toast.error(t('comments.addErrorToast'));
    }
  };

  const renderComment = (comment: CommentType) => {
    const authorName =
      `${comment.user?.first_name || ''} ${comment.user?.last_name || ''}`.trim() ||
      comment.user?.username ||
      t('comments.memberFallback');
    const initials = authorName.charAt(0).toUpperCase();
    const profilePic = resolveMediaUrl(comment.user?.profile_picture);

    return (
      <div
        key={comment.id}
        className="flex gap-[var(--space-3)] mb-[var(--space-5)] group"
      >
        <Avatar
          src={profilePic ?? undefined}
          alt={authorName}
          fallback={initials}
          size="sm"
        />

        <div className="flex-1 min-w-0">
          <div className="bg-surface rounded-[var(--radius-panel)] p-[var(--space-3)] border border-outline-variant">
            <div className="flex items-baseline justify-between gap-[var(--space-2)] mb-[var(--space-1)]">
              <span className="type-label text-on-surface truncate">
                {authorName}
              </span>
              <span className="type-caption text-on-surface-variant shrink-0 tabular-nums">
                {formatRelativeTime(comment.created_at, { locale, t })}
              </span>
            </div>
            <p className="type-body text-on-surface-variant whitespace-pre-wrap break-words m-0">
              {comment.content}
            </p>
          </div>

          <div className="flex items-center gap-[var(--space-3)] mt-[var(--space-1)] ml-[var(--space-1)]">
            <button
              type="button"
              onClick={() => {
                if (!currentUser) {
                  promptSignIn('comments.signInToReply');
                  return;
                }
                const mentionHandle =
                  comment.user?.username || comment.user?.first_name || '';
                if (mentionHandle) {
                  setCommentText(`@${mentionHandle} `);
                }
                inputRef.current?.focus();
              }}
              className="relative inline-flex items-center gap-[var(--space-1)] min-h-8 px-[var(--space-2)] rounded-[var(--radius-button)] type-caption font-medium text-on-surface-variant hover:text-primary transition-colors state focus-ring touch-target cursor-pointer"
            >
              <AppIcon name="corner-down-right" size="xs" />
              <span>{t('comments.reply')}</span>
            </button>
          </div>
        </div>
      </div>
    );
  };

  const commentCount = comments?.length ?? 0;

  const commentHeader = (
    <div className="flex items-center gap-[var(--space-3)] min-w-0">
      <div
        className="h-10 w-10 rounded-[var(--radius-chip)] bg-primary-container text-on-primary-container flex items-center justify-center shrink-0"
        aria-hidden="true"
      >
        <AppIcon name="chat" size="nav" />
      </div>
      <div className="min-w-0">
        <h3 className="type-title text-on-surface m-0">{t('comments.title')}</h3>
        <span className="type-caption text-on-surface-variant tabular-nums">
          {t('comments.count', { count: commentCount })}
        </span>
      </div>
    </div>
  );

  const commentList = isLoading ? (
    <div className="flex flex-col items-center justify-center py-[var(--space-12)] gap-[var(--space-2)]">
      <AppIcon
        name="loader"
        size="xl"
        className="text-primary"
      />
      <p className="type-caption text-on-surface-variant m-0">
        {t('comments.loading')}
      </p>
    </div>
  ) : isError ? (
    <ErrorState
      size="sm"
      tone="error"
      title={t('comments.loadErrorTitle')}
      description={t('comments.loadErrorDesc')}
      retryLabel={t('common.tryAgain')}
      onRetry={() => refetch()}
    />
  ) : comments && comments.length > 0 ? (
    <div className="flex flex-col">{comments.map(renderComment)}</div>
  ) : (
    <EmptyState
      size="sm"
      icon={<AppIcon name="chat" size="xl" />}
      title={t('comments.emptyTitle')}
      description={t('comments.emptyDesc')}
    />
  );

  const currentUserInitial = (
    currentUser?.first_name ||
    currentUser?.username ||
    'U'
  )
    .charAt(0)
    .toUpperCase();
  const currentUserAvatarUrl = resolveMediaUrl(currentUser?.profile_picture);

  const commentForm = currentUser ? (
    <form
      onSubmit={handleSubmit}
      className="flex items-center gap-[var(--space-2)] w-full"
    >
      <Avatar
        src={currentUserAvatarUrl ?? undefined}
        alt={currentUser.username || 'Account avatar'}
        fallback={currentUserInitial}
        size="sm"
      />
      <div className="flex-1 min-w-0">
        <Input
          ref={inputRef}
          data-autofocus
          type="text"
          inputSize="sm"
          value={commentText}
          onChange={(e) => setCommentText(e.target.value)}
          placeholder={t('comments.writePlaceholder')}
          aria-label={t('comments.writeAria')}
          className="bg-surface-container"
        />
      </div>
      <Button
        type="submit"
        variant="primary"
        size="icon"
        disabled={!commentText.trim() || isAdding}
        isLoading={isAdding}
        title={t('comments.sendAria')}
        aria-label={t('comments.sendAria')}
        className="shrink-0"
      >
        <AppIcon name="send" size="sm" />
      </Button>
    </form>
  ) : (
    <div className="flex items-center justify-between gap-[var(--space-3)] w-full">
      <p className="type-caption text-on-surface-variant m-0">
        {t('comments.signInPrompt')}
      </p>
      <Button
        type="button"
        variant="primary"
        size="sm"
        onClick={() => navigate('/login')}
      >
        {t('auth.signInBtn')}
      </Button>
    </div>
  );

  if (isInline) {
    if (!isOpen) return null;
    return (
      <section
        aria-label={t('comments.title')}
        className="w-full h-full bg-surface-container text-on-surface border border-outline-variant rounded-[var(--radius-card)] overflow-hidden flex flex-col"
      >
        <div className="flex items-center justify-between px-[var(--space-5)] min-[600px]:px-[var(--space-6)] py-[var(--space-4)] border-b border-outline-variant bg-surface-container shrink-0">
          {commentHeader}
          <IconButton
            icon="close"
            label={t('comments.closeAria')}
            onClick={onClose}
            className="-mr-2 shrink-0"
          />
        </div>
        <div className="flex-1 overflow-y-auto p-[var(--space-4)] min-[600px]:p-[var(--space-6)] custom-scrollbar">
          {commentList}
        </div>
        <div className="p-[var(--space-3)] min-[600px]:p-[var(--space-4)] border-t border-outline-variant bg-surface shrink-0">
          {commentForm}
        </div>
      </section>
    );
  }

  return (
    <Sheet
      isOpen={isOpen}
      onClose={onClose}
      side="right"
      size="sm"
      ariaLabel={t('comments.title')}
      className="bg-surface-container text-on-surface"
      headerClassName="bg-surface-container"
      bodyClassName="p-[var(--space-4)] min-[600px]:p-[var(--space-6)]"
      footerClassName="p-[var(--space-3)] min-[600px]:p-[var(--space-4)] bg-surface"
      header={commentHeader}
      footer={commentForm}
    >
      {commentList}
    </Sheet>
  );
};
