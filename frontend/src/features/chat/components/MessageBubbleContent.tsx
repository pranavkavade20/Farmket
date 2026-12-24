import React, { useState } from 'react';
import { AppIcon } from '@/components/ui';
import { useI18n } from '@/i18n/I18nContext';
import { cn } from '@/lib/utils/cn';
import { resolveMediaUrl } from '@/lib/utils/media';
import { chatService, type ChatMessage } from '../services/chatService';

interface MessageBubbleContentProps {
  msg: ChatMessage;
  isMe: boolean;
}

export const MessageBubbleContent: React.FC<MessageBubbleContentProps> = ({
  msg,
  isMe,
}) => {
  const { t } = useI18n();
  const sourceKey = `${msg.id}:${msg.file_url ?? ''}`;
  const [mediaState, setMediaState] = useState<{
    key: string;
    refreshedUrl: string | null;
    failedUrl: string | null;
    refreshAttempted: boolean;
  }>({
    key: sourceKey,
    refreshedUrl: null,
    failedUrl: null,
    refreshAttempted: false,
  });

  const activeState =
    mediaState.key === sourceKey
      ? mediaState
      : {
          key: sourceKey,
          refreshedUrl: null,
          failedUrl: null,
          refreshAttempted: false,
        };

  if (msg.is_deleted || msg.deleted_for_everyone) {
    return (
      <div className="type-caption flex items-center gap-1.5 py-0.5 italic opacity-75 select-none">
        <AppIcon name="ban" size="sm" className="shrink-0" />
        <span>{t('messages.deletedTombstone')}</span>
      </div>
    );
  }

  const mediaUrl = resolveMediaUrl(activeState.refreshedUrl || msg.file_url);
  const failedMediaUrl = activeState.failedUrl;

  const handleMediaError = async (currentUrl: string) => {
    if (!activeState.refreshAttempted) {
      setMediaState({
        ...activeState,
        key: sourceKey,
        refreshAttempted: true,
      });
      try {
        const res = await chatService.refreshAttachmentLink(msg.id);
        if (res.file_url) {
          setMediaState({
            key: sourceKey,
            refreshedUrl: res.file_url,
            failedUrl: null,
            refreshAttempted: true,
          });
          return;
        }
      } catch {
        // Fall through to unavailable preview state
      }
    }
    setMediaState({
      ...activeState,
      key: sourceKey,
      failedUrl: currentUrl,
      refreshAttempted: true,
    });
  };

  const handleOpenAttachment = async () => {
    let target = mediaUrl;
    try {
      const res = await chatService.refreshAttachmentLink(msg.id);
      if (res.file_url) {
        const resolved = resolveMediaUrl(res.file_url);
        if (resolved) {
          setMediaState({
            key: sourceKey,
            refreshedUrl: res.file_url,
            failedUrl: null,
            refreshAttempted: true,
          });
          target = resolved;
        }
      }
    } catch {
      // Fallback to existing URL if still valid
    }
    if (target) {
      window.open(target, '_blank', 'noopener,noreferrer');
    }
  };
  const attachmentCardClass = isMe
    ? 'bg-surface/80 hover:bg-surface border-primary/20 text-on-primary-container'
    : 'bg-surface-container hover:bg-surface-variant/60 border-outline-variant text-on-surface';

  switch (msg.message_type) {
    case 'image':
      return mediaUrl ? (
        <div className="space-y-1.5 overflow-hidden">
          {failedMediaUrl === mediaUrl ? (
            <button
              type="button"
              onClick={() => void handleOpenAttachment()}
              className={cn(
                'flex items-center gap-2.5 rounded-[var(--radius-card)] p-2.5 border transition-colors state focus-ring cursor-pointer',
                attachmentCardClass
              )}
            >
              <AppIcon name="image" size="sm" className="shrink-0" />
              <span className="type-caption">{t('messages.imageUnavailable')}</span>
            </button>
          ) : (
            <div className="relative group/img overflow-hidden rounded-[var(--radius-media)] bg-surface-container border border-outline-variant/60">
              <button
                type="button"
                onClick={() => void handleOpenAttachment()}
                className="block w-full text-left focus-ring cursor-pointer"
                aria-label={t('messages.openFullImageAria')}
              >
                <img
                  src={mediaUrl}
                  alt={msg.content || msg.file_name || t('messages.sharedProduceAlt')}
                  loading="lazy"
                  onError={() => void handleMediaError(mediaUrl)}
                  className="rounded-[var(--radius-media)] max-w-[260px] min-[600px]:max-w-[320px] max-h-[300px] object-cover transition-transform duration-300 group-hover/img:scale-102 block"
                />
              </button>
              <div className="absolute top-2 right-2">
                <button
                  type="button"
                  onClick={() => void handleOpenAttachment()}
                  className="p-1.5 rounded-[var(--radius-sm)] bg-inverse-surface/90 text-inverse-on-surface opacity-90 min-[840px]:opacity-0 min-[840px]:group-hover/img:opacity-100 focus-visible:opacity-100 transition-opacity focus-ring cursor-pointer"
                  title={t('messages.openFullImageAria')}
                  aria-label={t('messages.openFullImageAria')}
                >
                  <AppIcon name="arrow-up-right" size="sm" />
                </button>
              </div>
            </div>
          )}
          {msg.content && (
            <p className="type-body leading-relaxed whitespace-pre-wrap break-words px-0.5 m-0">
              {msg.content}
            </p>
          )}
        </div>
      ) : null;

    case 'video':
      return mediaUrl ? (
        <div className="space-y-1.5">
          <div className="rounded-[var(--radius-media)] overflow-hidden bg-surface-container border border-outline-variant max-w-[280px] min-[600px]:max-w-[320px]">
            <video
              key={mediaUrl}
              controls
              preload="metadata"
              onError={() => void handleMediaError(mediaUrl)}
              className="w-full max-h-[260px] object-cover"
            >
              <source src={mediaUrl} />
              {t('messages.noVideoSupport')}
            </video>
          </div>
          {msg.content && (
            <p className="type-body leading-relaxed whitespace-pre-wrap break-words px-0.5 m-0">
              {msg.content}
            </p>
          )}
        </div>
      ) : null;

    case 'audio':
      return mediaUrl ? (
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5 min-w-[200px] max-w-[280px] py-1">
            <div
              className={cn(
                'h-9 w-9 rounded-full flex items-center justify-center shrink-0',
                isMe ? 'bg-surface/75 text-primary' : 'bg-primary-container text-on-primary-container'
              )}
            >
              <AppIcon name="mic" size="sm" />
            </div>
            <audio
              key={mediaUrl}
              controls
              onError={() => void handleMediaError(mediaUrl)}
              className="w-full h-8 flex-1 max-w-[220px]"
            >
              <source src={mediaUrl} />
              {t('messages.noAudioSupport')}
            </audio>
          </div>
          {msg.content && (
            <p className="type-body leading-relaxed whitespace-pre-wrap break-words px-0.5 m-0">
              {msg.content}
            </p>
          )}
        </div>
      ) : null;

    case 'document':
      return mediaUrl ? (
        <div className="space-y-1.5">
          <button
            type="button"
            onClick={() => void handleOpenAttachment()}
            className={cn(
              'flex items-center gap-3 rounded-[var(--radius-card)] p-2.5 transition-colors border state focus-ring text-left w-full cursor-pointer',
              attachmentCardClass
            )}
          >
            <div className="p-2 rounded-[var(--radius-sm)] bg-primary-container text-on-primary-container shrink-0">
              <AppIcon name="file-text" size="sm" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="type-label font-medium truncate max-w-[170px] m-0">
                {msg.file_name || t('messages.documentFileFallback')}
              </p>
              <span className="type-caption opacity-75 block">{t('messages.clickDownload')}</span>
            </div>
            <AppIcon name="download" size="sm" className="opacity-75 shrink-0" />
          </button>
          {msg.content && (
            <p className="type-body leading-relaxed whitespace-pre-wrap break-words px-0.5 m-0">
              {msg.content}
            </p>
          )}
        </div>
      ) : null;

    case 'location':
      return (
        <a
          href={`https://maps.google.com/?q=${msg.latitude},${msg.longitude}`}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            'flex items-center gap-2.5 p-2.5 rounded-[var(--radius-card)] border transition-colors state focus-ring',
            attachmentCardClass
          )}
        >
          <div className="p-2 rounded-[var(--radius-sm)] bg-error-container text-error shrink-0">
            <AppIcon name="map-pin" size="sm" />
          </div>
          <div className="min-w-0">
            <p className="type-label font-medium truncate m-0">
              {msg.location_name || t('messages.locationFallback')}
            </p>
            <span className="type-caption opacity-75 tabular-nums block">
              {msg.latitude?.toFixed(4)}, {msg.longitude?.toFixed(4)} · {t('messages.viewOnMap')}
            </span>
          </div>
        </a>
      );

    default:
      return (
        <p className="type-body leading-relaxed whitespace-pre-wrap break-words select-text m-0">
          {msg.content}
        </p>
      );
  }
};
