import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { AppIcon } from '@/components/ui';
import { useI18n } from '@/i18n/I18nContext';
import type { PostMedia } from '@/types';
import { cn } from '@/lib/utils/cn';
import { formatNumber } from '@/lib/utils/format';
import { resolveMediaUrl } from '@/lib/utils/media';
import { MOTION_DURATION } from '@/styles/motion';

export interface FeedMediaCarouselProps {
  media: PostMedia[];
  title?: string;
}

export const FeedMediaCarousel: React.FC<FeedMediaCarouselProps> = ({
  media,
  title,
}) => {
  const { t } = useI18n();
  const prefersReducedMotion = useReducedMotion();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isMuted, setIsMuted] = useState(true);
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});
  const videoRef = useRef<HTMLVideoElement>(null);

  const safeIndex = Math.min(currentIndex, Math.max(0, media.length - 1));
  const currentMedia = media[safeIndex] ?? null;
  const isVideo = currentMedia?.type === 'video';
  const mediaSrc = resolveMediaUrl(currentMedia?.file);

  useEffect(() => {
    const videoEl = videoRef.current;
    if (!videoEl || !isVideo) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            videoEl.play().catch(() => {});
          } else {
            videoEl.pause();
          }
        });
      },
      { threshold: 0.6 }
    );

    observer.observe(videoEl);
    return () => observer.disconnect();
  }, [mediaSrc, isVideo]);

  if (!currentMedia) return null;

  const isFailed = Boolean(mediaSrc && failedUrls[mediaSrc]);

  return (
    <div
      className="relative w-full bg-surface-container overflow-hidden group select-none aspect-[4/3] min-[600px]:aspect-[16/10]"
      onClick={() => {
        if (isVideo) setIsMuted((m) => !m);
      }}
    >
      {isFailed || !mediaSrc ? (
        <div className="w-full h-full flex flex-col items-center justify-center gap-[var(--space-1)] text-on-surface-variant p-[var(--space-6)]">
          <AppIcon name="image" size="xl" />
          <span className="type-caption">{t('mediaUpload.mediaUnavailable')}</span>
        </div>
      ) : isVideo ? (
        <>
          <video
            key={currentMedia.id}
            ref={videoRef}
            src={mediaSrc}
            autoPlay
            loop
            muted={isMuted}
            playsInline
            onError={() =>
              setFailedUrls((prev) => ({ ...prev, [mediaSrc]: true }))
            }
            className="w-full h-full object-cover"
          />
          <div className="absolute bottom-[var(--space-4)] right-[var(--space-4)] z-20">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsMuted((m) => !m);
              }}
              className="relative h-9 w-9 rounded-full bg-surface/90 text-on-surface border border-outline-variant shadow-e2 grid place-items-center state focus-ring touch-target cursor-pointer"
              title={isMuted ? t('socialFeed.unmuteAria') : t('socialFeed.muteAria')}
              aria-label={isMuted ? t('socialFeed.unmuteAria') : t('socialFeed.muteAria')}
            >
              <AppIcon name={isMuted ? 'volume-off' : 'volume-on'} size="sm" />
            </button>
          </div>
        </>
      ) : (
        <img
          key={currentMedia.id}
          src={mediaSrc}
          alt={title || t('socialFeed.produceUpdateAlt')}
          loading="lazy"
          decoding="async"
          onError={() =>
            setFailedUrls((prev) => ({ ...prev, [mediaSrc]: true }))
          }
          className="w-full h-full object-cover"
        />
      )}

      {/* Multi-Media Navigation Arrows */}
      {media.length > 1 && (
        <>
          <AnimatePresence>
            {safeIndex > 0 && (
              <div className="absolute left-[var(--space-3)] top-1/2 -translate-y-1/2 z-20">
                <motion.button
                  initial={prefersReducedMotion ? false : { opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0, x: -8 }}
                  transition={{
                    duration: prefersReducedMotion ? 0 : MOTION_DURATION.fast,
                  }}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setCurrentIndex((p) => Math.max(0, p - 1));
                  }}
                  className="relative h-9 w-9 rounded-full bg-surface/90 text-on-surface border border-outline-variant shadow-e2 grid place-items-center state focus-ring touch-target cursor-pointer"
                  aria-label={t('socialFeed.prevMediaAria')}
                >
                  <AppIcon name="chevron-left" size="sm" />
                </motion.button>
              </div>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {safeIndex < media.length - 1 && (
              <div className="absolute right-[var(--space-3)] top-1/2 -translate-y-1/2 z-20">
                <motion.button
                  initial={prefersReducedMotion ? false : { opacity: 0, x: 8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0, x: 8 }}
                  transition={{
                    duration: prefersReducedMotion ? 0 : MOTION_DURATION.fast,
                  }}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setCurrentIndex((p) => Math.min(media.length - 1, p + 1));
                  }}
                  className="relative h-9 w-9 rounded-full bg-surface/90 text-on-surface border border-outline-variant shadow-e2 grid place-items-center state focus-ring touch-target cursor-pointer"
                  aria-label={t('socialFeed.nextMediaAria')}
                >
                  <AppIcon name="chevron-right" size="sm" />
                </motion.button>
              </div>
            )}
          </AnimatePresence>

          {/* Pagination Dots */}
          <div
            aria-hidden="true"
            className="absolute bottom-[var(--space-4)] left-0 right-0 flex justify-center gap-1.5 z-10 pointer-events-none"
          >
            {media.map((item, idx) => (
              <div
                key={item.id ?? idx}
                className={cn(
                  'h-1.5 rounded-full transition-all duration-[var(--motion-base)]',
                  idx === safeIndex
                    ? 'bg-primary w-5 ring-1 ring-surface'
                    : 'bg-surface/80 w-1.5 border border-outline-variant'
                )}
              />
            ))}
          </div>

          {/* Counter Badge */}
          <div className="absolute top-[var(--space-4)] right-[var(--space-4)] bg-surface/90 text-on-surface border border-outline-variant shadow-e1 type-caption font-medium px-[var(--space-2)] py-0.5 rounded-[var(--radius-chip)] z-20 pointer-events-none tabular-nums">
            {formatNumber(safeIndex + 1, 0)} / {formatNumber(media.length, 0)}
          </div>
        </>
      )}
    </div>
  );
};

export default FeedMediaCarousel;
