import React, { useState, useEffect, useCallback, useRef } from 'react';
import { chatService, type ChatUser } from '@/features/chat';
import { ChatAvatar } from './ChatAvatar';
import { Badge, EmptyState, Icon, IconButton, Modal, Skeleton } from '@/components/ui';
import { cn } from '@/lib/utils/cn';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSelectUser: (user: ChatUser) => void;
}

export const NewChatModal: React.FC<Props> = ({ isOpen, onClose, onSelectUser }) => {
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState<ChatUser[]>([]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleClose = useCallback(() => {
    setQuery('');
    setUsers([]);
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 45);
    return () => window.clearTimeout(timer);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !query.trim() || query.length < 2) {
      return;
    }

    const delay = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await chatService.searchUsers(query);
        setUsers(res || []);
      } catch (err) {
        console.error('Failed to search users', err);
      } finally {
        setLoading(false);
      }
    }, 350);

    return () => clearTimeout(delay);
  }, [isOpen, query]);

  const displayedUsers = !isOpen || query.trim().length < 2 ? [] : users;

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      size="sm"
      title={
        <span className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="h-10 w-10 rounded-full bg-primary-container text-on-primary-container inline-flex items-center justify-center shrink-0"
          >
            <Icon name="people" />
          </span>
          <span>New Message</span>
        </span>
      }
      description="Direct contact with farmers and buyers"
    >
      {/* M3 Pill Search Bar */}
      <div className="mb-4">
        <div className="flex items-center gap-2 pl-4 pr-1 h-[var(--size-search-h)] rounded-[var(--radius-search)] bg-surface border border-outline-variant focus-within:border-primary focus-within:shadow-[0_0_0_1px_var(--color-primary)] transition-colors">
          <Icon
            name="search"
            size="sm"
            className="text-on-surface-variant shrink-0 pointer-events-none"
          />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search farmers or buyers by name..."
            aria-label="Search farmers or buyers by name"
            style={{ font: 'var(--type-body)' }}
            className={cn(
              'flex-1 min-w-0 bg-transparent text-on-surface placeholder:text-on-surface-variant focus:outline-none',
              !query && 'pr-3'
            )}
          />
          {query && (
            <IconButton
              icon="close"
              onClick={() => setQuery('')}
              aria-label="Clear search query"
              title="Clear search query"
            />
          )}
        </div>
      </div>

      {/* User Search Results */}
      <div className="min-h-[260px] flex flex-col">
        {loading ? (
          <div className="space-y-2 py-2" role="status" aria-live="polite">
            <p
              style={{ font: 'var(--type-caption)' }}
              className="text-on-surface-variant px-2 pb-1"
            >
              Searching users across Farmket...
            </p>
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-[var(--radius-lg)]"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <Skeleton rounded="full" className="h-[42px] w-[42px] shrink-0" />
                  <div className="flex-1 min-w-0 space-y-2">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-3 w-20" />
                  </div>
                </div>
                <Skeleton rounded="chip" className="h-6 w-16 shrink-0" />
              </div>
            ))}
          </div>
        ) : displayedUsers.length === 0 ? (
          <div className="my-auto py-4">
            {query.trim().length >= 2 ? (
              <EmptyState
                icon={<Icon name="search" className="w-10 h-10" />}
                iconVariant="neutral"
                title="No users found"
                description={`We couldn't find anyone matching "${query}". Check spelling or try a different name.`}
                size="sm"
                className="border-0 bg-transparent"
              />
            ) : (
              <EmptyState
                icon={<Icon name="person_add" className="w-10 h-10" />}
                iconVariant="brand"
                title="Find a farmer or buyer"
                description="Type at least 2 characters to search by name or username to start chatting."
                size="sm"
                className="border-0 bg-transparent"
              />
            )}
          </div>
        ) : (
          <div className="space-y-1">
            {displayedUsers.map((u) => {
              const isFarmer = u.user_type === 'farmer';
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => onSelectUser(u)}
                  aria-label={`Chat with ${u.full_name || u.username}`}
                  className="w-full flex items-center justify-between gap-3 px-3 py-2.5 min-h-[var(--size-list-row)] rounded-[var(--radius-lg)] hover:bg-surface-variant/60 transition-colors text-left group state focus-ring cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <ChatAvatar
                      name={u.full_name || u.username}
                      src={u.profile_picture}
                      size={42}
                      online={u.is_online}
                    />
                    <div className="min-w-0">
                      <p
                        style={{ font: 'var(--type-label)', fontWeight: 600 }}
                        className="text-on-surface group-hover:text-primary truncate"
                      >
                        {u.full_name || u.username}
                      </p>
                      <p
                        style={{ font: 'var(--type-caption)' }}
                        className="text-on-surface-variant truncate"
                      >
                        @{u.username}
                      </p>
                    </div>
                  </div>

                  <Badge
                    variant={isFarmer ? 'brand' : 'default'}
                    size="sm"
                    autoIcon={false}
                    className="capitalize shrink-0"
                  >
                    {u.user_type || 'User'}
                  </Badge>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </Modal>
  );
};
