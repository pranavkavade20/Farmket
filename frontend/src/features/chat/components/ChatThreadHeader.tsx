import React from 'react';
import { Badge, IconButton } from '@/components/ui';
import type { ChatUser } from '../services/chatService';
import { ChatAvatar } from './ChatAvatar';

export interface ChatThreadHeaderProps {
  participantName: string;
  participantAvatar?: string | null;
  otherParticipant?: ChatUser;
  isParticipantOnline: boolean;
  typingUser: { id: number; name: string } | null;
  showInfoDrawer: boolean;
  onBack: () => void;
  onToggleInfo: () => void;
}

/**
 * Focused thread top bar with mobile back navigation, honest online/typing status,
 * role badge, and drawer toggle.
 */
export const ChatThreadHeader: React.FC<ChatThreadHeaderProps> = ({
  participantName,
  participantAvatar,
  otherParticipant,
  isParticipantOnline,
  typingUser,
  showInfoDrawer,
  onBack,
  onToggleInfo,
}) => {
  const isParticipantFarmer = otherParticipant?.user_type === 'farmer';

  return (
    <div className="min-h-[var(--size-topbar-h)] py-[var(--space-2)] shrink-0 bg-surface border-b border-outline-variant px-[var(--space-4)] min-[600px]:px-[var(--space-6)] flex items-center justify-between gap-[var(--space-3)] z-10 transition-colors">
      <div className="flex items-center gap-[var(--space-3)] min-w-0">
        <IconButton
          icon="arrow_back"
          label="Back to conversations"
          onClick={onBack}
          className="min-[840px]:hidden -ml-2 shrink-0"
        />

        <ChatAvatar
          name={participantName}
          src={participantAvatar}
          size={40}
          online={isParticipantOnline}
        />

        <div className="min-w-0">
          <div className="flex items-center gap-[var(--space-2)] min-w-0">
            <h3 className="type-subtitle font-medium text-on-surface truncate m-0">
              {participantName}
            </h3>
            {otherParticipant?.user_type && (
              <Badge
                variant={isParticipantFarmer ? 'brand' : 'default'}
                size="sm"
                autoIcon={false}
                className="capitalize hidden min-[600px]:inline-flex shrink-0"
              >
                {isParticipantFarmer ? 'Farmer' : otherParticipant.user_type}
              </Badge>
            )}
          </div>

          <p className="type-caption text-on-surface-variant flex items-center gap-1.5 m-0 mt-0.5">
            {typingUser ? (
              <span className="text-primary font-medium">
                {typingUser.name} is typing...
              </span>
            ) : isParticipantOnline ? (
              <>
                <span
                  className="h-2 w-2 rounded-full bg-success inline-block shrink-0"
                  aria-hidden="true"
                />
                <span className="text-success font-medium">Active now</span>
              </>
            ) : (
              <span>Offline</span>
            )}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-[var(--space-1)] shrink-0">
        <IconButton
          icon="info"
          label="Conversation info"
          selected={showInfoDrawer}
          onClick={onToggleInfo}
        />
      </div>
    </div>
  );
};
