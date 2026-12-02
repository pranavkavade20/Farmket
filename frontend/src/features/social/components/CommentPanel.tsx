import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useGetCommentsQuery, useAddCommentMutation } from '../api/socialApi';
import { useAppSelector } from '@/app/hooks';
import {
  Avatar,
  Button,
  EmptyState,
  ErrorState,
  Icon,
  IconButton,
  Input,
  Sheet,
} from '@/components/ui';
import { formatNumber, formatRelativeTime } from '@/lib/utils/format';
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

  const promptSignIn = (actionLabel: string) => {
    toast.error(`Please sign in to ${actionLabel}.`, {
      action: {
        label: 'Sign In',
        onClick: () => navigate('/login'),
      },
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      promptSignIn('post comments');
      return;
    }
    const trimmed = commentText.trim();
    if (!trimmed || postId === null || isAdding) return;

    try {
      await addComment({ post: postId, content: trimmed }).unwrap();
      setCommentText('');
      toast.success('Comment added');
    } catch {
      toast.error('Failed to post comment. Please try again.');
    }
  };

  const renderComment = (comment: CommentType) => {
    const authorName =
      `${comment.user?.first_name || ''} ${comment.user?.last_name || ''}`.trim() ||
      comment.user?.username ||
      'Community Member';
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
                {formatRelativeTime(comment.created_at)}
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
                  promptSignIn('reply to comments');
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
              <Icon name="subdirectory_arrow_right" className="w-3.5 h-3.5" />
              <span>Reply</span>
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
        <Icon name="chat" size="sm" />
      </div>
      <div className="min-w-0">
        <h3 className="type-title text-on-surface m-0">Comments</h3>
        <span className="type-caption text-on-surface-variant tabular-nums">
          {formatNumber(commentCount, 0)} {commentCount === 1 ? 'comment' : 'comments'}
        </span>
      </div>
    </div>
  );

  const commentList = isLoading ? (
    <div className="flex flex-col items-center justify-center py-[var(--space-12)] gap-[var(--space-2)]">
      <Icon
        name="progress_activity"
        className="w-7 h-7 animate-spin motion-reduce:animate-none text-primary"
      />
      <p className="type-caption text-on-surface-variant m-0">
        Loading comments...
      </p>
    </div>
  ) : isError ? (
    <ErrorState
      size="sm"
      tone="error"
      title="Could Not Load Comments"
      description="Something interrupted loading comments for this post."
      retryLabel="Try Again"
      onRetry={() => refetch()}
    />
  ) : comments && comments.length > 0 ? (
    <div className="flex flex-col">{comments.map(renderComment)}</div>
  ) : (
    <EmptyState
      size="sm"
      icon={<Icon name="chat" className="w-10 h-10" />}
      title="No comments yet"
      description="Be the first to share your thoughts or ask the farmer about this harvest."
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
          placeholder="Write a comment..."
          aria-label="Write a comment"
          className="bg-surface-container"
        />
      </div>
      <Button
        type="submit"
        variant="primary"
        size="icon"
        disabled={!commentText.trim() || isAdding}
        isLoading={isAdding}
        title="Send comment"
        aria-label="Send comment"
        className="shrink-0"
      >
        <Icon name="send" size="sm" />
      </Button>
    </form>
  ) : (
    <div className="flex items-center justify-between gap-[var(--space-3)] w-full">
      <p className="type-caption text-on-surface-variant m-0">
        Sign in to join the conversation.
      </p>
      <Button
        type="button"
        variant="primary"
        size="sm"
        onClick={() => navigate('/login')}
      >
        Sign In
      </Button>
    </div>
  );

  if (isInline) {
    if (!isOpen) return null;
    return (
      <section
        aria-label="Comments"
        className="w-full h-full bg-surface-container text-on-surface border border-outline-variant rounded-[var(--radius-card)] overflow-hidden flex flex-col"
      >
        <div className="flex items-center justify-between px-[var(--space-5)] min-[600px]:px-[var(--space-6)] py-[var(--space-4)] border-b border-outline-variant bg-surface-container shrink-0">
          {commentHeader}
          <IconButton
            icon="close"
            label="Close comments"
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
      ariaLabel="Comments"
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
