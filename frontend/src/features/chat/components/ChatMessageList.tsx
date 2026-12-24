import React, { useMemo } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { AppIcon, EmptyState, ErrorState, Skeleton } from '@/components/ui';
import { useI18n } from '@/i18n/I18nContext';
import { cn } from '@/lib/utils/cn';
import type { ChatMessage } from '../services/chatService';
import { groupMessagesByDate, resolveReplyFallback } from '../utils/chatHelpers';
import { MessageBubble } from './MessageBubble';

export interface ChatMessageListProps {
  scrollRef: React.RefObject<HTMLDivElement | null>;
  loading: boolean;
  error: string | null;
  messages: ChatMessage[];
  participantName: string;
  currentUserId?: number;
  typingUser: { id: number; name: string } | null;
  isScrolledUp: boolean;
  onScroll: () => void;
  onScrollToBottom: () => void;
  onRetryLoad: () => void;
  onReply: (msg: ChatMessage) => void;
  onReact: (msgId: number, emoji: string) => void;
  onEdit: (msg: ChatMessage) => void;
  onDelete: (msgId: number) => void;
}

/**
 * Scrollable conversation viewport with date dividers, skeleton loading,
 * fetch-error retry recovery, live typing indicator, and floating scroll-to-latest pill.
 */
export const ChatMessageList: React.FC<ChatMessageListProps> = ({
  scrollRef,
  loading,
  error,
  messages,
  participantName,
  currentUserId,
  typingUser,
  isScrolledUp,
  onScroll,
  onScrollToBottom,
  onRetryLoad,
  onReply,
  onReact,
  onEdit,
  onDelete,
}) => {
  const { t, locale } = useI18n();
  const shouldReduceMotion = Boolean(useReducedMotion());
  const groupedMessages = useMemo(
    () => groupMessagesByDate(messages, new Date(), t, locale),
    [messages, t, locale]
  );

  return (
    <div className="flex-1 min-h-0 relative flex flex-col bg-background">
      <div
        ref={scrollRef}
        onScroll={onScroll}
        className="flex-1 overflow-y-auto p-[var(--space-4)] min-[600px]:p-[var(--space-6)] space-y-5 custom-scrollbar"
      >
        {loading ? (
          <div className="space-y-4 py-4" role="status" aria-busy="true" aria-label={t('messages.loadingMessages')}>
            {[1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className={cn(
                  'flex items-end gap-2',
                  i % 2 === 0 ? 'justify-end' : 'justify-start'
                )}
              >
                {i % 2 !== 0 && <Skeleton rounded="full" className="h-8 w-8 shrink-0" />}
                <Skeleton
                  rounded="2xl"
                  className={cn('h-14', i % 2 === 0 ? 'w-48' : 'w-64')}
                />
              </div>
            ))}
          </div>
        ) : error && messages.length === 0 ? (
          <div className="flex items-center justify-center h-full py-8">
            <ErrorState
              tone="error"
              title={t('messages.loadErrorTitle')}
              description={error}
              onRetry={onRetryLoad}
              className="max-w-md border-0 bg-transparent"
            />
          </div>
        ) : messages.length === 0 ? (
          <div className="flex items-center justify-center h-full py-8">
            <EmptyState
              icon={<AppIcon name="chat" size="xl" />}
              iconVariant="brand"
              title={t('chat.emptyThreadTitle', { name: participantName })}
              description={t('chat.emptyThreadDesc')}
              className="border-0 bg-transparent max-w-sm"
            />
          </div>
        ) : (
          groupedMessages.map((group) => (
            <div key={group.date} className="space-y-4">
              <div className="flex justify-center my-3 select-none">
                <span className="type-caption font-medium px-3 py-1 bg-surface-container border border-outline-variant rounded-full text-on-surface-variant">
                  {group.displayDate}
                </span>
              </div>

              {group.msgs.map((msg, idx) => {
                const prevMsg = group.msgs[idx - 1];
                const showAvatar = !prevMsg || prevMsg.sender !== msg.sender;
                const replyFallback = resolveReplyFallback(msg, messages, t);
                return (
                  <MessageBubble
                    key={msg.id}
                    msg={replyFallback && !msg.reply_to_details ? { ...msg, reply_to_details: replyFallback } : msg}
                    isMe={msg.sender === currentUserId}
                    showAvatar={showAvatar}
                    currentUserId={currentUserId}
                    onReply={onReply}
                    onReact={onReact}
                    onEdit={onEdit}
                    onDelete={onDelete}
                  />
                );
              })}
            </div>
          ))
        )}

        {typingUser && (
          <div className="flex items-center gap-2 ml-10 py-1">
            <div className="flex gap-1 items-center bg-surface-container px-3 py-1.5 rounded-full border border-outline-variant shadow-e1">
              <span
                className={cn(
                  'w-1.5 h-1.5 bg-primary rounded-full',
                  !shouldReduceMotion && 'animate-bounce'
                )}
                style={{ animationDelay: '0ms' }}
              />
              <span
                className={cn(
                  'w-1.5 h-1.5 bg-primary rounded-full',
                  !shouldReduceMotion && 'animate-bounce'
                )}
                style={{ animationDelay: '150ms' }}
              />
              <span
                className={cn(
                  'w-1.5 h-1.5 bg-primary rounded-full',
                  !shouldReduceMotion && 'animate-bounce'
                )}
                style={{ animationDelay: '300ms' }}
              />
              <span className="type-caption font-medium text-on-surface ml-1">
                {t('chat.userTypingShort', { name: typingUser.name })}
              </span>
            </div>
          </div>
        )}
      </div>

      <div className="pointer-events-none absolute bottom-[var(--space-4)] right-[var(--space-4)] min-[600px]:right-[var(--space-6)] z-20">
        <AnimatePresence>
          {isScrolledUp && (
            <motion.button
              type="button"
              initial={
                shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 10, scale: 0.9 }
              }
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.9 }}
              transition={{ duration: shouldReduceMotion ? 0 : 0.15 }}
              onClick={onScrollToBottom}
              className="pointer-events-auto h-[var(--size-control-h)] px-3.5 rounded-full bg-surface-container border border-outline-variant shadow-e2 text-on-surface type-label flex items-center gap-1.5 state focus-ring touch-target cursor-pointer"
              aria-label={t('chat.scrollToLatestAria')}
            >
              <AppIcon name="chevron-down" size="sm" className="text-primary" />
              <span className="hidden min-[600px]:inline">{t('chat.latestPill')}</span>
            </motion.button>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
