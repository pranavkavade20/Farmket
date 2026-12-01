import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { useGetCommentsQuery, useAddCommentMutation } from '../api/socialApi';
import { useAppSelector } from '@/app/hooks';
import { Icon, IconButton } from '@/components/ui';
import { MEDIA_BASE_URL } from '@/config/env';
import { cn } from '@/lib/utils/cn';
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

const resolveProfilePic = (url?: string) => {
  if (!url) return null;
  if (url.startsWith('http')) return url;
  return `${MEDIA_BASE_URL}${url}`;
};

export const CommentPanel: React.FC<CommentPanelProps> = ({
  postId,
  isOpen,
  onClose,
  isInline = false,
}) => {
  const { user: currentUser } = useAppSelector((state) => state.auth);
  const prefersReducedMotion = useReducedMotion();
  const { data: comments, isLoading } = useGetCommentsQuery(postId as number, {
    skip: !isOpen || postId === null,
  });
  const [addComment, { isLoading: isAdding }] = useAddCommentMutation();
  const [commentText, setCommentText] = useState('');
  const [likedComments, setLikedComments] = useState<Set<number | string>>(new Set());
  const inputRef = useRef<HTMLInputElement>(null);

  // Focus input on open
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        inputRef.current?.focus();
      }, 200);
    }
  }, [isOpen]);

  // Handle ESC key to close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Lock body scroll when drawer is open
  useEffect(() => {
    if (isOpen) {
      const isMobile = window.innerWidth < 600;
      if (!isInline || isMobile) {
        document.body.style.overflow = 'hidden';
      }
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, isInline]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = commentText.trim();
    if (!trimmed || postId === null || isAdding) return;

    try {
      await addComment({ post: postId, content: trimmed }).unwrap();
      setCommentText('');
      toast.success('Comment added');
    } catch (error) {
      console.error('Failed to add comment', error);
      toast.error('Failed to post comment. Please try again.');
    }
  };

  const toggleCommentLike = (commentId: number | string) => {
    setLikedComments((prev) => {
      const next = new Set(prev);
      if (next.has(commentId)) {
        next.delete(commentId);
      } else {
        next.add(commentId);
      }
      return next;
    });
  };

  const renderComment = (comment: CommentType) => {
    const isLiked = likedComments.has(comment.id);
    const authorName =
      comment.user?.first_name || comment.user?.username || 'Community Member';
    const initials = authorName.charAt(0).toUpperCase();
    const profilePic = resolveProfilePic(comment.user?.profile_picture);

    return (
      <div key={comment.id} className="flex gap-[var(--space-3)] mb-[var(--space-5)] group">
        {/* Avatar */}
        <div className="h-8 w-8 rounded-full bg-primary-container border border-outline-variant shrink-0 flex items-center justify-center text-on-primary-container [font:var(--type-caption)] font-semibold overflow-hidden">
          {profilePic ? (
            <img src={profilePic} alt={authorName} className="h-full w-full object-cover" />
          ) : (
            <span>{initials}</span>
          )}
        </div>

        {/* Bubble */}
        <div className="flex-1 min-w-0">
          <div className="bg-surface rounded-[var(--radius-panel)] p-[var(--space-3)] border border-outline-variant">
            <div className="flex items-baseline justify-between gap-[var(--space-2)] mb-[var(--space-1)]">
              <span className="[font:var(--type-label)] text-on-surface truncate">
                {authorName}
              </span>
              <span className="[font:var(--type-caption)] text-on-surface-variant shrink-0">
                {new Date(comment.created_at).toLocaleDateString('en-IN', {
                  month: 'short',
                  day: 'numeric',
                })}
              </span>
            </div>
            <p className="[font:var(--type-body)] text-on-surface-variant whitespace-pre-wrap break-words m-0">
              {comment.content}
            </p>
          </div>

          {/* Comment micro-actions */}
          <div className="flex items-center gap-[var(--space-3)] mt-[var(--space-1)] ml-[var(--space-1)]">
            <button
              type="button"
              onClick={() => toggleCommentLike(comment.id)}
              aria-pressed={isLiked}
              className={cn(
                'relative inline-flex items-center gap-[var(--space-1)] min-h-8 px-[var(--space-2)] rounded-[var(--radius-button)] [font:var(--type-caption)] font-medium transition-colors state focus-ring touch-target cursor-pointer',
                isLiked ? 'text-error' : 'text-on-surface-variant hover:text-error'
              )}
            >
              <Icon name="favorite" filled={isLiked} className="w-3.5 h-3.5" />
              <span>{isLiked ? 'Liked' : 'Like'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setCommentText(`@${comment.user?.username || ''} `);
                inputRef.current?.focus();
              }}
              className="relative inline-flex items-center gap-[var(--space-1)] min-h-8 px-[var(--space-2)] rounded-[var(--radius-button)] [font:var(--type-caption)] font-medium text-on-surface-variant hover:text-primary transition-colors state focus-ring touch-target cursor-pointer"
            >
              <Icon name="subdirectory_arrow_right" className="w-3.5 h-3.5" />
              <span>Reply</span>
            </button>
          </div>
        </div>
      </div>
    );
  };

  const panelClasses = isInline
    ? 'fixed inset-x-0 bottom-0 z-[70] h-[85dvh] rounded-t-[var(--radius-sheet)] min-[600px]:relative min-[600px]:inset-auto min-[600px]:h-full min-[600px]:w-full min-[600px]:rounded-[var(--radius-card)] min-[600px]:z-10 bg-surface-container text-on-surface shadow-e3 min-[600px]:shadow-none border-t min-[600px]:border border-outline-variant overflow-hidden flex flex-col'
    : 'fixed inset-x-0 bottom-0 min-[600px]:inset-x-auto min-[600px]:right-0 min-[600px]:top-0 min-[600px]:bottom-0 min-[600px]:w-[420px] min-[840px]:w-[460px] h-[85dvh] min-[600px]:h-full bg-surface-container text-on-surface shadow-e3 z-[70] flex flex-col rounded-t-[var(--radius-sheet)] min-[600px]:rounded-l-[var(--radius-dialog)] min-[600px]:rounded-tr-none overflow-hidden border-t min-[600px]:border-t-0 min-[600px]:border-l border-outline-variant';

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Scrim Backdrop */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.18 }}
            onClick={onClose}
            className={cn(
              'fixed inset-0 bg-scrim z-[60]',
              isInline && 'min-[600px]:hidden'
            )}
            aria-hidden="true"
          />

          {/* Drawer / Sheet Container */}
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Comments"
            initial={prefersReducedMotion ? false : { y: '100%', opacity: 1, x: 0 }}
            animate={{ y: 0, opacity: 1, x: 0 }}
            exit={prefersReducedMotion ? undefined : { y: '100%', opacity: 1, x: 0 }}
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { type: 'spring', damping: 28, stiffness: 260 }
            }
            className={panelClasses}
          >
            {/* Mobile Drag Handle */}
            <div
              className="min-[600px]:hidden flex justify-center pt-[var(--space-3)] pb-[var(--space-1)] w-full cursor-pointer shrink-0"
              onClick={onClose}
              aria-hidden="true"
            >
              <div className="w-8 h-1 rounded-full bg-[color-mix(in_srgb,var(--color-on-surface-variant)_40%,transparent)]" />
            </div>

            {/* Header */}
            <div className="flex items-center justify-between px-[var(--space-5)] min-[600px]:px-[var(--space-6)] py-[var(--space-4)] border-b border-outline-variant sticky top-0 bg-surface-container z-10 shrink-0">
              <div className="flex items-center gap-[var(--space-3)] min-w-0">
                <div
                  className="h-10 w-10 rounded-[var(--radius-chip)] bg-primary-container text-on-primary-container flex items-center justify-center shrink-0"
                  aria-hidden="true"
                >
                  <Icon name="chat" size="sm" />
                </div>
                <div className="min-w-0">
                  <h3 className="[font:var(--type-title)] text-on-surface m-0">Comments</h3>
                  <span className="[font:var(--type-caption)] text-on-surface-variant tabular-nums">
                    {comments?.length ?? 0} {comments?.length === 1 ? 'thought' : 'thoughts'}
                  </span>
                </div>
              </div>

              <IconButton
                icon="close"
                label="Close comments"
                onClick={onClose}
                className="-mr-2 shrink-0"
              />
            </div>

            {/* Comment List */}
            <div className="flex-1 overflow-y-auto p-[var(--space-4)] min-[600px]:p-[var(--space-6)] custom-scrollbar">
              {isLoading ? (
                <div className="flex flex-col items-center justify-center py-[var(--space-12)] gap-[var(--space-2)]">
                  <Icon
                    name="progress_activity"
                    className="w-7 h-7 animate-spin motion-reduce:animate-none text-primary"
                  />
                  <p className="[font:var(--type-caption)] text-on-surface-variant m-0">
                    Loading comments...
                  </p>
                </div>
              ) : comments && comments.length > 0 ? (
                <div className="flex flex-col">{comments.map(renderComment)}</div>
              ) : (
                <div className="flex flex-col items-center justify-center h-full py-[var(--space-12)] text-center gap-[var(--space-3)]">
                  <div className="w-14 h-14 bg-surface rounded-[var(--radius-panel)] flex items-center justify-center border border-outline-variant text-on-surface-variant">
                    <Icon name="chat" />
                  </div>
                  <div>
                    <p className="[font:var(--type-label)] text-on-surface m-0">No comments yet</p>
                    <p className="[font:var(--type-caption)] text-on-surface-variant max-w-[220px] mt-1 mb-0">
                      Be the first to share your thoughts or ask the farmer about this harvest!
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Comment Input Form */}
            <div className="p-[var(--space-3)] min-[600px]:p-[var(--space-4)] border-t border-outline-variant bg-surface sticky bottom-0 z-10 shrink-0">
              <form onSubmit={handleSubmit} className="flex items-center gap-[var(--space-2)]">
                {currentUser && (
                  <div
                    className="h-8 w-8 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center [font:var(--type-caption)] font-semibold border border-outline-variant shrink-0"
                    aria-hidden="true"
                  >
                    {(currentUser.first_name || currentUser.username || 'U').charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="flex-1 relative">
                  <input
                    ref={inputRef}
                    type="text"
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder="Write a comment..."
                    aria-label="Write a comment"
                    className="w-full h-[var(--size-field-h)] bg-surface-container border border-outline rounded-[var(--radius-input)] pl-[var(--space-4)] pr-14 [font:var(--type-body)] text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-colors"
                  />
                  <div className="absolute right-1.5 top-1/2 -translate-y-1/2">
                    <button
                      type="submit"
                      disabled={!commentText.trim() || isAdding}
                      className="relative h-9 w-9 rounded-[var(--radius-button)] bg-primary text-on-primary inline-grid place-items-center state focus-ring cursor-pointer disabled:bg-[color-mix(in_srgb,var(--color-on-surface)_12%,transparent)] disabled:text-[color-mix(in_srgb,var(--color-on-surface)_38%,transparent)] disabled:pointer-events-none"
                      title="Send comment"
                      aria-label="Send comment"
                    >
                      {isAdding ? (
                        <Icon
                          name="progress_activity"
                          size="sm"
                          className="animate-spin motion-reduce:animate-none"
                        />
                      ) : (
                        <Icon name="send" size="sm" />
                      )}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
