import React from 'react';
import { AppIcon } from '@/components/ui';
import { useI18n } from '@/i18n/I18nContext';
import { formatNumber } from '@/lib/utils/format';
import { resolveMediaUrl } from '@/lib/utils/media';

export interface ExistingMediaItem {
  id: number;
  file: string;
  type: string;
}

export interface StagedMediaPreview {
  url: string;
  type: 'image' | 'video';
}

export interface PostComposerMediaSectionProps {
  existingMedia: ExistingMediaItem[];
  previews: StagedMediaPreview[];
  onRemoveExisting: (id: number) => void;
  onRemoveNew: (index: number) => void;
}

export const PostComposerMediaSection: React.FC<PostComposerMediaSectionProps> = ({
  existingMedia,
  previews,
  onRemoveExisting,
  onRemoveNew,
}) => {
  const { t } = useI18n();
  const totalCount = existingMedia.length + previews.length;
  if (totalCount === 0) return null;

  return (
    <div className="space-y-[var(--space-2)] pt-[var(--space-1)]">
      <span className="type-caption font-medium text-on-surface-variant uppercase tracking-wider tabular-nums">
        {t('posts.attachedMediaCount', { count: formatNumber(totalCount, 0) })}
      </span>

      <div className="flex gap-[var(--space-3)] overflow-x-auto pb-[var(--space-2)] custom-scrollbar">
        {existingMedia.map((media) => {
          const mediaUrl = resolveMediaUrl(media.file) ?? undefined;
          return (
            <div
              key={`existing-${media.id}`}
              className="relative w-24 h-24 shrink-0 rounded-[var(--radius-media)] overflow-hidden group border border-outline-variant bg-surface"
            >
              {media.type === 'video' ? (
                <video src={mediaUrl} className="w-full h-full object-cover" />
              ) : (
                <img
                  src={mediaUrl}
                  alt={t('posts.attachedMediaAlt')}
                  className="w-full h-full object-cover"
                />
              )}
              <div className="absolute top-1.5 right-1.5 z-10">
                <button
                  type="button"
                  onClick={() => onRemoveExisting(media.id)}
                  className="relative h-7 w-7 rounded-full bg-surface/90 text-on-surface hover:bg-error hover:text-on-error border border-outline-variant shadow-e1 grid place-items-center state focus-ring cursor-pointer"
                  title={t('posts.removeMediaTitle')}
                  aria-label={t('posts.removeMediaAria')}
                >
                  <AppIcon name="close" size="xs" />
                </button>
              </div>
            </div>
          );
        })}

        {previews.map((preview, i) => (
          <div
            key={`new-${preview.url}`}
            className="relative w-24 h-24 shrink-0 rounded-[var(--radius-media)] overflow-hidden group border border-outline-variant bg-surface"
          >
            {preview.type === 'video' ? (
              <video src={preview.url} className="w-full h-full object-cover" />
            ) : (
              <img
                src={preview.url}
                alt={t('posts.stagedMediaAlt')}
                className="w-full h-full object-cover"
              />
            )}
            <div className="absolute top-1.5 right-1.5 z-10">
              <button
                type="button"
                onClick={() => onRemoveNew(i)}
                className="relative h-7 w-7 rounded-full bg-surface/90 text-on-surface hover:bg-error hover:text-on-error border border-outline-variant shadow-e1 grid place-items-center state focus-ring cursor-pointer"
                title={t('posts.removeMediaTitle')}
                aria-label={t('posts.removeStagedMediaAria')}
              >
                <AppIcon name="close" size="xs" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default PostComposerMediaSection;
