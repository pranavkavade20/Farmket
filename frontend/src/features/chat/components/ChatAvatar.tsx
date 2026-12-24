import React, { useState } from 'react';
import { useI18n } from '@/i18n/I18nContext';
import { resolveMediaUrl } from '@/lib/utils/media';
import { cn } from '@/lib/utils/cn';

interface ChatAvatarProps {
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
  for (let i = 0; i < name.length; i += 1) {
    h = (h * 31 + name.charCodeAt(i)) & 0xffffffff;
  }
  return TONE_CLASSES[Math.abs(h) % TONE_CLASSES.length];
}

function initialsTypographyForSize(size: number): string {
  if (size >= 64) return 'type-headline font-semibold';
  if (size >= 44) return 'type-subtitle font-semibold';
  if (size >= 36) return 'type-label font-semibold';
  return 'type-caption font-semibold';
}

export const ChatAvatar: React.FC<ChatAvatarProps> = ({
  name,
  src,
  size = 40,
  online,
  className,
}) => {
  const { t } = useI18n();
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const resolvedSrc = resolveMediaUrl(src);
  const imageError = Boolean(resolvedSrc && failedSrc === resolvedSrc);

  const initials = (name || 'User')
    .trim()
    .split(/\s+/)
    .map((word) => word[0])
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
      {showImage && resolvedSrc ? (
        <img
          src={resolvedSrc}
          alt={name}
          onError={() => setFailedSrc(resolvedSrc)}
          className="h-full w-full rounded-full object-cover border border-outline-variant"
        />
      ) : (
        <div
          className={cn(
            'h-full w-full rounded-full flex items-center justify-center border border-outline-variant/60',
            initialsTypographyForSize(size),
            toneFor(name || 'User')
          )}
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
          title={t('chat.online')}
          aria-hidden="true"
        />
      )}
    </div>
  );
};
