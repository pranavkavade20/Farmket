import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { AppIcon, Badge, Button, IconButton } from '@/components/ui';
import { useI18n } from '@/i18n/I18nContext';
import { getRoleLabel } from '@/i18n/labels';
import { resolveMediaUrl } from '@/lib/utils/media';
import { chatService, type ChatMessage, type ChatUser } from '../services/chatService';
import { ChatAvatar } from './ChatAvatar';

export interface ChatInfoDrawerProps {
  isOpen: boolean;
  participantName: string;
  participantAvatar?: string | null;
  otherParticipant?: ChatUser;
  isParticipantOnline: boolean;
  sharedMediaMessages: ChatMessage[];
  onClose: () => void;
  onVisitFarmerProfile: (farmerUserId: number) => void;
}

/**
 * Slide-over details drawer showing counterpart identity, farmer storefront link,
 * and shared photos/videos/documents in the active conversation.
 */
export const ChatInfoDrawer: React.FC<ChatInfoDrawerProps> = ({
  isOpen,
  participantName,
  participantAvatar,
  otherParticipant,
  isParticipantOnline,
  sharedMediaMessages,
  onClose,
  onVisitFarmerProfile,
}) => {
  const { t } = useI18n();
  const shouldReduceMotion = Boolean(useReducedMotion());
  const [failedThumbUrls, setFailedThumbUrls] = useState<Record<string, true>>({});

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const isParticipantFarmer = otherParticipant?.user_type === 'farmer';

  return (
    <AnimatePresence>
      {isOpen && otherParticipant && (
        <div className="absolute inset-y-0 right-0 w-full min-[600px]:w-80 min-[1200px]:w-96 z-30 flex">
          <motion.aside
            aria-label={t('chat.conversationDetailsTitle')}
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, x: 280 }}
            animate={{ opacity: 1, x: 0 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: 280 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.22, ease: 'easeOut' }}
            className="h-full w-full bg-surface border-l border-outline-variant shadow-e3 flex flex-col overflow-y-auto custom-scrollbar"
          >
            <div className="px-[var(--space-4)] py-[var(--space-3)] border-b border-outline-variant flex items-center justify-between">
              <h4 className="type-subtitle font-medium text-on-surface m-0">
                {t('chat.conversationDetailsTitle')}
              </h4>
              <IconButton icon="close" label={t('chat.closeDetailsAria')} onClick={onClose} />
            </div>

            <div className="p-[var(--space-6)] text-center border-b border-outline-variant space-y-[var(--space-3)]">
              <div className="flex justify-center">
                <ChatAvatar
                  name={participantName}
                  src={participantAvatar}
                  size={72}
                  online={isParticipantOnline}
                />
              </div>

              <div>
                <h3 className="type-subtitle font-semibold text-on-surface m-0 break-words">
                  {participantName}
                </h3>
                <p className="type-caption text-on-surface-variant m-0 mt-0.5">
                  @{otherParticipant.username}
                </p>
              </div>

              <div className="flex flex-wrap justify-center gap-[var(--space-2)] pt-1">
                <Badge
                  variant={isParticipantFarmer ? 'brand' : 'default'}
                  size="sm"
                  autoIcon={false}
                >
                  {getRoleLabel(t, otherParticipant.user_type || 'buyer')}
                </Badge>
              </div>

              {isParticipantFarmer && otherParticipant.id && (
                <Button
                  type="button"
                  variant="tonal"
                  size="sm"
                  fullWidth
                  onClick={() => onVisitFarmerProfile(otherParticipant.id)}
                  leftIcon={<AppIcon name="arrow-up-right" size="sm" />}
                  className="mt-3"
                >
                  {t('chat.visitStorefront')}
                </Button>
              )}
            </div>

            <div className="p-[var(--space-5)] space-y-[var(--space-4)]">
              <h5 className="type-caption font-semibold uppercase tracking-wider text-on-surface-variant m-0">
                {t('chat.sharedMediaTitle', { count: sharedMediaMessages.length })}
              </h5>

              {sharedMediaMessages.length === 0 ? (
                <p className="type-caption text-on-surface-variant italic m-0">
                  {t('chat.noSharedMedia')}
                </p>
              ) : (
                <div className="grid grid-cols-3 gap-[var(--space-2)]">
                  {sharedMediaMessages.map((msg) => {
                    const resolvedUrl = resolveMediaUrl(msg.file_url);
                    if (!resolvedUrl) return null;
                    const thumbFailed = Boolean(failedThumbUrls[resolvedUrl]);

                    const handleOpenShared = async () => {
                      let target = resolvedUrl;
                      try {
                        const res = await chatService.refreshAttachmentLink(msg.id);
                        const fresh = resolveMediaUrl(res.file_url);
                        if (fresh) target = fresh;
                      } catch {
                        // Fallback to existing URL
                      }
                      window.open(target, '_blank', 'noopener,noreferrer');
                    };

                    return (
                      <button
                        key={msg.id}
                        type="button"
                        onClick={() => void handleOpenShared()}
                        aria-label={msg.file_name || t('chat.openSharedMediaAria')}
                        className="aspect-square rounded-[var(--radius-card)] bg-surface-container overflow-hidden border border-outline-variant relative group cursor-pointer focus-ring state"
                      >
                        {msg.message_type === 'image' && !thumbFailed ? (
                          <img
                            src={resolvedUrl}
                            alt={msg.file_name || t('chat.sharedPhotoAlt')}
                            onError={() =>
                              setFailedThumbUrls((prev) => ({
                                ...prev,
                                [resolvedUrl]: true,
                              }))
                            }
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-on-surface-variant">
                            <AppIcon name={msg.message_type === 'image' ? 'image' : 'file-text'} />
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};
