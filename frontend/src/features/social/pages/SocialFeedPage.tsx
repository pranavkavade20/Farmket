import React from 'react';
import { SocialFeed } from '../components/SocialFeed';
import { AppIcon, Container, Badge } from '@/components/ui';
import { useSEO } from '@/hooks';
import { useI18n } from '@/i18n/I18nContext';
import { useAppSelector } from '@/app/hooks';
import { Link } from 'react-router-dom';

const SocialFeedPage: React.FC = () => {
  const { t } = useI18n();
  useSEO({
    title: t('socialFeed.seoTitle'),
    description: t('socialFeed.seoDesc'),
  });

  const { user } = useAppSelector((state) => state.auth);
  const isFarmer = user?.user_type === 'farmer';

  return (
    <div className="min-h-dvh bg-background py-[var(--space-6)] min-[600px]:py-[var(--space-8)] pb-[var(--space-16)]">
      <Container>
        {/* Page Header */}
        <header className="mb-[var(--space-8)] flex flex-col items-center justify-center text-center max-w-2xl mx-auto gap-[var(--space-3)] pt-[var(--space-2)]">
          <Badge variant="brand" size="md" icon={<AppIcon name="feed" size="sm" />}>
            <span>{t('socialFeed.badge')}</span>
          </Badge>

          <h1 className="type-headline min-[600px]:type-display text-on-surface m-0">
            {t('socialFeed.title')}
          </h1>

          <p className="type-body text-on-surface-variant max-w-lg m-0">
            {t('socialFeed.subtitle')}
          </p>

          {isFarmer && (
            <div className="pt-[var(--space-1)]">
              <Link
                to="/farmer/posts"
                className="relative inline-flex items-center gap-[var(--space-2)] min-h-[var(--size-control-h)] px-[var(--space-3)] rounded-[var(--radius-button)] type-label text-primary hover:underline state focus-ring touch-target"
              >
                <AppIcon name="book-open" size="sm" />
                <span>{t('socialFeed.manageMyUpdates')}</span>
                <AppIcon name="arrow-right" size="sm" />
              </Link>
            </div>
          )}
        </header>

        {/* Social Feed Component */}
        <SocialFeed />
      </Container>
    </div>
  );
};

export default SocialFeedPage;
