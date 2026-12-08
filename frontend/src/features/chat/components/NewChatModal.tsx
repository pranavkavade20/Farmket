import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  AppIcon,
  Badge,
  EmptyState,
  ErrorState,
  IconButton,
  Modal,
  Skeleton,
} from '@/components/ui';
import { cn } from '@/lib/utils/cn';
import { chatService, type ChatUser } from '../services/chatService';
import { ChatAvatar } from './ChatAvatar';

interface NewChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectUser: (user: ChatUser) => void;
}

export const NewChatModal: React.FC<NewChatModalProps> = ({
  isOpen,
  onClose,
  onSelectUser,
}) => {
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState<ChatUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleClose = useCallback(() => {
    setQuery('');
    setUsers([]);
    setSearchError(false);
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
    if (!isOpen || !query.trim() || query.trim().length < 2) {
      return;
    }

    let cancelled = false;
    const delay = setTimeout(async () => {
      setLoading(true);
      setSearchError(false);
      try {
        const res = await chatService.searchUsers(query.trim());
        if (!cancelled) {
          setUsers(res || []);
        }
      } catch {
        if (!cancelled) {
          setSearchError(true);
          setUsers([]);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(delay);
    };
  }, [isOpen, query, retryCount]);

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
            <AppIcon name="users" size="md" />
          </span>
          <span>New Message</span>
        </span>
      }
      description="Direct contact with farmers and buyers"
    >
      <div className="mb-4">
        <div className="group flex items-center gap-2 pl-4 pr-1 h-[var(--size-search-h)] rounded-[var(--radius-search)] bg-surface border border-outline-variant focus-within:border-primary focus-within:shadow-[0_0_0_1px_var(--color-primary)] transition-colors">
          <AppIcon
            name="search"
            size="sm"
            className="text-on-surface-variant shrink-0 pointer-events-none group-focus-within:text-primary"
          />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (e.target.value.trim().length < 2) {
                setSearchError(false);
              }
            }}
            placeholder="Search farmers or buyers by name..."
            aria-label="Search farmers or buyers by name"
            className={cn(
              'type-body flex-1 min-w-0 bg-transparent text-on-surface placeholder:text-on-surface-variant focus:outline-none',
              !query && 'pr-3'
            )}
          />
          {query && (
            <IconButton
              icon="close"
              label="Clear search query"
              onClick={() => {
                setQuery('');
                setSearchError(false);
              }}
            />
          )}
        </div>
      </div>

      <div className="min-h-[260px] flex flex-col">
        {loading ? (
          <div className="space-y-2 py-2" role="status" aria-live="polite">
            <p className="type-caption text-on-surface-variant px-2 pb-1 m-0">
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
        ) : searchError ? (
          <div className="my-auto py-4">
            <ErrorState
              size="sm"
              tone="error"
              title="Search unavailable"
              description="Could not look up users right now. Please try again."
              onRetry={() => setRetryCount((c) => c + 1)}
              className="border-0 bg-transparent"
            />
          </div>
        ) : displayedUsers.length === 0 ? (
          <div className="my-auto py-4">
            {query.trim().length >= 2 ? (
              <EmptyState
                icon={<AppIcon name="search" size="xl" />}
                iconVariant="neutral"
                title="No users found"
                description={`We couldn't find anyone matching "${query}". Check spelling or try a different name.`}
                size="sm"
                className="border-0 bg-transparent"
              />
            ) : (
              <EmptyState
                icon={<AppIcon name="user-plus" size="xl" />}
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
                      <p className="type-label font-semibold text-on-surface group-hover:text-primary truncate m-0">
                        {u.full_name || u.username}
                      </p>
                      <p className="type-caption text-on-surface-variant truncate m-0">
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
