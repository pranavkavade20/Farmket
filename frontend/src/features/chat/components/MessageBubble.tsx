import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { AppIcon } from '@/components/ui';
import { useI18n } from '@/i18n/I18nContext';
import { cn } from '@/lib/utils/cn';
import type { ChatMessage } from '../services/chatService';
import { formatMessageTimestamp } from '../utils/chatHelpers';
import { ChatAvatar } from './ChatAvatar';
import { MessageBubbleContent } from './MessageBubbleContent';

const QUICK_REACTIONS = ['👍', '❤️', '🌾', '🥦', '👏', '🔥'];

export interface MessageBubbleProps {
  msg: ChatMessage;
  isMe: boolean;
  showAvatar?: boolean;
  currentUserId?: number;
  onReply: (msg: ChatMessage) => void;
  onReact: (msgId: number, emoji: string) => void;
  onEdit?: (msg: ChatMessage) => void;
  onDelete?: (msgId: number) => void;
}

export const MessageBubble: React.FC<MessageBubbleProps> = ({
  msg,
  isMe,
  showAvatar,
  currentUserId,
  onReply,
  onReact,
  onEdit,
  onDelete,
}) => {
  const { t, locale } = useI18n();
  const shouldReduceMotion = Boolean(useReducedMotion());
  const [actionsPinnedOpen, setActionsPinnedOpen] = useState(false);
  const [showReactPicker, setShowReactPicker] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!actionsPinnedOpen && !showReactPicker) return;

    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setActionsPinnedOpen(false);
        setShowReactPicker(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActionsPinnedOpen(false);
        setShowReactPicker(false);
      }
    };

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [actionsPinnedOpen, showReactPicker]);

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

  const canInteract = !msg.is_deleted && !msg.deleted_for_everyone;
  const isBarVisible = canInteract && (actionsPinnedOpen || showReactPicker);

  return (
    <motion.div
      ref={containerRef}
      initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: shouldReduceMotion ? 0 : 0.18, ease: 'easeOut' }}
      className={cn(
        'flex items-end gap-2.5 group relative',
        isMe ? 'flex-row-reverse justify-start' : 'flex-row justify-start'
      )}
    >
      {!isMe && showAvatar && (
        <ChatAvatar
          name={msg.sender_details?.full_name || t('roles.farmer')}
          src={msg.sender_details?.profile_picture}
          size={32}
        />
      )}
      {!isMe && !showAvatar && <div className="w-8 shrink-0" />}

      <div
        className={cn(
          'flex flex-col max-w-[82%] min-[600px]:max-w-md min-[840px]:max-w-lg min-w-0',
          isMe ? 'items-end' : 'items-start'
        )}
      >
        {msg.reply_to_details && (
          <div
            className={cn(
              'rounded-t-[var(--radius-card)] px-3 py-1.5 mb-0.5 border-l-4 w-full select-none',
              isMe
                ? 'bg-surface/70 border-primary text-on-primary-container'
                : 'bg-surface-container border-primary text-on-surface-variant'
            )}
          >
            <span className="type-caption font-semibold block truncate">
              {msg.reply_to_details.sender_name}
            </span>
            <span className="type-caption truncate block opacity-85">
              {msg.reply_to_details.content}
            </span>
          </div>
        )}

        <div
          className={cn(
            'relative px-4 py-2.5 transition-colors max-w-full',
            isMe
              ? 'bg-primary-container text-on-primary-container border border-primary/15 rounded-[var(--radius-lg)] rounded-br-[var(--radius-xs)]'
              : 'bg-surface text-on-surface border border-outline-variant rounded-[var(--radius-lg)] rounded-bl-[var(--radius-xs)]',
            msg.reply_to_details ? 'rounded-t-none' : ''
          )}
        >
          <MessageBubbleContent msg={msg} isMe={isMe} />

          <div
            className={cn(
              'type-caption flex items-center gap-1 mt-1 justify-end select-none tabular-nums',
              isMe ? 'text-on-primary-container/75' : 'text-on-surface-variant'
            )}
          >
            {msg.is_edited && <span className="opacity-75 italic">{t('messages.edited')}</span>}
            <span>{formatMessageTimestamp(msg.created_at, locale)}</span>
            {isMe && (
              <span className="inline-flex items-center">
                {msg.is_read ? (
                  <AppIcon name="check-double" size="xs" className="text-primary" />
                ) : (
                  <AppIcon name="check" size="xs" className="opacity-70" />
                )}
              </span>
            )}
          </div>
        </div>

        {Object.keys(groupedReactions).length > 0 && (
          <div className="flex gap-1 mt-1 flex-wrap items-center">
            {Object.entries(groupedReactions).map(([emoji, data]) => (
              <button
                key={emoji}
                type="button"
                onClick={() => onReact(msg.id, emoji)}
                className={cn(
                  'type-caption font-semibold h-7 rounded-full px-2.5 flex items-center gap-1 transition-colors border state focus-ring cursor-pointer',
                  data.reactedByMe
                    ? 'bg-secondary-container border-primary text-on-secondary-container'
                    : 'bg-surface border-outline-variant text-on-surface hover:bg-surface-variant/60'
                )}
                title={t('messages.reactedCountTitle', { count: data.count })}
                aria-label={t('messages.reactWithCountAria', { emoji, count: data.count })}
              >
                <span>{emoji}</span>
                {data.count > 1 && <span className="tabular-nums">{data.count}</span>}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Touch-first action discovery toggle + desktop hover/focus bar */}
      {canInteract && (
        <div
          className={cn(
            'flex items-center gap-1 self-center shrink-0',
            isMe ? 'flex-row-reverse' : 'flex-row'
          )}
        >
          <button
            type="button"
            onClick={() => {
              setActionsPinnedOpen((prev) => !prev);
              setShowReactPicker(false);
            }}
            aria-expanded={actionsPinnedOpen}
            aria-label={t('messages.actionsAria')}
            title={t('messages.actionsAria')}
            className={cn(
              'h-8 w-8 rounded-full flex items-center justify-center border border-outline-variant bg-surface text-on-surface-variant hover:text-primary transition-colors state focus-ring cursor-pointer',
              actionsPinnedOpen
                ? 'text-primary border-primary bg-secondary-container'
                : 'min-[840px]:[@media(hover:hover)]:hidden'
            )}
          >
            <AppIcon name="more-vertical" size="sm" />
          </button>

          <div
            className={cn(
              'items-center gap-0.5 bg-surface border border-outline-variant rounded-full shadow-e2 p-1 z-10 transition-opacity duration-150',
              isMe ? 'flex-row-reverse' : 'flex-row',
              isBarVisible
                ? 'flex opacity-100'
                : 'hidden min-[840px]:[@media(hover:hover)]:flex min-[840px]:[@media(hover:hover)]:opacity-0 min-[840px]:[@media(hover:hover)]:group-hover:opacity-100 min-[840px]:[@media(hover:hover)]:group-focus-within:opacity-100'
            )}
          >
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowReactPicker((prev) => !prev)}
                className="h-8 w-8 rounded-full flex items-center justify-center hover:bg-surface-variant text-on-surface-variant hover:text-primary transition-colors state focus-ring cursor-pointer"
                title={t('messages.addReaction')}
                aria-label={t('messages.addReaction')}
                aria-expanded={showReactPicker}
              >
                <AppIcon name="smile" size="sm" />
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
                          setActionsPinnedOpen(false);
                        }}
                        className="type-body-large h-8 w-8 flex items-center justify-center rounded-[var(--radius-sm)] hover:bg-surface-variant transition-colors state focus-ring cursor-pointer"
                        aria-label={t('messages.reactWithAria', { emoji })}
                      >
                        {emoji}
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <button
              type="button"
              onClick={() => {
                onReply(msg);
                setActionsPinnedOpen(false);
              }}
              className="h-8 w-8 rounded-full flex items-center justify-center hover:bg-surface-variant text-on-surface-variant hover:text-primary transition-colors state focus-ring cursor-pointer"
              title={t('messages.reply')}
              aria-label={t('messages.replyAria')}
            >
              <AppIcon name="reply" size="sm" />
            </button>

            {isMe && msg.message_type === 'text' && onEdit && (
              <button
                type="button"
                onClick={() => {
                  onEdit(msg);
                  setActionsPinnedOpen(false);
                }}
                className="h-8 w-8 rounded-full flex items-center justify-center hover:bg-surface-variant text-on-surface-variant hover:text-primary transition-colors state focus-ring cursor-pointer"
                title={t('messages.editMessage')}
                aria-label={t('messages.editMessage')}
              >
                <AppIcon name="edit" size="sm" />
              </button>
            )}

            {isMe && onDelete && (
              <button
                type="button"
                onClick={() => {
                  onDelete(msg.id);
                  setActionsPinnedOpen(false);
                }}
                className="h-8 w-8 rounded-full flex items-center justify-center hover:bg-surface-variant text-on-surface-variant hover:text-error transition-colors state focus-ring cursor-pointer"
                title={t('messages.deleteMessage')}
                aria-label={t('messages.deleteMessage')}
              >
                <AppIcon name="trash" size="sm" />
              </button>
            )}
          </div>
        </div>
      )}
    </motion.div>
  );
};
