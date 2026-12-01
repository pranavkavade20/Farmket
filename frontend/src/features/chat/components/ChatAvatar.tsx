import React, { useState } from 'react';
import { resolveMedia } from '../services/chatService';
import { cn } from '@/lib/utils/cn';

interface Props {
  name: string;
  src?: string | null;
  size?: number;
  online?: boolean;
  className?: string;
}

const TONE_CLASSES = [
  'bg-primary-container text-on-primary-container',
  'bg-secondary-container text-on-secondary-container',
  'bg-success-container text-success',
  'bg-warning-container text-warning',
  'bg-surface-variant text-on-surface-variant',
] as const;

function toneFor(name: string) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) & 0xffffffff;
  return TONE_CLASSES[Math.abs(h) % TONE_CLASSES.length];
}

function fontForSize(size: number) {
  if (size >= 64) return 'var(--type-headline)';
  if (size >= 44) return 'var(--type-subtitle)';
  if (size >= 36) return 'var(--type-label)';
  return 'var(--type-caption)';
}

export const ChatAvatar: React.FC<Props> = ({ name, src, size = 40, online, className }) => {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const resolvedSrc = src ? resolveMedia(src) : null;
  const imageError = Boolean(resolvedSrc && failedSrc === resolvedSrc);

  const initials = (name || 'User')
    .trim()
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const showImage = Boolean(resolvedSrc && !imageError);
  const dotSizeClass = size >= 56 ? 'h-3.5 w-3.5' : size >= 40 ? 'h-3 w-3' : 'h-2.5 w-2.5';

  return (
    <div
      className={cn('relative shrink-0 select-none', className)}
      style={{ width: size, height: size }}
      aria-label={name}
    >
      {showImage ? (
        <img
          src={resolvedSrc!}
          alt={name}
          onError={() => setFailedSrc(resolvedSrc)}
          className="h-full w-full rounded-full object-cover border border-outline-variant"
        />
      ) : (
        <div
          className={cn(
            'h-full w-full rounded-full flex items-center justify-center border border-outline-variant/60',
            toneFor(name || 'User')
          )}
          style={{
            font: fontForSize(size),
            fontWeight: 600,
          }}
        >
          {initials}
        </div>
      )}

      {online && (
        <span
          className={cn(
            'absolute bottom-0 right-0 rounded-full bg-success ring-2 ring-surface',
            dotSizeClass
          )}
          title="Online"
          aria-hidden="true"
        />
      )}
    </div>
  );
};
