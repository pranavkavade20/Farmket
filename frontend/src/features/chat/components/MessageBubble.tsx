import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { cn } from '@/lib/utils/cn';
import type { ChatMessage } from '@/features/chat';
import { Icon } from '@/components/ui';
import { MessageBubbleContent } from './MessageBubbleContent';
import { ChatAvatar } from './ChatAvatar';

const QUICK_REACTIONS = ['👍', '❤️', '🌾', '🥦', '👏', '🔥'];

interface Props {
  msg: ChatMessage;
  isMe: boolean;
  showAvatar?: boolean;
  currentUserId?: number;
  onReply: (msg: ChatMessage) => void;
  onReact: (msgId: number, emoji: string) => void;
  onEdit?: (msg: ChatMessage) => void;
  onDelete?: (msgId: number) => void;
}

const fmtTime = (s: string) =>
  new Date(s).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });

export const MessageBubble: React.FC<Props> = ({
  msg,
  isMe,
  showAvatar,
  currentUserId,
  onReply,
  onReact,
  onEdit,
  onDelete,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const [showActions, setShowActions] = useState(false);
  const [showReactPicker, setShowReactPicker] = useState(false);

  const enterTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const leaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (enterTimerRef.current) clearTimeout(enterTimerRef.current);
      if (leaveTimerRef.current) clearTimeout(leaveTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!showReactPicker) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowReactPicker(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [showReactPicker]);

  const groupedReactions = (msg.reactions || []).reduce<
    Record<string, { count: number; reactedByMe: boolean }>
  >((acc, r) => {
    if (!acc[r.reaction]) {
      acc[r.reaction] = { count: 0, reactedByMe: false };
    }
    acc[r.reaction].count += 1;
    if (r.user === currentUserId) {
      acc[r.reaction].reactedByMe = true;
    }
    return acc;
  }, {});

  const handleMouseEnter = () => {
    if (leaveTimerRef.current) clearTimeout(leaveTimerRef.current);
    enterTimerRef.current = setTimeout(() => setShowActions(true), 150);
  };

  const handleMouseLeave = () => {
    if (enterTimerRef.current) clearTimeout(enterTimerRef.current);
    leaveTimerRef.current = setTimeout(() => {
      setShowActions(false);
      setShowReactPicker(false);
    }, 200);
  };

  return (
    <motion.div
      initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: shouldReduceMotion ? 0 : 0.18, ease: 'easeOut' }}
      className={cn(
        'flex items-end gap-2.5 group relative',
        isMe ? 'flex-row-reverse justify-start' : 'flex-row justify-start'
      )}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onFocus={() => setShowActions(true)}
    >
      {/* Sender Avatar */}
      {!isMe && showAvatar && (
        <ChatAvatar
          name={msg.sender_details?.full_name || 'Farmer'}
          src={msg.sender_details?.profile_picture}
          size={32}
        />
      )}
      {!isMe && !showAvatar && <div className="w-8 shrink-0" />}

      {/* Message Column */}
      <div
        className={cn(
          'flex flex-col max-w-[82%] min-[600px]:max-w-md min-[840px]:max-w-lg',
          isMe ? 'items-end' : 'items-start'
        )}
      >
        {/* Reply Quote Block */}
        {msg.reply_to_details && (
          <div
            className={cn(
              'rounded-t-[var(--radius-card)] px-3 py-1.5 mb-0.5 border-l-4 w-full select-none',
              isMe
                ? 'bg-surface/70 border-primary text-on-primary-container'
                : 'bg-surface-container border-primary text-on-surface-variant'
            )}
          >
            <span
              style={{ font: 'var(--type-caption)', fontWeight: 600 }}
              className="block truncate"
            >
              {msg.reply_to_details.sender_name}
            </span>
            <span
              style={{ font: 'var(--type-caption)' }}
              className="truncate block opacity-85"
            >
              {msg.reply_to_details.content}
            </span>
          </div>
        )}

        {/* Message Bubble Card */}
        <div
          className={cn(
            'relative px-4 py-2.5 transition-colors',
            isMe
              ? 'bg-primary-container text-on-primary-container border border-primary/15 rounded-[var(--radius-lg)] rounded-br-[var(--radius-xs)]'
              : 'bg-surface text-on-surface border border-outline-variant rounded-[var(--radius-lg)] rounded-bl-[var(--radius-xs)]',
            msg.reply_to_details ? 'rounded-t-none' : ''
          )}
        >
          <MessageBubbleContent msg={msg} isMe={isMe} />

          {/* Time & Read Receipts */}
          <div
            style={{ font: 'var(--type-caption)' }}
            className={cn(
              'flex items-center gap-1 mt-1 justify-end select-none tabular-nums',
              isMe ? 'text-on-primary-container/75' : 'text-on-surface-variant'
            )}
          >
            {msg.is_edited && <span className="opacity-75 italic">edited</span>}
            <span>{fmtTime(msg.created_at)}</span>
            {isMe && (
              <span className="inline-flex items-center">
                {msg.is_read ? (
                  <Icon name="done_all" size="sm" className="w-4 h-4 text-primary" />
                ) : (
                  <Icon name="check" size="sm" className="w-4 h-4 opacity-70" />
                )}
              </span>
            )}
          </div>
        </div>

        {/* Reaction Chips */}
        {Object.keys(groupedReactions).length > 0 && (
          <div className="flex gap-1 mt-1 flex-wrap items-center">
            {Object.entries(groupedReactions).map(([emoji, data]) => (
              <button
                key={emoji}
                type="button"
                onClick={() => onReact(msg.id, emoji)}
                style={{ font: 'var(--type-caption)', fontWeight: 600 }}
                className={cn(
                  'h-7 rounded-full px-2.5 flex items-center gap-1 transition-colors border state focus-ring cursor-pointer',
                  data.reactedByMe
                    ? 'bg-secondary-container border-primary text-on-secondary-container'
                    : 'bg-surface border-outline-variant text-on-surface hover:bg-surface-variant/60'
                )}
                title={`Reacted ${data.count} time(s)`}
                aria-label={`React with ${emoji} (${data.count})`}
              >
                <span>{emoji}</span>
                {data.count > 1 && <span className="tabular-nums">{data.count}</span>}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Floating Action Bar on Hover / Focus */}
      <AnimatePresence>
        {showActions && !msg.is_deleted && !msg.deleted_for_everyone && (
          <motion.div
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, scale: 0.94, y: 4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: 4 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.14 }}
            className={cn(
              'flex items-center gap-0.5 self-center bg-surface border border-outline-variant rounded-full shadow-e2 p-1 z-10',
              isMe ? 'flex-row-reverse' : 'flex-row'
            )}
          >
            {/* Quick Emoji React Trigger */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowReactPicker((v) => !v)}
                className="h-8 w-8 rounded-full flex items-center justify-center hover:bg-surface-variant text-on-surface-variant hover:text-primary transition-colors state focus-ring cursor-pointer"
                title="Add reaction"
                aria-label="Add reaction"
              >
                <Icon name="mood" size="sm" />
              </button>

              <AnimatePresence>
                {showReactPicker && (
                  <motion.div
                    initial={
                      shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 4, scale: 0.95 }
                    }
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 4, scale: 0.95 }}
                    transition={{ duration: shouldReduceMotion ? 0 : 0.12 }}
                    className={cn(
                      'absolute bottom-full mb-1.5 z-50 bg-surface border border-outline-variant rounded-[var(--radius-lg)] shadow-e2 p-1.5 flex gap-1 items-center',
                      isMe ? 'right-0' : 'left-0'
                    )}
                  >
                    {QUICK_REACTIONS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => {
                          onReact(msg.id, emoji);
                          setShowReactPicker(false);
                          setShowActions(false);
                        }}
                        style={{ font: 'var(--type-body-large)' }}
                        className="h-8 w-8 flex items-center justify-center rounded-[var(--radius-sm)] hover:bg-surface-variant transition-colors state focus-ring cursor-pointer"
                        aria-label={`React with ${emoji}`}
                      >
                        {emoji}
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Reply */}
            <button
              type="button"
              onClick={() => {
                onReply(msg);
                setShowActions(false);
              }}
              className="h-8 w-8 rounded-full flex items-center justify-center hover:bg-surface-variant text-on-surface-variant hover:text-primary transition-colors state focus-ring cursor-pointer"
              title="Reply"
              aria-label="Reply to message"
            >
              <Icon name="reply" size="sm" />
            </button>

            {/* Edit (Own text messages only) */}
            {isMe && msg.message_type === 'text' && onEdit && (
              <button
                type="button"
                onClick={() => {
                  onEdit(msg);
                  setShowActions(false);
                }}
                className="h-8 w-8 rounded-full flex items-center justify-center hover:bg-surface-variant text-on-surface-variant hover:text-primary transition-colors state focus-ring cursor-pointer"
                title="Edit message"
                aria-label="Edit message"
              >
                <Icon name="edit" size="sm" />
              </button>
            )}

            {/* Delete (Own messages only) */}
            {isMe && onDelete && (
              <button
                type="button"
                onClick={() => {
                  onDelete(msg.id);
                  setShowActions(false);
                }}
                className="h-8 w-8 rounded-full flex items-center justify-center hover:bg-surface-variant text-on-surface-variant hover:text-error transition-colors state focus-ring cursor-pointer"
                title="Delete message"
                aria-label="Delete message"
              >
                <Icon name="delete" size="sm" />
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};
