/* eslint-disable react-refresh/only-export-components */
import React from 'react';
import type { ChatMessage } from '@/features/chat';
import { Icon } from '@/components/ui';
import { cn } from '@/lib/utils/cn';
import { resolveMedia } from '../services/chatService';

interface Props {
  msg: ChatMessage;
  isMe: boolean;
}

export const MessageBubbleContent: React.FC<Props> = ({ msg, isMe }) => {
  if (msg.is_deleted || msg.deleted_for_everyone) {
    return (
      <div
        style={{ font: 'var(--type-caption)' }}
        className="flex items-center gap-1.5 py-0.5 italic opacity-75 select-none"
      >
        <Icon name="block" size="sm" className="shrink-0" />
        <span>This message was deleted</span>
      </div>
    );
  }

  const mediaUrl = resolveMedia(msg.file_url);
  const attachmentCardClass = isMe
    ? 'bg-surface/80 hover:bg-surface border-primary/20 text-on-primary-container'
    : 'bg-surface-container hover:bg-surface-variant/60 border-outline-variant text-on-surface';

  switch (msg.message_type) {
    case 'image':
      return mediaUrl ? (
        <div className="space-y-1.5 overflow-hidden">
          <div className="relative group/img overflow-hidden rounded-[var(--radius-media)] bg-surface-container border border-outline-variant/60">
            <button
              type="button"
              onClick={() => window.open(mediaUrl, '_blank', 'noopener,noreferrer')}
              className="block w-full text-left focus-ring cursor-pointer"
              aria-label="Open full image"
            >
              <img
                src={mediaUrl}
                alt="Shared produce or document"
                loading="lazy"
                className="rounded-[var(--radius-media)] max-w-[260px] min-[600px]:max-w-[320px] max-h-[300px] object-cover transition-transform duration-300 group-hover/img:scale-102 block"
              />
            </button>
            <div className="absolute top-2 right-2">
              <button
                type="button"
                onClick={() => window.open(mediaUrl, '_blank', 'noopener,noreferrer')}
                className="p-1.5 rounded-[var(--radius-sm)] bg-inverse-surface/90 text-inverse-on-surface opacity-90 min-[840px]:opacity-0 min-[840px]:group-hover/img:opacity-100 focus-visible:opacity-100 transition-opacity focus-ring cursor-pointer"
                title="Open full image"
                aria-label="Open full image"
              >
                <Icon name="north_east" size="sm" />
              </button>
            </div>
          </div>
          {msg.content && (
            <p
              style={{ font: 'var(--type-body)' }}
              className="leading-relaxed whitespace-pre-wrap break-words px-0.5"
            >
              {msg.content}
            </p>
          )}
        </div>
      ) : null;

    case 'video':
      return mediaUrl ? (
        <div className="space-y-1.5">
          <div className="rounded-[var(--radius-media)] overflow-hidden bg-surface-container border border-outline-variant max-w-[280px] min-[600px]:max-w-[320px]">
            <video controls preload="metadata" className="w-full max-h-[260px] object-cover">
              <source src={mediaUrl} />
              Your browser does not support the video tag.
            </video>
          </div>
          {msg.content && (
            <p
              style={{ font: 'var(--type-body)' }}
              className="leading-relaxed whitespace-pre-wrap break-words px-0.5"
            >
              {msg.content}
            </p>
          )}
        </div>
      ) : null;

    case 'audio':
      return mediaUrl ? (
        <div className="flex items-center gap-2.5 min-w-[200px] max-w-[280px] py-1">
          <div
            className={cn(
              'h-9 w-9 rounded-full flex items-center justify-center shrink-0',
              isMe ? 'bg-surface/75 text-primary' : 'bg-primary-container text-on-primary-container'
            )}
          >
            <Icon name="mic" size="sm" />
          </div>
          <audio controls className="w-full h-8 flex-1 max-w-[220px]">
            <source src={mediaUrl} />
            Your browser does not support audio playback.
          </audio>
        </div>
      ) : null;

    case 'document':
      return mediaUrl ? (
        <a
          href={mediaUrl}
          target="_blank"
          rel="noopener noreferrer"
          download={msg.file_name ?? true}
          className={cn(
            'flex items-center gap-3 rounded-[var(--radius-card)] p-2.5 transition-colors border state focus-ring',
            attachmentCardClass
          )}
        >
          <div className="p-2 rounded-[var(--radius-sm)] bg-primary-container text-on-primary-container shrink-0">
            <Icon name="description" size="sm" />
          </div>
          <div className="min-w-0 flex-1">
            <p
              style={{ font: 'var(--type-label)', fontWeight: 500 }}
              className="truncate max-w-[170px]"
            >
              {msg.file_name || 'Document File'}
            </p>
            <span style={{ font: 'var(--type-caption)' }} className="opacity-75 block">
              Click to view/download
            </span>
          </div>
          <Icon name="download" size="sm" className="opacity-75 shrink-0" />
        </a>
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
            <Icon name="location_on" size="sm" />
          </div>
          <div className="min-w-0">
            <p style={{ font: 'var(--type-label)', fontWeight: 500 }} className="truncate">
              {msg.location_name || 'Farm / Delivery Coordinates'}
            </p>
            <span style={{ font: 'var(--type-caption)' }} className="opacity-75 tabular-nums block">
              {msg.latitude?.toFixed(4)}, {msg.longitude?.toFixed(4)} • View on Map
            </span>
          </div>
        </a>
      );

    default:
      return (
        <p
          style={{ font: 'var(--type-body)' }}
          className="leading-relaxed whitespace-pre-wrap break-words select-text"
        >
          {msg.content}
        </p>
      );
  }
};

export function lastMsgPreview(msg: ChatMessage | null): string {
  if (!msg) return 'No messages yet';
  if (msg.is_deleted || msg.deleted_for_everyone) return '🚫 Message deleted';
  switch (msg.message_type) {
    case 'image':
      return '📷 Photo';
    case 'video':
      return '🎥 Video';
    case 'audio':
      return '🎙️ Voice note';
    case 'document':
      return `📄 ${msg.file_name ?? 'Document'}`;
    case 'location':
      return '📍 Location';
    default:
      return msg.content;
  }
}
