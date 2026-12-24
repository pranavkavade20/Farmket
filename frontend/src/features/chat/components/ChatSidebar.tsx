import React from 'react';
import {
  AppIcon,
  Badge,
  Button,
  EmptyState,
  ErrorState,
  IconButton,
  Skeleton,
} from '@/components/ui';
import { useI18n } from '@/i18n/I18nContext';
import { cn } from '@/lib/utils/cn';
import type { Conversation } from '../services/chatService';
import {
  formatConversationTimestamp,
  getConversationLastMessagePreview,
} from '../utils/chatHelpers';
import { ChatAvatar } from './ChatAvatar';

export interface ChatSidebarProps {
  conversations: Conversation[];
  selectedId?: number;
  onSelect: (conv: Conversation) => void;
  loading: boolean;
  error?: boolean;
  onRetry?: () => void;
  search: string;
  onSearchChange: (val: string) => void;
  onStartNewChat: () => void;
  currentUserId?: number;
  onlineUsers?: Set<number>;
}

export const ChatSidebar: React.FC<ChatSidebarProps> = ({
  conversations,
  selectedId,
  onSelect,
  loading,
  error = false,
  onRetry,
  search,
  onSearchChange,
  onStartNewChat,
  currentUserId,
  onlineUsers,
}) => {
  const { t, locale } = useI18n();
  const totalUnread = conversations.reduce((acc, c) => acc + (c.unread_count || 0), 0);

  return (
    <div className="flex flex-col h-full bg-surface-container border-r border-outline-variant transition-colors">
      <div className="px-[var(--space-4)] py-[var(--space-3)] min-[600px]:px-[var(--space-5)] border-b border-outline-variant flex items-center justify-between gap-[var(--space-2)] shrink-0">
        <div className="flex items-center gap-[var(--space-2)] min-w-0">
          <h2 className="type-title font-medium text-on-surface truncate m-0">
            {t('chat.title')}
          </h2>
          {totalUnread > 0 && (
            <Badge variant="brand" size="sm" shape="pill" autoIcon={false}>
              {t('chat.newCount', { count: totalUnread })}
            </Badge>
          )}
        </div>

        <Button
          type="button"
          variant="tonal"
          size="sm"
          onClick={onStartNewChat}
          leftIcon={<AppIcon name="plus" size="sm" />}
          title={t('chat.newChatAria')}
          aria-label={t('chat.newChatAria')}
        >
          {t('chat.newChatBtn')}
        </Button>
      </div>

      <div className="px-[var(--space-4)] py-[var(--space-3)] border-b border-outline-variant/60 shrink-0">
        <div className="group flex items-center gap-[var(--space-2)] pl-4 pr-1 h-[var(--size-search-h)] rounded-[var(--radius-search)] bg-surface border border-outline-variant focus-within:border-primary focus-within:shadow-[0_0_0_1px_var(--color-primary)] transition-colors">
          <AppIcon
            name="search"
            size="sm"
            className="text-on-surface-variant shrink-0 pointer-events-none group-focus-within:text-primary"
          />
          <input
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t('chat.searchPlaceholder')}
            aria-label={t('chat.searchAria')}
            className={cn(
              'type-body flex-1 min-w-0 bg-transparent text-on-surface placeholder:text-on-surface-variant focus:outline-none',
              !search && 'pr-3'
            )}
          />
          {search && (
            <IconButton
              icon="close"
              label={t('common.clearSearchAria')}
              onClick={() => onSearchChange('')}
            />
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-[var(--space-2)] space-y-1 custom-scrollbar">
        {loading ? (
          <div className="p-2 space-y-2" role="status" aria-busy="true" aria-label={t('chat.loadingConversations')}>
            {[1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="flex items-center gap-3 px-3 py-2.5 rounded-[var(--radius-lg)]"
              >
                <Skeleton rounded="full" className="h-[46px] w-[46px] shrink-0" />
                <div className="flex-1 min-w-0 space-y-2">
                  <div className="flex justify-between items-center gap-2">
                    <Skeleton className="h-4 w-28" />
                    <Skeleton className="h-3 w-10" />
                  </div>
                  <Skeleton className="h-3 w-40" />
                </div>
              </div>
            ))}
          </div>
        ) : error && conversations.length === 0 ? (
          <div className="flex items-center justify-center min-h-60 px-2">
            <ErrorState
              size="sm"
              tone="error"
              title={t('chat.loadInboxErrorTitle')}
              description={t('chat.loadInboxErrorDesc')}
              onRetry={onRetry}
              className="border-0 bg-transparent"
            />
          </div>
        ) : conversations.length === 0 ? (
          <div className="flex items-center justify-center min-h-60 px-2">
            <EmptyState
              icon={<AppIcon name="chat" size="xl" />}
              iconVariant="brand"
              title={search ? t('chat.emptySearchTitle') : t('chat.emptyInboxTitle')}
              description={
                search
                  ? t('chat.emptySearchDesc', { query: search })
                  : t('chat.emptyInboxDesc')
              }
              action={
                !search
                  ? {
                      label: t('chat.startConvBtn'),
                      onClick: onStartNewChat,
                      variant: 'tonal',
                      icon: <AppIcon name="plus" size="sm" />,
                    }
                  : undefined
              }
              size="sm"
              className="border-0 bg-transparent"
            />
          </div>
        ) : (
          conversations.map((conv) => {
            const other = conv.participants_details?.find((p) => p.id !== currentUserId);
            const isActive = selectedId === conv.id;
            const name = conv.is_group
              ? conv.group_name
              : other?.full_name || other?.username || t('chat.unknownUser');
            const icon = conv.is_group ? conv.group_icon_url : other?.profile_picture;
            const isOnline = other && onlineUsers ? onlineUsers.has(other.id) : false;

            return (
              <button
                key={conv.id}
                type="button"
                onClick={() => onSelect(conv)}
                aria-current={isActive ? 'true' : undefined}
                className={cn(
                  'w-full flex items-center gap-3 px-3 py-2.5 min-h-[var(--size-list-row-tall)] rounded-[var(--radius-lg)] text-left transition-colors state focus-ring cursor-pointer',
                  isActive
                    ? 'bg-secondary-container text-on-secondary-container'
                    : 'text-on-surface hover:bg-surface-variant/60'
                )}
              >
                <ChatAvatar name={name} src={icon} size={46} online={isOnline} />

                <div className="flex-1 min-w-0">
                  <div className="flex justify-between items-baseline gap-2 mb-0.5">
                    <p
                      className={cn(
                        'type-label truncate m-0',
                        isActive ? 'font-semibold' : 'font-medium'
                      )}
                    >
                      {name}
                    </p>
                    {conv.last_message && (
                      <span
                        className={cn(
                          'type-caption shrink-0 tabular-nums',
                          isActive ? 'text-on-secondary-container/80' : 'text-on-surface-variant'
                        )}
                      >
                        {formatConversationTimestamp(conv.last_message.created_at, t, locale)}
                      </span>
                    )}
                  </div>

                  <div className="flex justify-between items-center gap-2">
                    <p
                      className={cn(
                        'type-caption truncate pr-1 m-0',
                        isActive ? 'text-on-secondary-container/90' : 'text-on-surface-variant'
                      )}
                    >
                      {getConversationLastMessagePreview(conv.last_message, t)}
                    </p>

                    {conv.unread_count > 0 && (
                      <span className="type-caption font-bold h-5 min-w-5 rounded-full bg-primary text-on-primary inline-flex items-center justify-center px-1.5 shrink-0 tabular-nums">
                        {conv.unread_count}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};
