import React from 'react';
import { cn } from '@/lib/utils/cn';
import { ChatAvatar } from './ChatAvatar';
import { lastMsgPreview } from './MessageBubbleContent';
import type { Conversation } from '@/features/chat';
import { Badge, Button, EmptyState, Icon, IconButton, Skeleton } from '@/components/ui';

interface Props {
  conversations: Conversation[];
  selectedId?: number;
  onSelect: (conv: Conversation) => void;
  loading: boolean;
  search: string;
  onSearchChange: (val: string) => void;
  onStartNewChat: () => void;
  currentUserId?: number;
  onlineUsers?: Set<number>;
}

const fmtDate = (s: string) => {
  const d = new Date(s);
  const today = new Date();
  if (d.toDateString() === today.toDateString()) {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString([], { day: '2-digit', month: 'short' });
};

export const ChatSidebar: React.FC<Props> = ({
  conversations,
  selectedId,
  onSelect,
  loading,
  search,
  onSearchChange,
  onStartNewChat,
  currentUserId,
  onlineUsers,
}) => {
  const totalUnread = conversations.reduce((acc, c) => acc + (c.unread_count || 0), 0);

  return (
    <div className="flex flex-col h-full bg-surface-container border-r border-outline-variant transition-colors">
      {/* Header */}
      <div className="px-4 py-3 min-[600px]:px-5 border-b border-outline-variant flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <h2
            style={{ font: 'var(--type-title)', fontWeight: 500 }}
            className="text-on-surface truncate"
          >
            Messages
          </h2>
          {totalUnread > 0 && (
            <Badge variant="brand" size="sm" shape="pill" autoIcon={false}>
              {totalUnread} new
            </Badge>
          )}
        </div>

        <Button
          type="button"
          variant="tonal"
          size="sm"
          onClick={onStartNewChat}
          leftIcon={<Icon name="add" size="sm" />}
          title="Start new conversation"
          aria-label="Start new conversation"
        >
          New Chat
        </Button>
      </div>

      {/* M3 Pill Search Bar */}
      <div className="px-4 py-3 border-b border-outline-variant/60 shrink-0">
        <div className="flex items-center gap-2 pl-4 pr-1 h-[var(--size-search-h)] rounded-[var(--radius-search)] bg-surface border border-outline-variant focus-within:border-primary focus-within:shadow-[0_0_0_1px_var(--color-primary)] transition-colors">
          <Icon
            name="search"
            size="sm"
            className="text-on-surface-variant shrink-0 pointer-events-none"
          />
          <input
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search conversations..."
            aria-label="Search conversations"
            style={{ font: 'var(--type-body)' }}
            className={cn(
              'flex-1 min-w-0 bg-transparent text-on-surface placeholder:text-on-surface-variant focus:outline-none',
              !search && 'pr-3'
            )}
          />
          {search && (
            <IconButton
              icon="close"
              onClick={() => onSearchChange('')}
              title="Clear search"
              aria-label="Clear search"
            />
          )}
        </div>
      </div>

      {/* Conversations List */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1 custom-scrollbar">
        {loading ? (
          <div className="p-2 space-y-2">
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
        ) : conversations.length === 0 ? (
          <div className="flex items-center justify-center min-h-60 px-2">
            <EmptyState
              icon={<Icon name="chat" className="w-10 h-10" />}
              iconVariant="brand"
              title={search ? 'No conversations found' : 'No messages yet'}
              description={
                search
                  ? `No chat matches "${search}".`
                  : 'Connect directly with local farmers or buyers to discuss fresh produce.'
              }
              action={
                !search
                  ? {
                      label: 'Start a conversation',
                      onClick: onStartNewChat,
                      variant: 'tonal',
                      icon: <Icon name="add" size="sm" />,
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
              : other?.full_name || other?.username || 'Unknown';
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
                      style={{
                        font: 'var(--type-label)',
                        fontWeight: isActive ? 600 : 500,
                      }}
                      className="truncate"
                    >
                      {name}
                    </p>
                    {conv.last_message && (
                      <span
                        style={{ font: 'var(--type-caption)' }}
                        className={cn(
                          'shrink-0 tabular-nums',
                          isActive ? 'text-on-secondary-container/80' : 'text-on-surface-variant'
                        )}
                      >
                        {fmtDate(conv.last_message.created_at)}
                      </span>
                    )}
                  </div>

                  <div className="flex justify-between items-center gap-2">
                    <p
                      style={{ font: 'var(--type-caption)' }}
                      className={cn(
                        'truncate pr-1',
                        isActive ? 'text-on-secondary-container/90' : 'text-on-surface-variant'
                      )}
                    >
                      {lastMsgPreview(conv.last_message)}
                    </p>

                    {conv.unread_count > 0 && (
                      <span
                        style={{ font: 'var(--type-caption)', fontWeight: 700 }}
                        className="h-5 min-w-5 rounded-full bg-primary text-on-primary inline-flex items-center justify-center px-1.5 shrink-0 tabular-nums"
                      >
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
